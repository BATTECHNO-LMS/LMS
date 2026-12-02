import fs from 'node:fs';

const data = JSON.parse(fs.readFileSync('dist/stats-2b.html', 'utf8'));
const parts = data.nodeParts;

function sum(node, key = 'renderedLength') {
  if (node.uid && parts[node.uid]) return parts[node.uid][key] || 0;
  return (node.children || []).reduce((s, c) => s + sum(c, key), 0);
}

function flatten(node, path, out) {
  const name = node.name || '';
  const p = path ? `${path}/${name}` : name;
  if (node.uid) {
    const pr = parts[node.uid] || {};
    out.push({
      id: p,
      raw: pr.renderedLength || 0,
      gzip: pr.gzipLength || 0,
    });
  }
  for (const c of node.children || []) flatten(c, p, out);
}

const chunks = (data.tree.children || []).map((c) => ({
  name: c.name,
  raw: sum(c),
  gzip: sum(c, 'gzipLength'),
  node: c,
}));
chunks.sort((a, b) => b.raw - a.raw);

console.log('TOP CHUNKS BY RAW');
for (const c of chunks.slice(0, 25)) {
  console.log(`${c.raw}\t${c.gzip}\t${c.name}`);
}

const entry = chunks.find((c) => /index-.*\.js$/.test(c.name) && c.raw > 200000);
console.log('\nENTRY', entry?.name, entry?.raw, entry?.gzip);

if (!entry) process.exit(0);

const mods = [];
flatten(entry.node, '', mods);
mods.sort((a, b) => b.raw - a.raw);

console.log('\nTOP ENTRY MODULES');
for (const m of mods.slice(0, 60)) {
  const id = m.id
    .replace(/\\/g, '/')
    .replace(/^.*node_modules\//, 'nm:')
    .replace(/^.*\/src\//, 'src/');
  console.log(`${m.raw}\t${m.gzip}\t${id.slice(-160)}`);
}

const groups = {};
for (const m of mods) {
  const s = m.id.replace(/\\/g, '/');
  let g = 'other';
  if (s.includes('node_modules/')) {
    const idx = s.indexOf('node_modules/') + 'node_modules/'.length;
    const rest = s.slice(idx);
    g = rest.startsWith('@')
      ? rest.split('/').slice(0, 2).join('/')
      : rest.split('/')[0];
    g = `nm:${g}`;
  } else if (s.includes('/src/')) {
    const rest = s.slice(s.indexOf('/src/') + 5);
    g = `src/${rest.split('/')[0]}`;
  }
  groups[g] = (groups[g] || 0) + m.raw;
}

console.log('\nGROUPED');
for (const [k, v] of Object.entries(groups).sort((a, b) => b[1] - a[1]).slice(0, 30)) {
  console.log(`${v}\t${k}`);
}
