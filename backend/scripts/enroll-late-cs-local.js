'use strict';

const { prisma } = require('../src/config/db');
const { hashPassword } = require('../src/utils/password');

async function main() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error('DATABASE_URL is required');
  const url = new URL(raw);
  if (!['127.0.0.1', 'localhost', '::1'].includes(url.hostname)) throw new Error('Refusing non-local DATABASE_URL');
  if (!url.pathname.includes('lms_v1_spec_tasks')) throw new Error('Refusing unexpected database');

  const role = await prisma.roles.findUnique({ where: { code: 'student' } });
  const uni = await prisma.universities.findFirst({ where: { code: 'SPEC-A' } });
  const spec = await prisma.university_specialties.findFirst({ where: { university_id: uni.id, code: 'CS' } });
  const opp = await prisma.field_training_opportunities.findFirst({ where: { slug: 'spec-fullstack-local' } });
  const password_hash = await hashPassword('SpecTasksLocal!234');
  const user = await prisma.users.upsert({
    where: { email: 'spec.late.cs@local.test' },
    update: {
      university_specialty_id: spec.id,
      specialty_id: spec.specialty_id,
      primary_university_id: uni.id,
      status: 'active',
      password_hash,
    },
    create: {
      email: 'spec.late.cs@local.test',
      full_name: 'Late CS Student',
      password_hash,
      status: 'active',
      university_specialty_id: spec.id,
      specialty_id: spec.specialty_id,
      primary_university_id: uni.id,
      email_verified_at: new Date(),
      activated_at: new Date(),
    },
  });
  await prisma.user_roles.upsert({
    where: { user_id_role_id: { user_id: user.id, role_id: role.id } },
    update: {},
    create: { user_id: user.id, role_id: role.id },
  });
  await prisma.field_training_applications.upsert({
    where: { opportunity_id_student_id: { opportunity_id: opp.id, student_id: user.id } },
    update: { status: 'approved', training_status: 'in_training' },
    create: {
      opportunity_id: opp.id,
      student_id: user.id,
      status: 'approved',
      training_status: 'in_training',
    },
  });
  console.log(JSON.stringify({ ok: true, studentId: user.id }));
}

main()
  .catch((err) => {
    console.error(err.message || err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
