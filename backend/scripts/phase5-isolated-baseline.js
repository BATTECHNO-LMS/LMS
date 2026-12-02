'use strict';

/**
 * Phase 5 isolated backend baseline — NO production .env, NO real DB, NO network to Neon.
 * Usage: node scripts/phase5-isolated-baseline.js
 */

const path = require('path');
const fs = require('fs');
const { applyIsolatedEnv, installNetworkGuard, assertSafeDatabaseUrl } = require('../tests/helpers/isolatedEnv');

applyIsolatedEnv();
installNetworkGuard();

const safety = assertSafeDatabaseUrl(process.env.DATABASE_URL);
if (!safety.ok) {
  console.error('BASELINE_ABORT', safety);
  process.exit(2);
}

function mem() {
  const m = process.memoryUsage();
  return {
    rssMb: Math.round((m.rss / 1024 / 1024) * 100) / 100,
    heapUsedMb: Math.round((m.heapUsed / 1024 / 1024) * 100) / 100,
    heapTotalMb: Math.round((m.heapTotal / 1024 / 1024) * 100) / 100,
  };
}

function timed(label, fn) {
  const t0 = process.hrtime.bigint();
  const before = mem();
  const result = fn();
  const t1 = process.hrtime.bigint();
  return {
    label,
    ms: Number(t1 - t0) / 1e6,
    memBefore: before,
    memAfter: mem(),
    result,
  };
}

const results = {
  node: process.version,
  platform: process.platform,
  isolated: true,
  databaseUrlSafe: safety,
  databaseHost: '127.0.0.1:1 (synthetic never-connect)',
  measurements: [],
};

results.measurements.push(
  timed('require_env', () => require('../src/config/env'))
);

results.measurements.push(
  timed('require_scoring', () => require('../src/modules/fieldTraining/fieldTrainingEvaluation.scoring'))
);

results.measurements.push(
  timed('require_policy', () => require('../src/modules/fieldTraining/fieldTraining.policy.service'))
);

results.measurements.push(
  timed('require_lazy_exceljs_helper', () => require('../src/shared/lazy/exceljs'))
);

const excelFirst = timed('exceljs_first_load', () => {
  const { getExcelJS } = require('../src/shared/lazy/exceljs');
  return getExcelJS();
});
results.measurements.push(excelFirst);

results.measurements.push(
  timed('exceljs_cached_reload', () => {
    const { getExcelJS } = require('../src/shared/lazy/exceljs');
    return getExcelJS();
  })
);

// Express app init without listen — may pull many modules; still isolated (no Neon).
let appMs = null;
try {
  const appMeasure = timed('require_app_express', () => require('../src/app'));
  results.measurements.push(appMeasure);
  appMs = appMeasure.ms;
} catch (err) {
  results.appRequireError = {
    message: String(err && err.message),
    code: err && err.code,
  };
}

results.idleMem = mem();
results.loadedModuleCount = Object.keys(require.cache).length;
results.activeHandlesApprox = (typeof process._getActiveHandles === 'function'
  ? process._getActiveHandles().length
  : null);
results.activeRequestsApprox = (typeof process._getActiveRequests === 'function'
  ? process._getActiveRequests().length
  : null);

const outDir = path.join(__dirname, '..', '..', 'docs', 'refactoring', 'phase-05', 'manifests');
fs.mkdirSync(outDir, { recursive: true });
const outPath = path.join(outDir, 'backend-isolated-baseline.json');
fs.writeFileSync(outPath, JSON.stringify(results, null, 2));
console.log(JSON.stringify({ wrote: outPath, appMs, idleMem: results.idleMem, modules: results.loadedModuleCount }, null, 2));
