'use strict';
require('../../phase-08b/scripts/load-phase8b-env.cjs').loadPhase8bEnv();
const { PrismaClient } = require('../../../backend/node_modules/@prisma/client');
const p = new PrismaClient();
(async () => {
  const rows = await p.users.findMany({
    where: { email: { in: ['student.a@synth-uni-a.test', 'admin.a@synth-uni-a.test'] } },
    select: { email: true, status: true, email_verified_at: true, activated_at: true },
  });
  console.log(JSON.stringify(rows, null, 2));
  await p.$disconnect();
})().catch(async (e) => {
  console.error(e);
  await p.$disconnect().catch(() => {});
  process.exit(1);
});
