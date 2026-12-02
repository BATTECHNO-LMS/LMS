import fs from 'node:fs';

const s = fs.readFileSync('src/assets/landing/illustrations/features-dashboard.svg', 'utf8');
const m = s.match(/viewBox="([^"]+)"/);
console.log({
  viewBox: m && m[1],
  len: s.length,
  hasImage: /<image/i.test(s),
  pathCount: (s.match(/<path/g) || []).length,
  defs: (s.match(/<defs/g) || []).length,
  groups: (s.match(/<g[\s>]/g) || []).length,
});
