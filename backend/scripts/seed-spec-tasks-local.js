'use strict';

/**
 * Isolated local seed for specialization-based Field Training tasks.
 * Refuses Neon / non-local hosts. Does not load production credentials into fixtures.
 */

const path = require('path');
const fs = require('fs');

function assertLocalUrl(raw) {
  if (!raw) throw new Error('DATABASE_URL is required');
  const parsed = new URL(raw);
  const host = (parsed.hostname || '').toLowerCase();
  const db = (parsed.pathname || '').replace(/^\//, '').split('?')[0];
  if (!['127.0.0.1', 'localhost', '::1'].includes(host)) {
    throw new Error('Refusing non-local DATABASE_URL');
  }
  if (host.includes('neon.tech')) throw new Error('Refusing Neon');
  if (!['lms_v1_spec_tasks', 'lms_v1_spec_tasks_it', 'lms_ci_spec_tasks'].includes(db)) {
    throw new Error(`Refusing database ${db}; expected an isolated local spec-tasks database`);
  }
}

if (!process.env.DATABASE_URL) {
  require('dotenv').config({ path: path.join(__dirname, '..', '.env') });
}
assertLocalUrl(process.env.DATABASE_URL);

const { prisma } = require('../src/config/db');
const { hashPassword } = require('../src/utils/password');

const PASSWORD = 'SpecTasksLocal!234';

async function upsertRole(code, name, scope) {
  return prisma.roles.upsert({
    where: { code },
    update: { name, scope },
    create: { code, name, scope, description: name },
  });
}

async function upsertUser({ email, fullName, role, universityId, specialtyId, universitySpecialtyId, orgId }) {
  const password_hash = await hashPassword(PASSWORD);
  const user = await prisma.users.upsert({
    where: { email },
    update: {
      full_name: fullName,
      password_hash,
      status: 'active',
      primary_university_id: universityId || null,
      specialty_id: specialtyId || null,
      university_specialty_id: universitySpecialtyId || null,
      email_verified_at: new Date(),
      activated_at: new Date(),
    },
    create: {
      email,
      full_name: fullName,
      password_hash,
      status: 'active',
      primary_university_id: universityId || null,
      specialty_id: specialtyId || null,
      university_specialty_id: universitySpecialtyId || null,
      email_verified_at: new Date(),
      activated_at: new Date(),
    },
  });
  await prisma.user_roles.upsert({
    where: { user_id_role_id: { user_id: user.id, role_id: role.id } },
    update: {},
    create: { user_id: user.id, role_id: role.id },
  });
  if (orgId) {
    const existing = await prisma.user_organization_assignments.findFirst({
      where: { user_id: user.id, organization_id: orgId, is_active: true },
    });
    if (!existing) {
      await prisma.user_organization_assignments.create({
        data: {
          user_id: user.id,
          organization_id: orgId,
          role_code: role.code,
          is_active: true,
        },
      });
    }
    await prisma.users.update({
      where: { id: user.id },
      data: { preferred_organization_id: orgId },
    });
  }
  return user;
}

async function seed() {
  const roles = {
    super_admin: await upsertRole('super_admin', 'Super Admin', 'global'),
    admin: await upsertRole('admin', 'Admin', 'university'),
    instructor: await upsertRole('instructor', 'Instructor', 'university'),
    reviewer: await upsertRole('reviewer', 'Reviewer', 'university'),
    student: await upsertRole('student', 'Student', 'university'),
  };

  const orgA = await prisma.organizations.upsert({
    where: { code: 'SPEC-UNI-A' },
    update: { name: 'جامعة الاختبار أ', type: 'UNIVERSITY', status: 'active' },
    create: { code: 'SPEC-UNI-A', name: 'جامعة الاختبار أ', name_en: 'Spec University A', type: 'UNIVERSITY' },
  });
  const orgB = await prisma.organizations.upsert({
    where: { code: 'SPEC-UNI-B' },
    update: { name: 'جامعة الاختبار ب', type: 'UNIVERSITY', status: 'active' },
    create: { code: 'SPEC-UNI-B', name: 'جامعة الاختبار ب', name_en: 'Spec University B', type: 'UNIVERSITY' },
  });

  const uniA =
    (await prisma.universities.findFirst({ where: { code: 'SPEC-A' } })) ||
    (await prisma.universities.create({
      data: {
        name: 'جامعة التخصص أ',
        name_en: 'Specialization University A',
        code: 'SPEC-A',
        organization_id: orgA.id,
        status: 'active',
      },
    }));
  const uniB =
    (await prisma.universities.findFirst({ where: { code: 'SPEC-B' } })) ||
    (await prisma.universities.create({
      data: {
        name: 'جامعة التخصص ب',
        name_en: 'Specialization University B',
        code: 'SPEC-B',
        organization_id: orgB.id,
        status: 'active',
      },
    }));

  async function specialty(code, nameAr, nameEn) {
    return prisma.specialties.upsert({
      where: { code },
      update: { name_ar: nameAr, name_en: nameEn, status: 'active' },
      create: { code, name_ar: nameAr, name_en: nameEn, status: 'active' },
    });
  }

  const specs = {
    cyber: await specialty('SPEC-CYBER', 'الأمن السيبراني', 'Cybersecurity'),
    ai: await specialty('SPEC-AI', 'الذكاء الاصطناعي', 'Artificial Intelligence'),
    cs: await specialty('SPEC-CS', 'علم الحاسوب', 'Computer Science'),
    it: await specialty('SPEC-IT', 'تكنولوجيا المعلومات', 'Information Technology'),
    se: await specialty('SPEC-SE', 'هندسة البرمجيات', 'Software Engineering'),
    cis: await specialty('SPEC-CIS', 'نظم المعلومات الحاسوبية', 'Computer Information Systems'),
  };

  async function uniSpec(universityId, specialty, code, nameAr, nameEn) {
    return prisma.university_specialties.upsert({
      where: { university_id_code: { university_id: universityId, code } },
      update: { specialty_id: specialty.id, name_ar: nameAr, name_en: nameEn, status: 'active' },
      create: {
        university_id: universityId,
        specialty_id: specialty.id,
        code,
        name_ar: nameAr,
        name_en: nameEn,
        status: 'active',
      },
    });
  }

  const uniSpecs = {
    cyberA: await uniSpec(uniA.id, specs.cyber, 'CYBER', 'الأمن السيبراني', 'Cybersecurity'),
    aiA: await uniSpec(uniA.id, specs.ai, 'AI-DS', 'الذكاء الاصطناعي وعلم البيانات', 'Artificial Intelligence and Data Science'),
    csA: await uniSpec(uniA.id, specs.cs, 'CS', 'علم الحاسوب', 'Computer Science'),
    itA: await uniSpec(uniA.id, specs.it, 'IT', 'تكنولوجيا المعلومات', 'Information Technology'),
    seA: await uniSpec(uniA.id, specs.se, 'SE', 'هندسة البرمجيات', 'Software Engineering'),
    cisA: await uniSpec(uniA.id, specs.cis, 'CIS', 'نظم المعلومات الحاسوبية', 'Computer Information Systems'),
    aiB: await uniSpec(uniB.id, specs.ai, 'AI', 'AI and Data Science', 'AI and Data Science'),
  };

  const admin = await upsertUser({
    email: 'spec.admin@local.test',
    fullName: 'Spec Admin',
    role: roles.super_admin,
    universityId: uniA.id,
    orgId: orgA.id,
  });
  const instructor = await upsertUser({
    email: 'spec.instructor@local.test',
    fullName: 'Spec Instructor',
    role: roles.instructor,
    universityId: uniA.id,
    orgId: orgA.id,
  });
  const reviewer = await upsertUser({
    email: 'spec.reviewer@local.test',
    fullName: 'Spec Reviewer',
    role: roles.reviewer,
    universityId: uniA.id,
    orgId: orgA.id,
  });
  const existingReviewerAssignment = await prisma.reviewer_university_assignments.findFirst({
    where: { reviewer_user_id: reviewer.id, university_id: uniA.id },
  });
  if (!existingReviewerAssignment) {
    await prisma.reviewer_university_assignments.create({
      data: {
        reviewer_user_id: reviewer.id,
        university_id: uniA.id,
        assignment_source: 'MANUAL',
        is_active: true,
      },
    });
  }

  const otherAdmin = await upsertUser({
    email: 'spec.other.admin@local.test',
    fullName: 'Other University Admin',
    role: roles.admin,
    universityId: uniB.id,
    orgId: orgB.id,
  });

  const students = {
    cyber: await upsertUser({
      email: 'spec.cyber@local.test',
      fullName: 'Cyber Student',
      role: roles.student,
      universityId: uniA.id,
      specialtyId: specs.cyber.id,
      universitySpecialtyId: uniSpecs.cyberA.id,
      orgId: orgA.id,
    }),
    ai: await upsertUser({
      email: 'spec.ai@local.test',
      fullName: 'AI Student',
      role: roles.student,
      universityId: uniA.id,
      specialtyId: specs.ai.id,
      universitySpecialtyId: uniSpecs.aiA.id,
      orgId: orgA.id,
    }),
    cs: await upsertUser({
      email: 'spec.cs@local.test',
      fullName: 'CS Student',
      role: roles.student,
      universityId: uniA.id,
      specialtyId: specs.cs.id,
      universitySpecialtyId: uniSpecs.csA.id,
      orgId: orgA.id,
    }),
    it: await upsertUser({
      email: 'spec.it@local.test',
      fullName: 'IT Student',
      role: roles.student,
      universityId: uniA.id,
      specialtyId: specs.it.id,
      universitySpecialtyId: uniSpecs.itA.id,
      orgId: orgA.id,
    }),
    unmapped: await upsertUser({
      email: 'spec.unmapped@local.test',
      fullName: 'Unmapped Student',
      role: roles.student,
      universityId: uniA.id,
      orgId: orgA.id,
    }),
    other: await upsertUser({
      email: 'spec.other.student@local.test',
      fullName: 'Other University Student',
      role: roles.student,
      universityId: uniB.id,
      specialtyId: specs.ai.id,
      universitySpecialtyId: uniSpecs.aiB.id,
      orgId: orgB.id,
    }),
  };

  let opportunity = await prisma.field_training_opportunities.findFirst({
    where: { slug: 'spec-fullstack-local' },
  });
  if (!opportunity) {
    opportunity = await prisma.field_training_opportunities.create({
      data: {
        title: 'Integrated Full-Stack Specialized Training',
        slug: 'spec-fullstack-local',
        location: 'Local Lab',
        training_mode: 'hybrid',
        university_id: uniA.id,
        assigned_instructor_id: instructor.id,
        status: 'in_progress',
        requires_pre_assessment: false,
        requires_post_assessment: false,
        requires_final_task: true,
        published_at: new Date(),
        created_by_id: admin.id,
        completion_rules: {
          scoringPolicy: 'FIXED_COMPONENTS_V1',
          scoringPolicyVersion: 1,
          qualificationThreshold: 60,
          requireAllRequiredTasksSubmitted: false,
        },
      },
    });
  } else {
    opportunity = await prisma.field_training_opportunities.update({
      where: { id: opportunity.id },
      data: {
        assigned_instructor_id: instructor.id,
        status: 'in_progress',
        university_id: uniA.id,
        completion_rules: {
          scoringPolicy: 'FIXED_COMPONENTS_V1',
          scoringPolicyVersion: 1,
          qualificationThreshold: 60,
          requireAllRequiredTasksSubmitted: false,
        },
      },
    });
  }

  const aiGroup = await prisma.field_training_specialization_groups.upsert({
    where: { code: 'SPEC-AI-APPROVED' },
    update: { name_ar: 'الذكاء الاصطناعي المعتمد', name_en: 'Approved Artificial Intelligence', status: 'active' },
    create: {
      code: 'SPEC-AI-APPROVED',
      name_ar: 'الذكاء الاصطناعي المعتمد',
      name_en: 'Approved Artificial Intelligence',
      status: 'active',
    },
  });
  for (const universitySpecialtyId of [uniSpecs.aiA.id, uniSpecs.aiB.id]) {
    const existingMember = await prisma.field_training_specialization_group_members.findFirst({
      where: { university_specialty_id: universitySpecialtyId },
    });
    if (!existingMember) {
      await prisma.field_training_specialization_group_members.create({
        data: {
          group_id: aiGroup.id,
          university_specialty_id: universitySpecialtyId,
          approved_by_id: admin.id,
        },
      });
    }
  }

  for (const uniSpecRow of [uniSpecs.cyberA, uniSpecs.aiA, uniSpecs.csA, uniSpecs.itA, uniSpecs.seA, uniSpecs.cisA]) {
    const existing = await prisma.field_training_opportunity_eligibility.findFirst({
      where: { opportunity_id: opportunity.id, university_specialty_id: uniSpecRow.id },
    });
    if (!existing) {
      await prisma.field_training_opportunity_eligibility.create({
        data: {
          opportunity_id: opportunity.id,
          university_id: uniA.id,
          university_specialty_id: uniSpecRow.id,
          canonical_specialty_id: uniSpecRow.specialty_id,
          is_active: true,
        },
      });
    }
  }
  const otherEligibility = await prisma.field_training_opportunity_eligibility.findFirst({
    where: { opportunity_id: opportunity.id, university_specialty_id: uniSpecs.aiB.id },
  });
  if (!otherEligibility) {
    await prisma.field_training_opportunity_eligibility.create({
      data: {
        opportunity_id: opportunity.id,
        university_id: uniB.id,
        university_specialty_id: uniSpecs.aiB.id,
        canonical_specialty_id: specs.ai.id,
        is_active: true,
      },
    });
  }

  const applications = {};
  for (const [key, student] of Object.entries(students)) {
    applications[key] = await prisma.field_training_applications.upsert({
      where: { opportunity_id_student_id: { opportunity_id: opportunity.id, student_id: student.id } },
      update: { status: 'approved', training_status: 'in_training' },
      create: {
        opportunity_id: opportunity.id,
        student_id: student.id,
        status: 'approved',
        training_status: 'in_training',
      },
    });
  }

  const fixture = {
    password: PASSWORD,
    opportunityId: opportunity.id,
    universityAId: uniA.id,
    universityBId: uniB.id,
    users: {
      admin: admin.id,
      instructor: instructor.id,
      reviewer: reviewer.id,
      otherAdmin: otherAdmin.id,
      ...Object.fromEntries(Object.entries(students).map(([k, v]) => [k, v.id])),
    },
    emails: {
      admin: admin.email,
      instructor: instructor.email,
      reviewer: reviewer.email,
      otherAdmin: otherAdmin.email,
      ...Object.fromEntries(Object.entries(students).map(([k, v]) => [k, v.email])),
    },
    universitySpecialties: Object.fromEntries(Object.entries(uniSpecs).map(([k, v]) => [k, v.id])),
    aiGroupId: aiGroup.id,
    specialties: Object.fromEntries(Object.entries(specs).map(([k, v]) => [k, v.id])),
    applications: Object.fromEntries(Object.entries(applications).map(([k, v]) => [k, v.id])),
  };

  return fixture;
}

if (require.main === module) {
  seed()
    .then((fixture) => {
      fs.writeFileSync(path.join(__dirname, '..', 'tmp-spec-tasks-fixture.json'), JSON.stringify(fixture, null, 2));
      console.log(JSON.stringify({ ok: true, opportunityId: fixture.opportunityId }, null, 2));
    })
    .catch((err) => {
      console.error(err.message || err);
      process.exitCode = 1;
    })
    .finally(async () => {
      await prisma.$disconnect();
    });
}

module.exports = { seed, PASSWORD };
