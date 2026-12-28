'use strict';

const { PrismaClient } = require('@prisma/client');
const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({
  datasources: { db: { url: 'postgresql://postgres:postgres@127.0.0.1:5432/lms_v1_spec_tasks' } },
});

(async () => {
  const current = await prisma.field_training_project_submissions.findMany({
    where: { is_current: true },
    select: { project_task_id: true },
  });
  const ids = [...new Set(current.map((row) => row.project_task_id))];
  const updated = ids.length
    ? await prisma.field_training_project_tasks.updateMany({
        where: { id: { in: ids }, kanban_status: { in: ['TODO', 'IN_PROGRESS'] } },
        data: { kanban_status: 'REVIEW', updated_at: new Date() },
      })
    : { count: 0 };
  console.log(JSON.stringify({ submitted_tasks: ids.length, moved_to_review: updated.count }));
  await prisma.$disconnect();
})().catch(async (err) => {
  console.error(err.message);
  await prisma.$disconnect();
  process.exit(1);
});
