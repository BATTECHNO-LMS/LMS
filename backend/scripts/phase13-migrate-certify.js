'use strict';

/**
 * Phase 13 isolated migration certification.
 * Never connects to Neon. Uses only local disposable databases.
 */
const fs = require('fs');
const path = require('path');
const { spawnSync } = require('child_process');
const { PrismaClient } = require('@prisma/client');
const {
  loadManifest,
  validateBaselineManifest,
  migrationsToResolveFromManifest,
} = require('./lib/baselineManifest');

const backendRoot = path.join(__dirname, '..');
const migrationsDir = path.join(backendRoot, 'prisma', 'migrations');
const baselinesDir = path.join(backendRoot, 'prisma', 'baselines');
const prismaCli = path.join(backendRoot, 'node_modules', 'prisma', 'build', 'index.js');
const TASK_V1_FIRST = '20261221180000_specialization_based_task_assignment';
const LOCAL_URL = (db) => `postgresql://postgres:postgres@127.0.0.1:5432/${db}`;

function assertLocal(url) {
  const parsed = new URL(url);
  if (!['127.0.0.1', 'localhost', '::1'].includes(parsed.hostname)) {
    throw new Error('Refusing non-local database host');
  }
  if (String(parsed.hostname).includes('neon')) throw new Error('Refusing Neon');
}

function runPrisma(args, env) {
  const result = spawnSync(process.execPath, [prismaCli, ...args], {
    encoding: 'utf8',
    cwd: backendRoot,
    env: { ...process.env, ...env },
    windowsHide: true,
  });
  if (result.status !== 0) {
    throw new Error((result.stderr || result.stdout || 'prisma failed').slice(0, 2000));
  }
  return result.stdout || '';
}

