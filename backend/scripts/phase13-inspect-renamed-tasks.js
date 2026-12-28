'use strict';

const { PrismaClient } = require('@prisma/client');
const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({
  datasources: { db: { url: 'postgresql://postgres:postgres@127.0.0.1:5432/lms_v1_spec_tasks' } },
});

(async () => {
  const tasks = await prisma.field_training_tasks.findMany({
    where: {
      OR: [
        { title: 'Integrated clinic system deliverable' },
        { title: { contains: 'QA', mode: 'insensitive' } },
      ],
    },
    select: {
      id: true,
      title: true,
      task_type: true,
      is_required: true,
      created_at: true,
      description: true,
    },
    orderBy: { created_at: 'asc' },
  });
  console.log(JSON.stringify(tasks, null, 2));
  await prisma.$disconnect();
})().catch(async (err) => {
  console.error(err.message);
  await prisma.$disconnect();
  process.exit(1);
});
