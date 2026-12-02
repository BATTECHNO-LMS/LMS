'use strict';
const { loadPhase8bEnv } = require('./load-phase8b-env.cjs');
loadPhase8bEnv();
const path = require('path');
const { PrismaClient } = require(path.join(__dirname, '../../../backend/node_modules/@prisma/client'));
const seed = require('../state/seed-manifest.json');
(async () => {
  const p = new PrismaClient();
  const o = await p.field_training_opportunities.findUnique({
    where: { id: seed.ids.opportunity },
    select: { id: true, status: true, title: true, assigned_instructor_id: true },
  });
  const a = await p.field_training_applications.findUnique({
    where: { id: seed.ids.application },
    select: {
      id: true,
      opportunity_id: true,
      status: true,
      training_status: true,
      completed_training_hours: true,
      student_id: true,
    },
  });
  const count = await p.field_training_opportunities.count();
  console.log(JSON.stringify({ o, a, opportunityCount: count }, null, 2));
  await p.$disconnect();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
