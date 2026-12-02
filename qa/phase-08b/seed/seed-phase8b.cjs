/**
 * Phase 8B synthetic seed — refuse unless fail-closed Phase 8B guard passes.
 * Never prints passwords/OTP. Synthetic names/emails only.
 */
'use strict';

const fs = require('fs');
const path = require('path');
const { loadPhase8bEnv } = require('../scripts/load-phase8b-env.cjs');
const { APPROVED_DB, redactUrl } = require('../scripts/phase8bGuard.cjs');

async function main() {
  const safety = loadPhase8bEnv();
  if (!String(process.env.DATABASE_URL || '').includes(APPROVED_DB)) {
    throw new Error('Seed refused: DATABASE_URL does not target Phase 8B database');
  }

  const backendRoot = path.join(__dirname, '..', '..', '..', 'backend');
  const { PrismaClient } = require(path.join(backendRoot, 'node_modules', '@prisma/client'));
  const { hashPassword } = require(path.join(backendRoot, 'src', 'utils', 'password'));
  const prisma = new PrismaClient();
  const notes = [];

  const passwordHash = await hashPassword('Phase8b!SyntheticPass1');
  const ids = {};

  // role_scope enum is only global|university (org roles still use university scope).
  const roles = [
    ['super_admin', 'Super Admin', 'global'],
    ['admin', 'Admin', 'university'],
    ['student', 'Student', 'university'],
    ['instructor', 'Instructor', 'university'],
    ['reviewer', 'Reviewer', 'university'],
    ['trainer', 'Trainer', 'university'],
    ['trainee', 'Trainee', 'university'],
  ];
  for (const [code, name, scope] of roles) {
    await prisma.roles.upsert({
      where: { code },
      update: { name, scope },
      create: { code, name, scope, description: name },
    });
  }
  const roleMap = Object.fromEntries((await prisma.roles.findMany()).map((r) => [r.code, r.id]));

  const uniA = await prisma.universities.create({
    data: {
      name: 'جامعة اصطناعية أ',
      name_en: 'Synthetic University Alpha',
      code: 'SYNTH_UNI_A',
      status: 'active',
    },
  });
  const uniB = await prisma.universities.create({
    data: {
      name: 'جامعة اصطناعية ب',
      name_en: 'Synthetic University Beta',
      code: 'SYNTH_UNI_B',
      status: 'active',
    },
  });
  ids.uniA = uniA.id;
  ids.uniB = uniB.id;

  await prisma.university_email_domains.createMany({
    data: [
      { university_id: uniA.id, domain: 'synth-uni-a.test', is_active: true },
      { university_id: uniB.id, domain: 'synth-uni-b.test', is_active: true },
    ],
  });

  const specialty = await prisma.specialties.create({
    data: {
      name_ar: 'تخصص اصطناعي أ',
      name_en: 'Synthetic Major A',
      code: 'SYNTH_MAJ_A',
      status: 'active',
    },
  });
  const uniSpec = await prisma.university_specialties.create({
    data: {
      university_id: uniA.id,
      specialty_id: specialty.id,
      name_ar: 'برنامج اصطناعي أ',
      name_en: 'Synthetic Program A',
      code: 'SYNTH_PROG_A',
      status: 'active',
    },
  });
  ids.specialty = specialty.id;
  ids.uniSpecialty = uniSpec.id;

  const orgA = await prisma.organizations.create({
    data: {
      name: 'مؤسسة اصطناعية أ',
      name_en: 'Synthetic Institution Alpha',
      code: 'SYNTH_ORG_A',
      status: 'active',
      type: 'INSTITUTION',
    },
  });
  const orgB = await prisma.organizations.create({
    data: {
      name: 'مؤسسة اصطناعية ب',
      name_en: 'Synthetic Institution Beta',
      code: 'SYNTH_ORG_B',
      status: 'active',
      type: 'INSTITUTION',
    },
  });
  ids.orgA = orgA.id;
  ids.orgB = orgB.id;

  async function createUser({ email, fullName, roleCodes, universityId, organizationId, verified, status, universitySpecialtyId }) {
    const data = {
      email,
      full_name: fullName,
      password_hash: passwordHash,
      status: status || 'active',
      email_verified_at: verified === false ? null : new Date(),
      primary_university_id: universityId || null,
      preferred_organization_id: organizationId || null,
    };
    if (universitySpecialtyId) data.university_specialty_id = universitySpecialtyId;
    let user;
    try {
      user = await prisma.users.create({ data });
    } catch (err) {
      delete data.preferred_organization_id;
      user = await prisma.users.create({ data });
      notes.push(`user_create_retry:${email}:${String(err.message).slice(0, 80)}`);
    }
    for (const code of roleCodes) {
      await prisma.user_roles.create({ data: { user_id: user.id, role_id: roleMap[code] } });
    }
    if (organizationId) {
      try {
        await prisma.user_organization_assignments.create({
          data: {
            user_id: user.id,
            organization_id: organizationId,
            role_code: roleCodes[0],
            is_active: true,
          },
        });
      } catch (err) {
        notes.push(`org_assign:${email}:${String(err.message).slice(0, 100)}`);
      }
    }
    return user;
  }

  const globalAdmin = await createUser({
    email: 'global.admin@phase8b.test',
    fullName: 'Synthetic Global Admin',
    roleCodes: ['super_admin'],
  });
  const adminA = await createUser({
    email: 'admin.a@synth-uni-a.test',
    fullName: 'مدير جامعة أ',
    roleCodes: ['admin'],
    universityId: uniA.id,
  });
  const adminB = await createUser({
    email: 'admin.b@synth-uni-b.test',
    fullName: 'مدير جامعة ب',
    roleCodes: ['admin'],
    universityId: uniB.id,
  });
  const studentA = await createUser({
    email: 'student.a@synth-uni-a.test',
    fullName: 'طالب اصطناعي أ',
    roleCodes: ['student'],
    universityId: uniA.id,
    universitySpecialtyId: uniSpec.id,
  });
  const studentB = await createUser({
    email: 'student.b@synth-uni-b.test',
    fullName: 'طالب اصطناعي ب',
    roleCodes: ['student'],
    universityId: uniB.id,
  });
  const unverified = await createUser({
    email: 'unverified.a@synth-uni-a.test',
    fullName: 'Unverified Synthetic',
    roleCodes: ['student'],
    universityId: uniA.id,
    verified: false,
    status: 'inactive',
  });
  const restricted = await createUser({
    email: 'restricted.a@synth-uni-a.test',
    fullName: 'Restricted Synthetic',
    roleCodes: ['student'],
    universityId: uniA.id,
    status: 'suspended',
  });
  const instructorA = await createUser({
    email: 'instructor.a@synth-uni-a.test',
    fullName: 'مدرب ميداني أ',
    roleCodes: ['instructor'],
    universityId: uniA.id,
  });
  const reviewerA = await createUser({
    email: 'reviewer.a@synth-uni-a.test',
    fullName: 'مراجع أكاديمي أ',
    roleCodes: ['reviewer'],
    universityId: uniA.id,
  });
  const traineeA = await createUser({
    email: 'trainee.a@synth-org-a.test',
    fullName: 'متدرب اصطناعي أ',
    roleCodes: ['trainee'],
    organizationId: orgA.id,
  });
  const trainerA = await createUser({
    email: 'trainer.a@synth-org-a.test',
    fullName: 'مدرب برامج أ',
    roleCodes: ['trainer'],
    organizationId: orgA.id,
  });
  // Institution admin: use university-scoped admin assigned to the institution org.
  const orgAdminA = await createUser({
    email: 'orgadmin.a@synth-org-a.test',
    fullName: 'مدير مؤسسة أ',
    roleCodes: ['admin'],
    organizationId: orgA.id,
  });

  ids.users = {
    globalAdmin: globalAdmin.id,
    adminA: adminA.id,
    adminB: adminB.id,
    studentA: studentA.id,
    studentB: studentB.id,
    unverified: unverified.id,
    restricted: restricted.id,
    instructorA: instructorA.id,
    reviewerA: reviewerA.id,
    orgAdminA: orgAdminA.id,
    traineeA: traineeA.id,
    trainerA: trainerA.id,
  };

  const opportunity = await prisma.field_training_opportunities.create({
    data: {
      title: 'فرصة تدريب ميداني اصطناعية',
      slug: `synth-ft-${Date.now()}`,
      university_id: uniA.id,
      specialty_id: specialty.id,
      location: 'عمّان - بيئة اختبار',
      training_mode: 'onsite',
      short_description: 'Synthetic FT for Phase 8B',
      description: 'Synthetic Field Training opportunity — disposable dataset only',
      status: 'published',
      required_training_hours: 140,
      minimum_attendance_percentage: 80,
      created_by_id: adminA.id,
      assigned_instructor_id: instructorA.id,
      published_at: new Date(),
      seats_limit: 50,
    },
  });
  ids.opportunity = opportunity.id;

  const application = await prisma.field_training_applications.create({
    data: {
      opportunity_id: opportunity.id,
      student_id: studentA.id,
      status: 'approved',
      training_status: 'in_training',
      completed_training_hours: 0,
    },
  });
  ids.application = application.id;

  try {
    await prisma.help_categories.create({
      data: {
        title_ar: 'فئة مساعدة اصطناعية',
        title_en: 'Synthetic Help Category',
        slug: 'phase8b-synth-help',
        sort_order: 1,
        is_active: true,
        status: 'PUBLISHED',
        target_roles: ['student'],
        target_university_ids: [],
      },
    });
  } catch (err) {
    notes.push(`help_categories:${String(err.message).slice(0, 200)}`);
  }

  const outPath = path.join(__dirname, '..', 'state', 'seed-manifest.json');
  const manifest = {
    seededAt: new Date().toISOString(),
    redactedDb: redactUrl(process.env.DATABASE_URL),
    safety,
    ids,
    notes,
    note: 'Passwords not recorded. Synthetic only.',
  };
  fs.writeFileSync(outPath, JSON.stringify(manifest, null, 2));
  console.log(
    JSON.stringify({
      status: 'SEEDED',
      redactedDb: manifest.redactedDb,
      userCount: Object.keys(ids.users).length,
      opportunity: ids.opportunity,
      application: ids.application,
      notes: notes.length,
    })
  );
  await prisma.$disconnect();
}

main().catch(async (err) => {
  console.error('SEED_FAILED', String(err && err.stack ? err.stack : err).slice(0, 2000));
  process.exit(1);
});
