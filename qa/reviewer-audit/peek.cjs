'use strict';
// Print the shape of one reviewer API response (isolated API only). Usage: node peek.cjs <email> <path>
const BASE = 'http://127.0.0.1:4008/api/v1';
(async () => {
  const [email, url] = process.argv.slice(2);
  const l = await fetch(`${BASE}/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email, password: 'Phase8b!SyntheticPass1' }),
  }).then((r) => r.json());
  const res = await fetch(`${BASE}${url}`, { headers: { Authorization: `Bearer ${l.data.token}` } });
  const json = await res.json();
  console.log(res.status, JSON.stringify(json, null, 1).slice(0, Number(process.argv[4] || 4000)));
})();
