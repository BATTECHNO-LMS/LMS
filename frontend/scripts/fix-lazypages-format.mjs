import fs from 'node:fs';

const path = 'src/app/router/lazyPages.js';
let s = fs.readFileSync(path, 'utf8');
s = s.replace(/\n, (with\w+)\);/g, ', $1);\n');
fs.writeFileSync(path, s);
console.log('fixed', (s.match(/, with\w+\);/g) || []).length);
