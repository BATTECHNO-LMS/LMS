#!/usr/bin/env node
/**
 * Lightweight bundle budget checker — reads dist/index.html modulepreload graph.
 * Does not fail the build by default; exits 1 only with --strict and overages.
 */
import { readFileSync, existsSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const htmlPath = join(dist, 'index.html');
const strict = process.argv.includes('--strict');

/** Budgets derived from post–Phase 4 baseline (Vite decimal kB ≈ bytes/1000). Adjust after measured optimizations. */
const BUDGETS = {
  entryRawKb: 420,
  initialJsGraphRawKb: 750,
  initialCssRawKb: 250,
  maxSingleChunkRawKb: 450,
};

function abs(href) {
  return join(dist, href.replace(/^\//, ''));
}

function sizeOf(filePath) {
  const buf = readFileSync(filePath);
  return { raw: buf.length, gzip: gzipSync(buf).length };
}

if (!existsSync(htmlPath)) {
  console.error('Missing dist/index.html — run npm run build first');
  process.exit(2);
}

const html = readFileSync(htmlPath, 'utf8');
const entryMatch = html.match(/<script[^>]+type="module"[^>]+src="([^"]+)"/);
const preloads = [...html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g)].map((m) => m[1]);
const cssHrefs = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)].map((m) => m[1]);

const jsFiles = [];
if (entryMatch) jsFiles.push({ role: 'entry', href: entryMatch[1], ...sizeOf(abs(entryMatch[1])) });
for (const href of preloads) jsFiles.push({ role: 'modulepreload', href, ...sizeOf(abs(href)) });

const jsRaw = jsFiles.reduce((a, f) => a + f.raw, 0);
const jsGzip = jsFiles.reduce((a, f) => a + f.gzip, 0);
const css = cssHrefs.map((href) => ({ href, ...sizeOf(abs(href)) }));
const cssRaw = css.reduce((a, c) => a + c.raw, 0);

const entry = jsFiles.find((f) => f.role === 'entry');
const report = {
  measuredAt: new Date().toISOString(),
  budgets: BUDGETS,
  entryRawKb: entry ? entry.raw / 1000 : null,
  entryGzipKb: entry ? entry.gzip / 1000 : null,
  initialJsGraphRawKb: jsRaw / 1000,
  initialJsGraphGzipKb: jsGzip / 1000,
  initialCssRawKb: cssRaw / 1000,
  files: jsFiles.map((f) => ({
    role: f.role,
    href: f.href,
    rawKb: +(f.raw / 1000).toFixed(2),
    gzipKb: +(f.gzip / 1000).toFixed(2),
  })),
  css: css.map((c) => ({ href: c.href, rawKb: +(c.raw / 1000).toFixed(2) })),
  violations: [],
};

if (report.entryRawKb != null && report.entryRawKb > BUDGETS.entryRawKb) {
  report.violations.push(`entry ${report.entryRawKb.toFixed(1)} > ${BUDGETS.entryRawKb}`);
}
if (report.initialJsGraphRawKb > BUDGETS.initialJsGraphRawKb) {
  report.violations.push(`initial JS graph ${report.initialJsGraphRawKb.toFixed(1)} > ${BUDGETS.initialJsGraphRawKb}`);
}
if (report.initialCssRawKb > BUDGETS.initialCssRawKb) {
  report.violations.push(`initial CSS ${report.initialCssRawKb.toFixed(1)} > ${BUDGETS.initialCssRawKb}`);
}

const outDir = join(root, '..', 'docs', 'refactoring', 'phase-04', 'manifests');
try {
  mkdirSync(outDir, { recursive: true });
  writeFileSync(join(outDir, 'bundle-budget-report.json'), JSON.stringify(report, null, 2));
} catch {
  /* ignore */
}

console.log('Entry:', report.entryRawKb?.toFixed(2), '/', report.entryGzipKb?.toFixed(2), 'kB');
console.log('Initial JS graph:', report.initialJsGraphRawKb.toFixed(2), '/', report.initialJsGraphGzipKb.toFixed(2), 'kB');
console.log('Initial CSS:', report.initialCssRawKb.toFixed(2), 'kB');
if (report.violations.length) {
  console.log('Budget notes:', report.violations.join('; '));
  if (strict) process.exit(1);
} else {
  console.log('Within soft budgets.');
}
