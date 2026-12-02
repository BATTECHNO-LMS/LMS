import fs from 'node:fs';
import zlib from 'node:zlib';

const html = fs.readFileSync('dist/index.html', 'utf8');
const refs = [...html.matchAll(/assets\/([^"'\s>]+)/g)].map((m) => m[1]);
let raw = 0;
let gzip = 0;
for (const f of new Set(refs)) {
  const p = `dist/assets/${f}`;
  if (!fs.existsSync(p)) continue;
  const b = fs.readFileSync(p);
  const g = zlib.gzipSync(b, { level: 9 });
  raw += b.length;
  gzip += g.length;
  console.log(`${f}\traw=${b.length}\tgzip9=${g.length}`);
}
console.log(`TOTAL\traw=${raw}\tgzip9=${gzip}`);
const assets = fs.readdirSync('dist/assets');
let sum = 0;
for (const f of assets) sum += fs.statSync(`dist/assets/${f}`).size;
console.log(`DIST_ASSETS_TOTAL\t${sum}`);
