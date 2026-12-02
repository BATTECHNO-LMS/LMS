#!/usr/bin/env node
/**
 * Phase 7 — permanent asset performance budgets (local).
 * Fails on unexpected growth of application-owned static assets.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import crypto from 'node:crypto';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.join(__dirname, '..');

const BUDGETS = {
  maxSvgKb: 220,
  maxRasterInSrcKb: 120,
  maxPublicPartnerPngKb: 100,
  maxTotalLandingIllustrationsKb: 450,
  maxDuplicateExactPairs: 0,
};

const EXT = new Set(['.png', '.jpg', '.jpeg', '.webp', '.avif', '.svg', '.gif', '.ico']);

function walk(dir, out = []) {
  if (!fs.existsSync(dir)) return out;
  for (const name of fs.readdirSync(dir)) {
    const p = path.join(dir, name);
    const st = fs.statSync(p);
    if (st.isDirectory()) walk(p, out);
    else if (EXT.has(path.extname(name).toLowerCase())) out.push(p);
  }
  return out;
}

function kb(n) {
  return Math.round((n / 1024) * 10) / 10;
}

const files = [
  ...walk(path.join(root, 'src/assets')),
  ...walk(path.join(root, 'public')),
];

const issues = [];
const hashes = new Map();
let landingIllustBytes = 0;

for (const file of files) {
  const size = fs.statSync(file).size;
  const rel = path.relative(root, file).replace(/\\/g, '/');
  const ext = path.extname(file).toLowerCase();
  const sizeKb = kb(size);

  if (rel.includes('landing/illustrations') && ext === '.svg') {
    landingIllustBytes += size;
  }

  if (ext === '.svg' && sizeKb > BUDGETS.maxSvgKb) {
    issues.push(`SVG over budget: ${rel} (${sizeKb} KB > ${BUDGETS.maxSvgKb})`);
  }
  if (rel.startsWith('src/assets/') && ['.png', '.jpg', '.jpeg'].includes(ext) && sizeKb > BUDGETS.maxRasterInSrcKb) {
    issues.push(`Raster over budget: ${rel} (${sizeKb} KB > ${BUDGETS.maxRasterInSrcKb})`);
  }
  if (rel.startsWith('public/partners/') && ext === '.png' && sizeKb > BUDGETS.maxPublicPartnerPngKb) {
    issues.push(`Public partner PNG over budget: ${rel} (${sizeKb} KB > ${BUDGETS.maxPublicPartnerPngKb})`);
  }

  const hash = crypto.createHash('sha256').update(fs.readFileSync(file)).digest('hex');
  if (!hashes.has(hash)) hashes.set(hash, []);
  hashes.get(hash).push(rel);
}

const landingKb = kb(landingIllustBytes);
if (landingKb > BUDGETS.maxTotalLandingIllustrationsKb) {
  issues.push(
    `Landing illustrations total ${landingKb} KB > ${BUDGETS.maxTotalLandingIllustrationsKb}`
  );
}

let dupPairs = 0;
for (const [, paths] of hashes) {
  if (paths.length < 2) continue;
  // Ignore intentional prepare-script source↔derivative pairs across folders with different colors.
  const uniqueDirs = new Set(paths.map((p) => path.dirname(p)));
  if (uniqueDirs.size === 1) {
    dupPairs += 1;
    issues.push(`Exact duplicate assets: ${paths.join(' , ')}`);
  }
}

const report = {
  files: files.length,
  landingIllustrationsKb: landingKb,
  budgets: BUDGETS,
  issues,
};

const outDir = path.join(root, '..', 'docs', 'refactoring', 'phase-07', 'manifests');
fs.mkdirSync(outDir, { recursive: true });
fs.writeFileSync(path.join(outDir, 'asset-budget-report.json'), JSON.stringify(report, null, 2));

console.log(JSON.stringify(report, null, 2));
if (issues.length) {
  console.error(`Asset budget FAILED (${issues.length} issue(s))`);
  process.exit(1);
}
console.log('Asset budget OK');
