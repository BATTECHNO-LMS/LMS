'use strict';

const { PrismaClient } = require('@prisma/client');

const url = 'postgresql://postgres:postgres@127.0.0.1:5432/lms_v1_spec_tasks';
const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({ datasources: { db: { url } } });

(async () => {
  const projects = await prisma.field_training_team_projects.updateMany({
    where: { title: { contains: 'QA phase', mode: 'insensitive' } },
    data: { title: 'Integrated multidisciplinary clinic system' },
  });
  const tasks = await prisma.field_training_tasks.updateMany({
    where: { title: { contains: 'QA phase', mode: 'insensitive' } },
    data: { title: 'Integrated clinic system deliverable' },
  });
  console.log(JSON.stringify({ projects: projects.count, tasks: tasks.count }));
  await prisma.$disconnect();
})().catch(async (err) => {
  console.error(err.message);
  await prisma.$disconnect();
  process.exit(1);
});
