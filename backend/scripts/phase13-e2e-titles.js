'use strict';

const { PrismaClient } = require('@prisma/client');
const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({
  datasources: { db: { url: 'postgresql://postgres:postgres@127.0.0.1:5432/lms_v1_spec_tasks' } },
});

(async () => {
  const tasks = await prisma.field_training_tasks.findMany({
    select: { id: true, title: true, opportunity_id: true },
    orderBy: { title: 'asc' },
    take: 40,
  });
  const projects = await prisma.field_training_team_projects.findMany({
    select: { id: true, title: true, status: true },
  });
  console.log(JSON.stringify({ tasks, projects }, null, 2));
  await prisma.$disconnect();
})().catch(async (err) => {
  console.error(err.message);
  await prisma.$disconnect();
  process.exit(1);
});
