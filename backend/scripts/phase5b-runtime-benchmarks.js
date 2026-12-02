'use strict';

/**
 * Phase 5B isolated runtime benchmarks — no Neon, no real DB, no production.
 */
const path = require('path');
const fs = require('fs');
const http = require('http');
const { performance } = require('perf_hooks');
const { applyIsolatedEnv, installNetworkGuard, assertSafeDatabaseUrl } = require('../tests/helpers/isolatedEnv');

applyIsolatedEnv();
installNetworkGuard();
const safety = assertSafeDatabaseUrl(process.env.DATABASE_URL);
if (!safety.ok) {
  console.error('ABORT', safety);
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

function percentile(sorted, p) {
  if (!sorted.length) return null;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx];
}

function timed(label, fn) {
  const t0 = performance.now();
  const before = mem();
  const result = fn();
  const ms = performance.now() - t0;
  return { label, ms: Math.round(ms * 100) / 100, memBefore: before, memAfter: mem(), resultType: typeof result };
}

const out = {
  node: process.version,
  platform: process.platform,
  isolated: true,
  databaseUrlSafe: safety,
  phase: '5b',
  measurements: [],
};

out.measurements.push(timed('require_env', () => require('../src/config/env')));
out.measurements.push(timed('require_scoring', () => require('../src/modules/fieldTraining/fieldTrainingEvaluation.scoring')));
out.measurements.push(timed('require_evaluation_facade', () => require('../src/modules/fieldTraining/fieldTrainingEvaluation.service')));
out.measurements.push(timed('require_trainingPrograms_facade', () => require('../src/modules/trainingPrograms/trainingPrograms.service')));
out.measurements.push(
  timed('require_lazy_exceljs_helper', () => require('../src/shared/lazy/exceljs'))
);
out.measurements.push(
  timed('exceljs_first_load', () => {
    const { getExcelJS } = require('../src/shared/lazy/exceljs');
    return getExcelJS();
  })
);
out.measurements.push(
  timed('exceljs_cached', () => {
    const { getExcelJS } = require('../src/shared/lazy/exceljs');
    return getExcelJS();
  })
);

let appRequireMs = null;
try {
  const m = timed('require_app', () => require('../src/app'));
  out.measurements.push(m);
  appRequireMs = m.ms;
} catch (err) {
  out.appRequireError = String(err && err.message);
}

// Synthetic HTTP concurrency (non-DB) — closes Phase 5 gap
async function runConcurrency(concurrency, total) {
  const server = http.createServer((req, res) => {
    // Simulate light serialization similar to list endpoints
    const payload = {
      ok: true,
      items: Array.from({ length: 50 }, (_, i) => ({
        id: `id-${i}`,
        title: `Item ${i}`,
        meta: { a: i, b: i * 2 },
      })),
    };
    const body = JSON.stringify(payload);
    res.writeHead(200, { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) });
    res.end(body);
  });
  await new Promise((r) => server.listen(0, '127.0.0.1', r));
  const { port } = server.address();
  const latencies = [];
  let errors = 0;
  let next = 0;
  const t0 = performance.now();
  async function worker() {
    while (next < total) {
      const i = next++;
      const start = performance.now();
      try {
        await new Promise((resolve, reject) => {
          const req = http.get({ host: '127.0.0.1', port, path: `/?i=${i}`, timeout: 5000 }, (res) => {
            res.resume();
            res.on('end', resolve);
            res.on('error', reject);
          });
          req.on('error', reject);
          req.on('timeout', () => {
            req.destroy();
            reject(new Error('timeout'));
          });
        });
        latencies.push(performance.now() - start);
      } catch {
        errors += 1;
      }
    }
  }
  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  const elapsed = performance.now() - t0;
  server.close();
  latencies.sort((a, b) => a - b);
  return {
    concurrency,
    total,
    errors,
    elapsedMs: Math.round(elapsed * 100) / 100,
    throughputRps: Math.round((total / (elapsed / 1000)) * 100) / 100,
    p50: latencies.length ? Math.round(percentile(latencies, 50) * 100) / 100 : null,
    p95: latencies.length ? Math.round(percentile(latencies, 95) * 100) / 100 : null,
    p99: latencies.length ? Math.round(percentile(latencies, 99) * 100) / 100 : null,
    mem: mem(),
  };
}

(async () => {
  // Event loop delay sample (monitor briefly)
  const delays = [];
  const elStart = performance.now();
  for (let i = 0; i < 20; i += 1) {
    const a = performance.now();
    await new Promise((r) => setImmediate(r));
    delays.push(performance.now() - a);
  }
  delays.sort((a, b) => a - b);
  out.eventLoop = {
    sampleMs: Math.round((performance.now() - elStart) * 100) / 100,
    p50: Math.round(percentile(delays, 50) * 1000) / 1000,
    p95: Math.round(percentile(delays, 95) * 1000) / 1000,
    max: Math.round(delays[delays.length - 1] * 1000) / 1000,
  };

  out.concurrency = [];
  for (const c of [1, 10, 25, 50]) {
    out.concurrency.push(await runConcurrency(c, c * 20));
  }

  // Excel workbook first/repeat synthetic
  const { getExcelJS } = require('../src/shared/lazy/exceljs');
  const ExcelJS = getExcelJS();
  const excelTimes = [];
  for (let i = 0; i < 5; i += 1) {
    const t0 = performance.now();
    const wb = new ExcelJS.Workbook();
    const ws = wb.addWorksheet('Sheet1');
    ws.addRow(['id', 'name', 'score']);
    for (let r = 0; r < 100; r += 1) ws.addRow([r, `طالب ${r}`, (r % 100) + 0.5]);
    await wb.xlsx.writeBuffer();
    excelTimes.push(performance.now() - t0);
  }
  excelTimes.sort((a, b) => a - b);
  out.excelSynthetic = {
    runs: 5,
    firstMs: Math.round(excelTimes[0] * 100) / 100,
    medianMs: Math.round(percentile(excelTimes, 50) * 100) / 100,
    p95Ms: Math.round(percentile(excelTimes, 95) * 100) / 100,
    memAfter: mem(),
  };

  out.idleMem = mem();
  out.loadedModuleCount = Object.keys(require.cache).length;
  out.activeHandlesApprox =
    typeof process._getActiveHandles === 'function' ? process._getActiveHandles().length : null;
  out.appRequireMs = appRequireMs;

  const outDir = path.join(__dirname, '..', '..', 'docs', 'refactoring', 'phase-05b', 'manifests');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'phase5b-runtime-benchmarks.json');
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ wrote: outPath, appRequireMs, eventLoop: out.eventLoop, concurrency: out.concurrency.map((c) => ({ c: c.concurrency, p95: c.p95, rps: c.throughputRps })), excel: out.excelSynthetic, modules: out.loadedModuleCount, idleMem: out.idleMem }, null, 2));
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
