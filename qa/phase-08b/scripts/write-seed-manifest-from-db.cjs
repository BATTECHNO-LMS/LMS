'use strict';
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');
const { loadPhase8bEnv } = require('./load-phase8b-env.cjs');
const { redactUrl } = require('./phase8bGuard.cjs');
loadPhase8bEnv();
const req = createRequire(path.join(__dirname, '..', 'runtime', 'package.json'));
const { Client } = req('pg');

(async () => {
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const users = await c.query('SELECT id, email, status, primary_university_id FROM users ORDER BY email');
  const unis = await c.query('SELECT id, code, name FROM universities ORDER BY code');
  const orgs = await c.query('SELECT id, code, name FROM organizations ORDER BY code');
  const opps = await c.query('SELECT id, title, status, university_id FROM field_training_opportunities');
  const apps = await c.query(
    'SELECT id, opportunity_id, student_id, status, training_status, completed_training_hours FROM field_training_applications'
  );
  const byEmail = Object.fromEntries(users.rows.map((u) => [u.email, u.id]));
  const manifest = {
    seededAt: new Date().toISOString(),
    redactedDb: redactUrl(process.env.DATABASE_URL),
    ids: {
      uniA: unis.rows.find((u) => u.code === 'SYNTH_UNI_A')?.id,
      uniB: unis.rows.find((u) => u.code === 'SYNTH_UNI_B')?.id,
      orgA: orgs.rows.find((o) => o.code === 'SYNTH_ORG_A')?.id,
      orgB: orgs.rows.find((o) => o.code === 'SYNTH_ORG_B')?.id,
      opportunity: opps.rows[0]?.id,
      application: apps.rows[0]?.id,
      users: {
        globalAdmin: byEmail['global.admin@phase8b.test'],
        adminA: byEmail['admin.a@synth-uni-a.test'],
        adminB: byEmail['admin.b@synth-uni-b.test'],
        studentA: byEmail['student.a@synth-uni-a.test'],
        studentB: byEmail['student.b@synth-uni-b.test'],
        unverified: byEmail['unverified.a@synth-uni-a.test'],
        restricted: byEmail['restricted.a@synth-uni-a.test'],
        instructorA: byEmail['instructor.a@synth-uni-a.test'],
        reviewerA: byEmail['reviewer.a@synth-uni-a.test'],
        orgAdminA: byEmail['orgadmin.a@synth-org-a.test'],
        traineeA: byEmail['trainee.a@synth-org-a.test'],
        trainerA: byEmail['trainer.a@synth-org-a.test'],
      },
    },
    counts: {
      users: users.rows.length,
      universities: unis.rows.length,
      organizations: orgs.rows.length,
      opportunities: opps.rows.length,
      applications: apps.rows.length,
    },
  };
  const out = path.join(__dirname, '..', 'state', 'seed-manifest.json');
  fs.writeFileSync(out, JSON.stringify(manifest, null, 2));
  console.log(JSON.stringify({ wrote: out, counts: manifest.counts }, null, 2));
  await c.end();
})().catch((e) => {
  console.error(String(e.message || e).slice(0, 400));
  process.exit(1);
});
