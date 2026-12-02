/**
 * Phase 8B core real-DB integration checks (Prisma + auth helpers).
 * Never prints secrets/OTP/tokens.
 */
'use strict';

const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const { describe, it, before } = require('node:test');
const { loadPhase8bEnv } = require('./load-phase8b-env.cjs');

loadPhase8bEnv();

const backendRoot = path.join(__dirname, '..', '..', '..', 'backend');
const { PrismaClient } = require(path.join(backendRoot, 'node_modules', '@prisma/client'));
const { comparePassword, hashPassword } = require(path.join(backendRoot, 'src', 'utils', 'password'));
const {
  resolveUniversityIdFilter,
  isSystemWideAdmin,
  assertUniversityRecordAccess,
} = require(path.join(backendRoot, 'src', 'utils', 'universityScope'));

const seed = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'state', 'seed-manifest.json'), 'utf8'));
const prisma = new PrismaClient();

describe('Phase 8B real PostgreSQL integration', () => {
  before(async () => {
    assert.ok(seed.ids.uniA && seed.ids.uniB, 'seed universities required');
  });

  it('completed_training_hours column exists with DEFAULT 0 and sample row is 0', async () => {
    const cols = await prisma.$queryRawUnsafe(`
      SELECT column_name, data_type, column_default
      FROM information_schema.columns
      WHERE table_name = 'field_training_applications'
        AND column_name = 'completed_training_hours'
    `);
    assert.equal(cols.length, 1);
    assert.equal(cols[0].data_type, 'integer');
    assert.match(String(cols[0].column_default), /0/);
    const app = await prisma.field_training_applications.findUnique({
      where: { id: seed.ids.application },
    });
    assert.equal(app.completed_training_hours, 0);
  });

  it('persists completed_training_hours updates transactionally', async () => {
    await prisma.$transaction(async (tx) => {
      await tx.field_training_applications.update({
        where: { id: seed.ids.application },
        data: { completed_training_hours: 42, hours_updated_at: new Date() },
      });
    });
    const app = await prisma.field_training_applications.findUnique({
      where: { id: seed.ids.application },
    });
    assert.equal(app.completed_training_hours, 42);
    await prisma.field_training_applications.update({
      where: { id: seed.ids.application },
      data: { completed_training_hours: 0 },
    });
  });

  it('password hashes verify for synthetic student', async () => {
    const user = await prisma.users.findUnique({ where: { id: seed.ids.users.studentA } });
    assert.ok(user.password_hash);
    const ok = await comparePassword('Phase8b!SyntheticPass1', user.password_hash);
    assert.equal(ok, true);
    const bad = await comparePassword('wrong-password', user.password_hash);
    assert.equal(bad, false);
  });

  it('help_categories create works after P8B-SCHEMA-001 enum map', async () => {
    const row = await prisma.help_categories.create({
      data: {
        title_ar: 'فئة مساعدة اصطناعية',
        title_en: 'Synthetic Help Category',
        slug: `phase8b-help-${Date.now()}`,
        sort_order: 1,
        is_active: true,
        status: 'PUBLISHED',
        target_roles: ['student'],
        target_university_ids: [],
      },
    });
    assert.ok(row.id);
    assert.equal(row.status, 'PUBLISHED');
  });

  it('cross-tenant university filter denies other university', () => {
    const adminA = {
      roles: ['admin'],
      universityId: seed.ids.uniA,
      isGlobal: false,
    };
    assert.throws(
      () => resolveUniversityIdFilter(adminA, seed.ids.uniB),
      (err) => err && (err.statusCode === 403 || /403|forbidden|university/i.test(String(err.message)))
    );
  });

  it('null/missing university scope fails closed for non-global admin', () => {
    const bare = { roles: ['admin'], universityId: null, isGlobal: false };
    assert.equal(isSystemWideAdmin(bare), false);
    assert.throws(() => assertUniversityRecordAccess(bare, seed.ids.uniA));
  });

  it('global super admin is system-wide', () => {
    const g = { roles: ['super_admin'], isGlobal: true, universityId: null };
    assert.equal(isSystemWideAdmin(g), true);
  });

  it('student A cannot be loaded as belonging to university B via primary_university_id', async () => {
    const cross = await prisma.users.findFirst({
      where: { id: seed.ids.users.studentA, primary_university_id: seed.ids.uniB },
    });
    assert.equal(cross, null);
    const own = await prisma.users.findFirst({
      where: { id: seed.ids.users.studentA, primary_university_id: seed.ids.uniA },
    });
    assert.ok(own);
  });

  it('rolls back transaction on controlled failure (no partial hours write)', async () => {
    const before = await prisma.field_training_applications.findUnique({
      where: { id: seed.ids.application },
    });
    let threw = false;
    try {
      await prisma.$transaction(async (tx) => {
        await tx.field_training_applications.update({
          where: { id: seed.ids.application },
          data: { completed_training_hours: 99 },
        });
        throw new Error('controlled_failure');
      });
    } catch (err) {
      threw = /controlled_failure/.test(String(err.message));
    }
    assert.equal(threw, true);
    const after = await prisma.field_training_applications.findUnique({
      where: { id: seed.ids.application },
    });
    assert.equal(after.completed_training_hours, before.completed_training_hours);
  });

  it('unique email constraint enforced', async () => {
    const hash = await hashPassword('x');
    await assert.rejects(
      () =>
        prisma.users.create({
          data: {
            email: 'student.a@synth-uni-a.test',
            full_name: 'dup',
            password_hash: hash,
            status: 'active',
          },
        }),
      /Unique constraint|P2002/i
    );
  });
});

describe('cleanup', () => {
  it('disconnects', async () => {
    await prisma.$disconnect();
  });
});
