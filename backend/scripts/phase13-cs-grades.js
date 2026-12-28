'use strict';

const { PrismaClient } = require('@prisma/client');
const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({
  datasources: { db: { url: 'postgresql://postgres:postgres@127.0.0.1:5432/lms_v1_spec_tasks' } },
});

(async () => {
  const student = await prisma.users.findFirst({
    where: { email: 'spec.cs@local.test' },
    select: { id: true, full_name: true },
  });
  const application = await prisma.field_training_applications.findFirst({
    where: { student_id: student.id, opportunity_id: 'fb3849d0-69a8-4d27-9cf6-739552ffec7b' },
    select: { id: true, status: true, training_status: true },
  });
  const submissions = await prisma.field_training_task_submissions.findMany({
    where: { application_id: application.id },
    select: {
      task_id: true,
      review_status: true,
      manual_score: true,
      max_score: true,
      is_draft: true,
      field_training_tasks: { select: { title: true, is_required: true } },
    },
  });
  console.log(JSON.stringify({ student, application, submissions }, null, 2));
  await prisma.$disconnect();
})().catch(async (err) => {
  console.error(err.message);
  await prisma.$disconnect();
  process.exit(1);
});
