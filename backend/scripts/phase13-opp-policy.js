'use strict';

const { PrismaClient } = require('@prisma/client');
const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({
  datasources: { db: { url: 'postgresql://postgres:postgres@127.0.0.1:5432/lms_v1_spec_tasks' } },
});

(async () => {
  const opp = await prisma.field_training_opportunities.findUnique({
    where: { id: 'fb3849d0-69a8-4d27-9cf6-739552ffec7b' },
    select: { id: true, title: true, completion_rules: true, minimum_passing_score: true },
  });
  console.log(JSON.stringify(opp, null, 2));
  await prisma.$disconnect();
})().catch(async (err) => {
  console.error(err.message);
  await prisma.$disconnect();
  process.exit(1);
});
