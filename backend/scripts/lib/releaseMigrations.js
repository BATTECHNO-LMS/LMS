'use strict';

const crypto = require('crypto');
const fs = require('fs');
const path = require('path');

const MIGRATIONS_DIR = path.join(__dirname, '..', '..', 'prisma', 'migrations');

function listMigrations(dir = MIGRATIONS_DIR) {
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory() && /^\d{14}_/.test(d.name))
    .map((d) => d.name)
    .sort()
    .map((name) => {
      const sql = fs.readFileSync(path.join(dir, name, 'migration.sql'), 'utf8').replace(/\r\n/g, '\n');
      return { name, checksum: crypto.createHash('sha256').update(sql).digest('hex') };
    });
}

function summarizeHistory(rows, migrations = listMigrations()) {
  const applied = new Set(rows.filter((r) => r.finished_at && !r.rolled_back_at).map((r) => r.migration_name));
  const failed = rows.filter((r) => !r.finished_at && !r.rolled_back_at).map((r) => r.migration_name);
  const pending = migrations.filter((m) => !applied.has(m.name));
  return { applied: applied.size, failed, pending };
}

function planDigest(pending) {
  return crypto
    .createHash('sha256')
    .update(pending.map((m) => `${m.name}:${m.checksum}`).join('\n'))
    .digest('hex');
}

function resolveDirectUrl(env) {
  const direct = String(env.DIRECT_URL || '').trim();
  if (direct) return direct;
  const url = String(env.DATABASE_URL || '').trim();
  return /-pooler\./i.test(url) ? url.replace(/-pooler\./i, '.') : url;
}

function hostOf(url) {
  try {
    return new URL(url).hostname;
  } catch {
    return '(invalid)';
  }
}

module.exports = { listMigrations, summarizeHistory, planDigest, resolveDirectUrl, hostOf };
