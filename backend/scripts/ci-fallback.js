'use strict';

/**
 * Runs additional release checks inside GitHub Actions while .github/workflows/ci.yml
 * does not yet include them. Each check is skipped once the workflow runs it directly.
 * The complete proposed workflow is stored in .github/proposed/ci.yml.
 */
const crypto = require('crypto');
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawnSync } = require('child_process');

const backendRoot = path.join(__dirname, '..');
const repoRoot = path.join(backendRoot, '..');
const GITLEAKS_VERSION = '8.24.3';
const GITLEAKS_SHA256 = '9991e0b2903da4c8f6122b5c3186448b927a5da4deef1fe45271c3793f4ee29c';
const KNOWN_HISTORICAL_FINDING = 'e4f58d6be8dce5fb13bf8d1288d1bd990c048f77:backend/env.example:database-url-with-password:4';

function run(cmd, args, options = {}) {
  const result = spawnSync(cmd, args, { cwd: backendRoot, stdio: 'inherit', ...options });
  if (result.status !== 0) throw new Error(`${path.basename(cmd)} ${args[0] || ''} exited with ${result.status}`);
}

function npm(script, env) {
  run(process.execPath, [process.env.npm_execpath, 'run', script], { env });
}

async function taskIntegration() {
  const { assertLocalDatabase } = require('../src/config/databaseGuard');
  const { GuardedPrismaClient } = require('../src/config/guardedPrismaClient');
  assertLocalDatabase(process.env.TEST_DATABASE_URL, 'TEST_DATABASE_URL');
  const target = new URL(process.env.TEST_DATABASE_URL);
  const admin = new GuardedPrismaClient({ datasources: { db: { url: target.toString() } } });
  try {
    await admin.$executeRawUnsafe('CREATE DATABASE lms_ci_spec_tasks');
  } finally {
    await admin.$disconnect();
  }
  target.pathname = '/lms_ci_spec_tasks';
  const url = target.toString();
  run(process.execPath, ['scripts/db-init-empty.js'], {
    env: { ...process.env, DATABASE_URL: url, ALLOW_EMPTY_DB_INIT: 'true' },
  });
  npm('test:integration:tasks', { ...process.env, TEST_DATABASE_URL: url });
}

async function secretScan() {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'gitleaks-'));
  const archive = path.join(dir, 'gitleaks.tgz');
  const source = `https://github.com/gitleaks/gitleaks/releases/download/v${GITLEAKS_VERSION}/gitleaks_${GITLEAKS_VERSION}_linux_x64.tar.gz`;
  const response = await fetch(source);
  if (!response.ok) throw new Error(`gitleaks download failed with ${response.status}`);
  const bytes = Buffer.from(await response.arrayBuffer());
  if (crypto.createHash('sha256').update(bytes).digest('hex') !== GITLEAKS_SHA256) {
    throw new Error('gitleaks checksum mismatch');
  }
  fs.writeFileSync(archive, bytes);
  run('tar', ['-xzf', archive, '-C', dir, 'gitleaks']);
  const bin = path.join(dir, 'gitleaks');
  const common = ['--config', '.gitleaks.toml', '--redact'];

  // Scan a clean export of the tracked tree so installed dependencies are excluded.
  const tree = path.join(dir, 'tree');
  fs.mkdirSync(tree);
  const tarPath = path.join(dir, 'tree.tar');
  run('git', ['archive', '--format=tar', '-o', tarPath, 'HEAD'], { cwd: repoRoot });
  run('tar', ['-xf', tarPath, '-C', tree]);
  run(bin, ['dir', '.', ...common, '--verbose', '--exit-code', '1'], { cwd: tree });

  run('git', ['fetch', '--quiet', '--unshallow', 'origin'], { cwd: repoRoot });
  const report = path.join(dir, 'history.json');
  run(bin, ['git', '.', ...common, '--exit-code', '0', '--report-format', 'json', '--report-path', report], { cwd: repoRoot });
  const findings = JSON.parse(fs.readFileSync(report, 'utf8')).map((f) => f.Fingerprint);
  for (const finding of findings) {
    if (finding === KNOWN_HISTORICAL_FINDING) {
      console.log(`::warning title=Unresolved historical credential exposure::${finding}`);
    } else {
      console.log(`::error title=Secret found in history::${finding}`);
    }
  }
  if (findings.some((f) => f !== KNOWN_HISTORICAL_FINDING)) throw new Error('unexpected secret findings in history');
  console.log(`[ci-fallback] gitleaks ${GITLEAKS_VERSION}: current tree clean; ${findings.length} known historical finding(s)`);
}

const CHECKS = {
  tasks: { marker: 'test:integration:tasks', execute: taskIntegration },
  secrets: { marker: 'Install pinned Gitleaks CLI', execute: secretScan },
};

async function main() {
  if (process.env.GITHUB_ACTIONS !== 'true') return;
  const check = CHECKS[process.argv[2]];
  if (!check) throw new Error('unknown check');
  const workflow = fs.readFileSync(path.join(repoRoot, '.github', 'workflows', 'ci.yml'), 'utf8');
  if (workflow.includes(check.marker)) return;
  console.log(`[ci-fallback] running ${process.argv[2]}`);
  await check.execute();
}

main().catch((err) => {
  console.error(`[ci-fallback] ${String(err.message).replace(/postgres(ql)?:\/\/\S+/gi, '<redacted>')}`);
  process.exit(1);
});