function listMigrationDirs() {
  return fs
    .readdirSync(migrationsDir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .map((entry) => entry.name)
    .sort();
}

async function databaseHasTables(dbName) {
  const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({ datasources: { db: { url: LOCAL_URL(dbName) } } });
  try {
    const tables = await prisma.$queryRawUnsafe(
      `SELECT tablename FROM pg_tables WHERE schemaname = 'public'`
    );
    return tables.length > 0;
  } finally {
    await prisma.$disconnect();
  }
}

async function applyBaselineOnly(dbName) {
  const url = LOCAL_URL(dbName);
  assertLocal(url);
  const env = { DATABASE_URL: url };
  const manifest = loadManifest(path.join(baselinesDir, 'empty_init_v1.manifest.json'));
  validateBaselineManifest({
    manifest,
    baselinesDir,
    migrationsDir,
    schemaPath: path.join(backendRoot, 'prisma', 'schema.prisma'),
    schemaMismatchPolicy: 'warn',
  });
  if (await databaseHasTables(dbName)) return;
  runPrisma(['db', 'execute', '--file', path.join(baselinesDir, manifest.sqlFile), '--schema', 'prisma/schema.prisma'], env);
  for (const name of migrationsToResolveFromManifest(manifest)) {
    runPrisma(['migrate', 'resolve', '--applied', name], env);
  }
}

async function applyMigrationsUntil(dbName, stopBefore) {
  const url = LOCAL_URL(dbName);
  const env = { DATABASE_URL: url };
  const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({ datasources: { db: { url } } });
  try {
    const applied = new Set(
      (
        await prisma.$queryRawUnsafe(
          `SELECT migration_name FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`
        )
      ).map((row) => row.migration_name)
    );
    for (const name of listMigrationDirs()) {
      if (applied.has(name)) continue;
      if (stopBefore && name >= stopBefore) break;
      const sqlPath = path.join(migrationsDir, name, 'migration.sql');
      runPrisma(['db', 'execute', '--file', sqlPath, '--schema', 'prisma/schema.prisma'], env);
      runPrisma(['migrate', 'resolve', '--applied', name], env);
    }
  } finally {
    await prisma.$disconnect();
  }
}

async function seedLegacyRecords(dbName) {
  const url = LOCAL_URL(dbName);
  const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({ datasources: { db: { url } } });
  try {
    const studentId = '11111111-1111-4111-8111-111111111111';
    const instructorId = '22222222-2222-4222-8222-222222222222';
    const opportunityId = '33333333-3333-4333-8333-333333333333';
    const applicationId = '44444444-4444-4444-8444-444444444444';
    const taskId = '55555555-5555-4555-8555-555555555555';
    const submissionId = '66666666-6666-4666-8666-666666666666';
    const letterId = '77777777-7777-4777-8777-777777777777';
    await prisma.$executeRawUnsafe(`
      INSERT INTO users (id, email, password_hash, full_name, status, created_at, updated_at)
      VALUES
        ('${studentId}', 'legacy.student@local.test', 'x', 'Legacy Student', 'active', NOW(), NOW()),
        ('${instructorId}', 'legacy.instructor@local.test', 'x', 'Legacy Instructor', 'active', NOW(), NOW())
      ON CONFLICT (id) DO NOTHING
    `);
    await prisma.$executeRawUnsafe(`
      INSERT INTO field_training_opportunities (
        id, title, slug, location, training_mode, status, created_at, updated_at
      ) VALUES (
        '${opportunityId}', 'Legacy Opportunity', 'legacy-opportunity-p13', 'Local', 'onsite', 'published', NOW(), NOW()
      )
      ON CONFLICT (id) DO NOTHING
    `);
    await prisma.$executeRawUnsafe(`
      INSERT INTO field_training_applications (
        id, opportunity_id, student_id, status, training_status, completed_training_hours, created_at, updated_at
      ) VALUES (
        '${applicationId}', '${opportunityId}', '${studentId}', 'approved', 'in_training', 12, NOW(), NOW()
      )
      ON CONFLICT (id) DO NOTHING
    `);
    await prisma.$executeRawUnsafe(`
      INSERT INTO field_training_tasks (
        id, opportunity_id, title, description, sort_order, due_date, grading_mode, is_final_task, is_required, created_at, updated_at
      ) VALUES (
        '${taskId}', '${opportunityId}', 'Legacy Required Task', 'Historical task', 1, DATE '2026-11-01', 'MANUAL', false, true, NOW(), NOW()
      )
      ON CONFLICT (id) DO NOTHING
    `);
    await prisma.$executeRawUnsafe(`
      INSERT INTO field_training_task_submissions (
        id, task_id, application_id, student_id, solution_notes, submitted_at, review_status, manual_score, max_score, instructor_feedback, created_at, updated_at
      ) VALUES (
        '${submissionId}', '${taskId}', '${applicationId}', '${studentId}', 'legacy submission', NOW(), 'graded', 86, 100, 'Historical grade', NOW(), NOW()
      )
      ON CONFLICT (id) DO NOTHING
    `);
    await prisma.$executeRawUnsafe(`
      INSERT INTO field_training_completion_letters (
        id, application_id, student_id, opportunity_id, letter_no, status, verification_code, issued_at, created_at, updated_at
      ) VALUES (
        '${letterId}', '${applicationId}', '${studentId}', '${opportunityId}', 'P13-LEGACY-LETTER', 'issued', 'P13LEGACYVERIFY', NOW(), NOW(), NOW()
      )
      ON CONFLICT (id) DO NOTHING
    `);
    return { studentId, opportunityId, applicationId, taskId, submissionId, letterId };
  } finally {
    await prisma.$disconnect();
  }
}

async function snapshotLegacy(dbName, ids) {
  const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({ datasources: { db: { url: LOCAL_URL(dbName) } } });
  try {
    const task = await prisma.$queryRawUnsafe(
      `SELECT id, title, is_required FROM field_training_tasks WHERE id = '${ids.taskId}'`
    );
    const submission = await prisma.$queryRawUnsafe(
      `SELECT id, manual_score, max_score, review_status, solution_notes FROM field_training_task_submissions WHERE id = '${ids.submissionId}'`
    );
    const letter = await prisma.$queryRawUnsafe(
      `SELECT id, letter_no, verification_code, status FROM field_training_completion_letters WHERE id = '${ids.letterId}'`
    );
    const hours = await prisma.$queryRawUnsafe(
      `SELECT completed_training_hours FROM field_training_applications WHERE id = '${ids.applicationId}'`
    );
    return { task: task[0], submission: submission[0], letter: letter[0], hours: hours[0] };
  } finally {
    await prisma.$disconnect();
  }
}

async function main() {
  const report = { fresh: null, preupgrade: null, upgraded: null };

  const fresh = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({ datasources: { db: { url: LOCAL_URL('lms_v1_p13_fresh') } } });
  try {
    const applied = await fresh.$queryRawUnsafe(
      `SELECT COUNT(*)::int AS c FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`
    );
    const career = await fresh.$queryRawUnsafe(
      `SELECT COUNT(*)::int AS c FROM information_schema.tables WHERE table_name = 'field_training_career_portfolios'`
    );
    report.fresh = { applied: applied[0].c, careerPortfolioTable: career[0].c === 1 };
  } finally {
    await fresh.$disconnect();
  }

  await applyBaselineOnly('lms_v1_p13_preupgrade');
  await applyMigrationsUntil('lms_v1_p13_preupgrade', TASK_V1_FIRST);
  const ids = await seedLegacyRecords('lms_v1_p13_preupgrade');
  const before = await snapshotLegacy('lms_v1_p13_preupgrade', ids);
  runPrisma(['migrate', 'deploy'], { DATABASE_URL: LOCAL_URL('lms_v1_p13_preupgrade') });
  const after = await snapshotLegacy('lms_v1_p13_preupgrade', ids);
  const assignmentMode = await new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({
    datasources: { db: { url: LOCAL_URL('lms_v1_p13_preupgrade') } },
  });
  let legacyMode = null;
  try {
    const rows = await assignmentMode.$queryRawUnsafe(
      `SELECT assignment_mode, is_required FROM field_training_tasks WHERE id = '${ids.taskId}'`
    );
    legacyMode = rows[0];
  } finally {
    await assignmentMode.$disconnect();
  }
  report.preupgrade = {
    before,
    after,
    preserved:
      before.task.id === after.task.id &&
      Number(before.submission.manual_score) === Number(after.submission.manual_score) &&
      before.letter.verification_code === after.letter.verification_code &&
      Number(before.hours.completed_training_hours) === Number(after.hours.completed_training_hours),
    legacyAssignmentMode: legacyMode,
  };

  if (!(await databaseHasTables('lms_v1_p13_upgraded'))) {
    await applyBaselineOnly('lms_v1_p13_upgraded');
    runPrisma(['migrate', 'deploy'], { DATABASE_URL: LOCAL_URL('lms_v1_p13_upgraded') });
  }
  const upgradedIds = await seedLegacyRecords('lms_v1_p13_upgraded');
  const upgraded = await snapshotLegacy('lms_v1_p13_upgraded', upgradedIds);
  const upgradedClient = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({ datasources: { db: { url: LOCAL_URL('lms_v1_p13_upgraded') } } });
  try {
    await upgradedClient.$executeRawUnsafe(`
      UPDATE field_training_tasks
      SET assignment_mode = 'SELECTED_SPECIALIZATIONS', task_type = 'DOCUMENT_ASSIGNMENT'
      WHERE id = '${upgradedIds.taskId}'
    `);
    const mixed = await upgradedClient.$queryRawUnsafe(
      `SELECT assignment_mode, task_type, is_required FROM field_training_tasks WHERE id = '${upgradedIds.taskId}'`
    );
    report.upgraded = { legacy: upgraded, mixed: mixed[0] };
  } finally {
    await upgradedClient.$disconnect();
  }

  const out = path.join(backendRoot, '..', 'docs', 'task-system-upgrade', 'phase-13');
  fs.mkdirSync(out, { recursive: true });
  fs.writeFileSync(path.join(out, 'migration-certification-raw.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

main().catch((err) => {
  console.error(String(err.message || err).replace(/postgresql:\/\/[^@]+@/g, 'postgresql://***@'));
  process.exit(1);
});
