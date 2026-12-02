#!/usr/bin/env node
/**
 * Distinguish entry chunk vs complete initial JS dependency graph
 * (script[type=module] + link[rel=modulepreload] from dist/index.html).
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const dist = join(root, 'dist');
const htmlPath = join(dist, 'index.html');

if (!existsSync(htmlPath)) {
  console.error('Missing dist/index.html — run npm run build first');
  process.exit(1);
}

const html = readFileSync(htmlPath, 'utf8');
const entryMatch = html.match(/<script[^>]+type="module"[^>]+src="([^"]+)"/);
const preloadMatches = [...html.matchAll(/<link[^>]+rel="modulepreload"[^>]+href="([^"]+)"/g)];
const cssMatches = [...html.matchAll(/<link[^>]+rel="stylesheet"[^>]+href="([^"]+)"/g)];

function abs(href) {
  return join(dist, href.replace(/^\//, ''));
}

function sizeOf(filePath) {
  const buf = readFileSync(filePath);
  return { raw: buf.length, gzip: gzipSync(buf).length };
}

const rows = [];
if (entryMatch) {
  const href = entryMatch[1];
  const s = sizeOf(abs(href));
  rows.push({ role: 'entry', href, ...s });
}
for (const m of preloadMatches) {
  const href = m[1];
  const s = sizeOf(abs(href));
  rows.push({ role: 'modulepreload', href, ...s });
}

const jsRaw = rows.reduce((a, r) => a + r.raw, 0);
const jsGzip = rows.reduce((a, r) => a + r.gzip, 0);
const css = cssMatches.map((m) => {
  const href = m[1];
  return { href, ...sizeOf(abs(href)) };
});
const cssRaw = css.reduce((a, r) => a + r.raw, 0);
const cssGzip = css.reduce((a, r) => a + r.gzip, 0);

const report = {
  measuredAt: new Date().toISOString(),
  entryChunk: rows.find((r) => r.role === 'entry') || null,
  modulepreloads: rows.filter((r) => r.role === 'modulepreload'),
  initialJsGraph: { rawBytes: jsRaw, gzipBytes: jsGzip, fileCount: rows.length },
  initialCss: { files: css, rawBytes: cssRaw, gzipBytes: cssGzip },
  note: 'Initial JS graph = entry script + all modulepreload links. Do not equate entry alone with cold transfer.',
};

const outDir = join(root, '..', 'docs', 'refactoring', 'phase-02', 'manifests');
try {
  writeFileSync(join(outDir, 'initial-js-graph.json'), JSON.stringify(report, null, 2));
} catch {
  /* docs dir may not exist yet */
}

function kb(n) {
  return (n / 1024).toFixed(2);
}

console.log('Entry chunk:', report.entryChunk?.href, `${kb(report.entryChunk?.raw)} / ${kb(report.entryChunk?.gzip)} KB`);
console.log('Initial JS graph files:', report.initialJsGraph.fileCount);
console.log(
  'Initial JS graph TOTAL:',
  `${kb(jsRaw)} KB raw / ${kb(jsGzip)} KB gzip`
);
for (const r of rows) {
  console.log(`  [${r.role}] ${kb(r.raw)} / ${kb(r.gzip)}  ${r.href}`);
}
console.log(`Initial CSS: ${kb(cssRaw)} / ${kb(cssGzip)} KB`);
