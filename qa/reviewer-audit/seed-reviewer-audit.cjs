/**
 * Reviewer portal audit — supplementary synthetic seed on top of Phase 8B seed.
 * Refuses unless the Phase 8B fail-closed guard passes (loopback :55432 only).
 * Synthetic names/emails only. Never prints passwords.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { loadPhase8bEnv } = require('../phase-08b/scripts/load-phase8b-env.cjs');
const { APPROVED_DB } = require('../phase-08b/scripts/phase8bGuard.cjs');

async function main() {
  loadPhase8bEnv();
  if (!String(process.env.DATABASE_URL || '').includes(APPROVED_DB)) {
    throw new Error('Seed refused: DATABASE_URL does not target Phase 8B database');
  }
  const backendRoot = path.join(__dirname, '..', '..', 'backend');
  const { PrismaClient } = require(path.join(backendRoot, 'node_modules', '@prisma/client'));
  const { hashPassword } = require(path.join(backendRoot, 'src', 'utils', 'password'));
  const prisma = new PrismaClient();

  const manifestPath = path.join(__dirname, '..', 'phase-08b', 'state', 'seed-manifest.json');
  const base = JSON.parse(fs.readFileSync(manifestPath, 'utf8')).ids;
  const passwordHash = await hashPassword('Phase8b!SyntheticPass1');
  const roleMap = Object.fromEntries((await prisma.roles.findMany()).map((r) => [r.code, r.id]));
  const now = new Date();
  const day = (offset) => new Date(Date.UTC(2026, 10, 1 + offset));

  async function user(email, fullName, roleCode, universityId, universitySpecialtyId) {
    const u = await prisma.users.create({
      data: {
        email,
        full_name: fullName,
        password_hash: passwordHash,
        status: 'active',
        email_verified_at: now,
        primary_university_id: universityId,
        university_specialty_id: universitySpecialtyId || null,
      },
    });
    await prisma.user_roles.create({ data: { user_id: u.id, role_id: roleMap[roleCode] } });
    await prisma.university_users.create({
      data: { university_id: universityId, user_id: u.id, relationship_type: roleCode },
    });
    return u;
  }

  const uniSpecB = await prisma.university_specialties.create({
    data: {
      university_id: base.uniB,
      specialty_id: base.specialty,
      name_ar: 'برنامج اصطناعي ب',
      name_en: 'Synthetic Program B',
      code: 'SYNTH_PROG_B',
      status: 'active',
    },
  });

  // Reviewers (academic supervisors)
  const reviewerA1 = base.users.reviewerA;
  await prisma.university_users.create({
    data: { university_id: base.uniA, user_id: reviewerA1, relationship_type: 'reviewer' },
  });
  const reviewerA2 = (await user('reviewer.a2@synth-uni-a.test', 'مراجع أكاديمي أ٢', 'reviewer', base.uniA)).id;
  const reviewerB = (await user('reviewer.b@synth-uni-b.test', 'مراجع أكاديمي ب', 'reviewer', base.uniB)).id;
  const reviewerNoUni = await prisma.users.create({
    data: {
      email: 'reviewer.nouni@phase8b.test',
      full_name: 'مراجع بلا جامعة',
      password_hash: passwordHash,
      status: 'active',
      email_verified_at: now,
    },
  });
  await prisma.user_roles.create({ data: { user_id: reviewerNoUni.id, role_id: roleMap.reviewer } });
  for (const [reviewer, uni] of [[reviewerA1, base.uniA], [reviewerA2, base.uniA], [reviewerB, base.uniB]]) {
    await prisma.reviewer_university_assignments.create({
      data: { reviewer_user_id: reviewer, university_id: uni, assignment_source: 'MANUAL', assigned_by_id: base.users.globalAdmin },
    });
  }

  // Extra students
  await prisma.users.update({ where: { id: base.users.studentB }, data: { university_specialty_id: uniSpecB.id } });
  const sA2 = await user('student.a2@synth-uni-a.test', 'طالبة اصطناعية أ٢', 'student', base.uniA, base.uniSpecialty);
  const sA3 = await user('student.a3@synth-uni-a.test', 'طالب اصطناعي أ٣', 'student', base.uniA, base.uniSpecialty);
  const sA4 = await user('student.a4@synth-uni-a.test', 'طالب اصطناعي أ٤', 'student', base.uniA, base.uniSpecialty);
  const sA5 = await user('student.a5@synth-uni-a.test', 'طالب اصطناعي أ٥', 'student', base.uniA, base.uniSpecialty);
  const sA6 = await user('student.a6@synth-uni-a.test', 'طالب اصطناعي أ٦', 'student', base.uniA, base.uniSpecialty);
  const sB2 = await user('student.b2@synth-uni-b.test', 'طالبة اصطناعية ب٢', 'student', base.uniB, uniSpecB.id);

  const O1 = base.opportunity;
  await prisma.field_training_opportunity_eligibility.create({
    data: { opportunity_id: O1, university_id: base.uniA, university_specialty_id: base.uniSpecialty, canonical_specialty_id: base.specialty },
  });

  // Multi-university opportunity (no owner university)
  const O2 = await prisma.field_training_opportunities.create({
    data: {
      title: 'فرصة تدريب ميداني مشتركة اصطناعية',
      slug: `synth-ft-shared-${Date.now()}`,
      university_id: null,
      specialty_id: base.specialty,
      location: 'عن بعد - بيئة اختبار',
      training_mode: 'remote',
      short_description: 'Shared synthetic FT',
      description: 'Multi-university synthetic Field Training opportunity — disposable dataset only',
      status: 'in_progress',
      required_training_hours: 120,
      minimum_attendance_percentage: 80,
      created_by_id: base.users.globalAdmin,
      assigned_instructor_id: base.users.instructorA,
      published_at: now,
      seats_limit: 100,
    },
  });
  for (const [uni, spec] of [[base.uniA, base.uniSpecialty], [base.uniB, uniSpecB.id]]) {
    await prisma.field_training_opportunity_eligibility.create({
      data: { opportunity_id: O2.id, university_id: uni, university_specialty_id: spec, canonical_specialty_id: base.specialty },
    });
  }

  await prisma.field_training_applications.update({
    where: { id: base.application },
    data: { completed_training_hours: 60, attendance_percentage: 66.67, pre_assessment_score: 40, post_assessment_score: null },
  });
  async function app(opportunityId, studentId, fields) {
    return prisma.field_training_applications.create({
      data: { opportunity_id: opportunityId, student_id: studentId, reviewed_at: now, training_started_at: day(0), ...fields },
    });
  }
  const apps = {
    a1o1: { id: base.application, student_id: base.users.studentA },
    a2o1: await app(O1, sA2.id, {
      status: 'approved', training_status: 'completed', completed_training_hours: 140, attendance_percentage: 100,
      pre_assessment_score: 55, post_assessment_score: 90, final_task_status: 'approved',
      completion_eligibility_status: 'eligible', completion_letter_issued_at: now,
    }),
    a3o1: await app(O1, sA3.id, {
      status: 'approved', training_status: 'in_training', completed_training_hours: 30, attendance_percentage: 50, pre_assessment_score: 35,
    }),
    a4o1: await app(O1, sA4.id, { status: 'pending', training_status: 'none' }),
    a5o1: await app(O1, sA5.id, { status: 'rejected', training_status: 'none' }),
    a6o1: await app(O1, sA6.id, {
      status: 'approved', training_status: 'expelled', expelled_at: now, expulsion_reason: 'synthetic', completed_training_hours: 10,
    }),
    a1o2: await app(O2.id, base.users.studentA, { status: 'approved', training_status: 'in_training', completed_training_hours: 20 }),
    b1o2: await app(O2.id, base.users.studentB, { status: 'approved', training_status: 'in_training', completed_training_hours: 25 }),
    b2o2: await app(O2.id, sB2.id, { status: 'approved', training_status: 'completed', completed_training_hours: 120 }),
  };

  const assign = async (key, supervisor, universityId, opportunityId) =>
    prisma.field_training_academic_supervisor_assignments.create({
      data: {
        application_id: apps[key].id,
        student_id: apps[key].student_id,
        opportunity_id: opportunityId,
        university_id: universityId,
        supervisor_user_id: supervisor,
        assigned_by_id: base.users.globalAdmin,
      },
    });
  await assign('a1o1', reviewerA1, base.uniA, O1);
  await assign('a2o1', reviewerA1, base.uniA, O1);
  await assign('a1o2', reviewerA1, base.uniA, O2.id);
  await assign('a3o1', reviewerA2, base.uniA, O1);
  await assign('a6o1', reviewerA2, base.uniA, O1);
  await assign('b1o2', reviewerB, base.uniB, O2.id);
  await assign('b2o2', reviewerB, base.uniB, O2.id);

  // Sessions + attendance on O1
  const sessions = [];
  for (let i = 0; i < 3; i += 1) {
    sessions.push(
      await prisma.field_training_sessions.create({
        data: { opportunity_id: O1, title: `جلسة اصطناعية ${i + 1}`, session_date: day(i * 7), start_time: '10:00', end_time: '12:00' },
      })
    );
  }
  const att = async (key, statuses) => {
    for (let i = 0; i < statuses.length; i += 1) {
      await prisma.field_training_attendance.create({
        data: { session_id: sessions[i].id, application_id: apps[key].id, student_id: apps[key].student_id, status: statuses[i], method: 'manual' },
      });
    }
  };
  await att('a1o1', ['present', 'present', 'absent']);
  await att('a2o1', ['present', 'present', 'present']);
  await att('a3o1', ['present', 'absent', 'absent']);

  // Tasks + submissions on O1
  const t1 = await prisma.field_training_tasks.create({ data: { opportunity_id: O1, title: 'مهمة اصطناعية ١', sort_order: 1, grading_mode: 'MANUAL' } });
  const t2 = await prisma.field_training_tasks.create({
    data: { opportunity_id: O1, title: 'المهمة النهائية الاصطناعية', sort_order: 2, grading_mode: 'MANUAL', is_final_task: true },
  });
  const sub = (task, key, score) =>
    prisma.field_training_task_submissions.create({
      data: {
        task_id: task.id, application_id: apps[key].id, student_id: apps[key].student_id,
        final_student_notes: 'synthetic', review_status: 'graded', manual_score: score, max_score: 10,
        reviewed_by_id: base.users.instructorA, submitted_at: day(10),
      },
    });
  await sub(t1, 'a1o1', 8);
  await sub(t1, 'a2o1', 9);
  await sub(t2, 'a2o1', 10);
  await sub(t1, 'a3o1', 6);

  const out = {
    seededAt: now.toISOString(),
    opportunities: { O1, O2: O2.id },
    reviewers: { reviewerA1, reviewerA2, reviewerB, reviewerNoUni: reviewerNoUni.id },
    applications: Object.fromEntries(Object.entries(apps).map(([k, v]) => [k, v.id])),
    expected: {
      reviewerA1: { assignedApplications: 3, students: ['studentA@O1', 'studentA2@O1', 'studentA@O2'] },
      reviewerA2: { assignedApplications: 2 },
      reviewerB: { assignedApplications: 2 },
      uniA_all_applications_O1_O2: 7,
    },
    note: 'Synthetic only. Password shared with Phase 8B seed; not recorded here.',
  };
  fs.writeFileSync(path.join(__dirname, 'state', 'reviewer-seed-manifest.json'), JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ status: 'REVIEWER_SEEDED', apps: Object.keys(apps).length }));
  await prisma.$disconnect();
}

main().catch((err) => {
  console.error('SEED_FAILED', String(err && err.stack ? err.stack : err).slice(0, 2000));
  process.exit(1);
});
