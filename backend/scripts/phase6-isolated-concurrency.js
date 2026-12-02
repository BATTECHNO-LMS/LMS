'use strict';

/**
 * Phase 6 — isolated synthetic concurrency benchmark (mocked handlers, no DB, no Neon).
 * Usage: node scripts/phase6-isolated-concurrency.js
 */

const http = require('http');
const { performance } = require('perf_hooks');
const path = require('path');
const fs = require('fs');
const { applyIsolatedEnv, installNetworkGuard, assertSafeDatabaseUrl } = require('../tests/helpers/isolatedEnv');

applyIsolatedEnv();
installNetworkGuard();

const safety = assertSafeDatabaseUrl(process.env.DATABASE_URL);
if (!safety.ok) {
  console.error('ABORT', safety);
  process.exit(2);
}

function percentile(sorted, p) {
  if (!sorted.length) return null;
  const idx = Math.min(sorted.length - 1, Math.ceil((p / 100) * sorted.length) - 1);
  return sorted[idx];
}

function mem() {
  const m = process.memoryUsage();
  return {
    rssMb: Math.round((m.rss / 1024 / 1024) * 100) / 100,
    heapUsedMb: Math.round((m.heapUsed / 1024 / 1024) * 100) / 100,
  };
}

async function runLevel(concurrency, totalRequests) {
  const server = http.createServer((req, res) => {
    // Synthetic JSON — no Prisma.
    const body = JSON.stringify({
      ok: true,
      path: req.url,
      synthetic: true,
      items: Array.from({ length: 20 }, (_, i) => ({ id: i, label: `row-${i}` })),
    });
    res.writeHead(200, {
      'Content-Type': 'application/json',
      'Content-Length': Buffer.byteLength(body),
    });
    res.end(body);
  });

  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  const latencies = [];
  let errors = 0;
  const t0 = performance.now();

  let next = 0;
  async function worker() {
    while (next < totalRequests) {
      const i = next;
      next += 1;
      const start = performance.now();
      try {
        await new Promise((resolve, reject) => {
          const req = http.get(
            { host: '127.0.0.1', port, path: `/synthetic?i=${i}`, timeout: 5000 },
            (res) => {
              res.resume();
              res.on('end', resolve);
              res.on('error', reject);
            }
          );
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
    totalRequests,
    errors,
    elapsedMs: Math.round(elapsed * 100) / 100,
    throughputRps: Math.round((totalRequests / (elapsed / 1000)) * 100) / 100,
    p50: latencies.length ? Math.round(percentile(latencies, 50) * 100) / 100 : null,
    p95: latencies.length ? Math.round(percentile(latencies, 95) * 100) / 100 : null,
    p99: latencies.length ? Math.round(percentile(latencies, 99) * 100) / 100 : null,
    min: latencies[0] ?? null,
    max: latencies[latencies.length - 1] ?? null,
    mem: mem(),
  };
}

(async () => {
  const levels = [1, 10, 25, 50];
  const results = [];
  for (const c of levels) {
    results.push(await runLevel(c, c * 20));
  }
  const out = {
    node: process.version,
    platform: process.platform,
    isolated: true,
    databaseUrlSafe: safety,
    note: 'Synthetic local HTTP only — not production capacity.',
    results,
  };
  const outDir = path.join(__dirname, '..', '..', 'docs', 'refactoring', 'phase-06', 'manifests');
  fs.mkdirSync(outDir, { recursive: true });
  const outPath = path.join(outDir, 'backend-isolated-concurrency.json');
  fs.writeFileSync(outPath, JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ wrote: outPath, results }, null, 2));
})().catch((err) => {
  console.error(err);
  process.exit(1);
});
