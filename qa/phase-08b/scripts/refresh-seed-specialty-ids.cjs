'use strict';
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');
const { loadPhase8bEnv } = require('./load-phase8b-env.cjs');
loadPhase8bEnv();
const req = createRequire(path.join(__dirname, '..', 'runtime', 'package.json'));
const { Client } = req('pg');
(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const specialties = await c.query('SELECT id, code FROM specialties');
  const uniSpecs = await c.query('SELECT id, code, university_id FROM university_specialties');
  const manifestPath = path.join(__dirname, '..', 'state', 'seed-manifest.json');
  const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
  manifest.ids.specialty = specialties.rows[0]?.id || null;
  manifest.ids.uniSpecialty = uniSpecs.rows[0]?.id || null;
  fs.writeFileSync(manifestPath, JSON.stringify(manifest, null, 2));
  console.log(JSON.stringify({ specialty: manifest.ids.specialty, uniSpecialty: manifest.ids.uniSpecialty }, null, 2));
  await c.end();
})().catch((e) => {
  console.error(String(e.message || e));
  process.exit(1);
});
