'use strict';

require('./helpers/requireIntegrationDb');

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

process.env.MFA_ENABLED = 'false';

const app = require('../src/app');
const { prisma } = require('../src/config/db');
const { hashPassword } = require('../src/utils/password');
const { ensureIntegrationFixtures, bearerForUser } = require('./helpers/fieldTrainingIntegration');

const PASSWORD = 'CourseMgmt!234';

describe('institution course management', () => {
  const suffix = Date.now().toString(36);
  let admin;
  let org;
  let otherOrg;
  const users = {};
  const tokens = {};
  let programId;
  let cohortA;
  let cohortB;
  let enrollmentId;
  let sessionId;

  const call = async (method, url, auth, body, statuses = [200, 201]) => {
    const req = request(app)[method](`/api/v1/training${url}`).set('Authorization', auth);
    const res = await (body ? req.send(body) : req);
    assert.ok(statuses.includes(res.status), `${method} ${url}: ${res.status} ${JSON.stringify(res.body)}`);
    return res.body.data;
  };

  async function member(key, roleCode, organization, passwordHash) {
    const role = await prisma.roles.findUnique({ where: { code: roleCode } });
    const now = new Date();
    const user = await prisma.users.create({
      data: {
        full_name: `Synthetic ${key}`,
        email: `${key}.${suffix}@course.test`,
        password_hash: passwordHash,
        status: 'active',
        email_verified_at: now,
        activated_at: now,
        preferred_organization_id: organization.id,
      },
    });
    await prisma.user_roles.create({ data: { user_id: user.id, role_id: role.id } });
    await prisma.user_organization_assignments.create({
      data: { user_id: user.id, organization_id: organization.id, role_code: roleCode, is_active: true },
    });
    users[key] = user;
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: user.email, password: PASSWORD, portalType: 'INSTITUTION' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    tokens[key] = `Bearer ${res.body.data.token}`;
  }

  before(async () => {
    const fx = await ensureIntegrationFixtures();
    admin = bearerForUser(fx.admin);
    org = await prisma.organizations.create({ data: { code: `CM_${suffix}`, name: `Course Org ${suffix}`, type: 'INSTITUTION', status: 'active' } });
    otherOrg = await prisma.organizations.create({ data: { code: `CX_${suffix}`, name: `Other Org ${suffix}`, type: 'INSTITUTION', status: 'active' } });
    const hash = await hashPassword(PASSWORD);
    await member('trainer', 'trainer', org, hash);
    await member('trainee1', 'trainee', org, hash);
    await member('trainee2', 'trainee', org, hash);
    await member('outsider', 'trainer', otherOrg, hash);
  });

  after(async () => {
    await prisma.$disconnect();
  });

  it('creates a course and manages cohorts', async () => {
    const course = await call('post', `/organizations/${org.id}/programs`, admin, {
      title: 'Synthetic course',
      description: 'Integration course',
      delivery_mode: 'hybrid',
      required_hours: 2,
      required_attendance_pct: 50,
      status: 'DRAFT',
    });
    programId = course.id;
    cohortA = (await call('post', `/programs/${programId}/cohorts`, admin, { name: 'A', capacity: 5, status: 'OPEN' })).id;
    cohortB = (await call('post', `/programs/${programId}/cohorts`, admin, { name: 'B', capacity: 5, status: 'OPEN' })).id;
    const edited = await call('patch', `/cohorts/${cohortB}`, admin, { name: 'B2', capacity: 3 });
    assert.equal(edited.name, 'B2');
    await call('patch', `/cohorts/${cohortB}`, admin, { status: 'ARCHIVED' });
    await call('patch', `/cohorts/${cohortB}`, admin, { status: 'OPEN' });
    await call('post', `/organizations/${org.id}/trainer-assignments`, admin, {
      trainer_user_id: users.trainer.id,
      training_program_id: programId,
      training_cohort_id: cohortA,
      is_lead_trainer: true,
    });
    await call('post', `/programs/${programId}/publish`, admin);
  });

  it('bulk enrolls, transfers and cancels trainees', async () => {
    const bulk = await call('post', `/cohorts/${cohortA}/enrollments/bulk`, admin, { user_ids: [users.trainee1.id, users.trainee2.id] });
    assert.equal(bulk.createdCount, 2, JSON.stringify(bulk));
    enrollmentId = bulk.results[0].enrollmentId;
    const again = await call('post', `/cohorts/${cohortB}/enrollments/bulk`, admin, { user_ids: [users.trainee1.id] });
    assert.equal(again.failedCount, 1);

    const roster = await call('get', `/programs/${programId}/roster`, admin);
    assert.equal(roster.total, 2);
    const second = bulk.results[1].enrollmentId;
    const moved = await call('post', `/enrollments/${second}/transfer`, admin, { target_cohort_id: cohortB, reason: 'schedule' });
    assert.equal(moved.cohortId, cohortB);
    await call('post', `/enrollments/${second}/cancel`, admin, { reason: 'withdrew' });
    assert.equal((await prisma.training_enrollments.findUnique({ where: { id: second } })).status, 'WITHDRAWN');

    const mine = await call('get', '/trainee/my-programs', tokens.trainee1);
    assert.ok(JSON.stringify(mine).includes(programId));
  });

  it('manages sessions and audited attendance corrections', async () => {
    const start = Date.now() + 3600000;
    const body = { title: 'Session', starts_at: new Date(start).toISOString(), ends_at: new Date(start + 3600000).toISOString(), hours: 1 };
    sessionId = (await call('post', `/cohorts/${cohortA}/sessions`, admin, body)).id;
    await call('post', `/cohorts/${cohortA}/sessions`, admin, body, [409]);
    await call('post', `/sessions/${sessionId}/attendance/status`, admin, { enrollment_id: enrollmentId, status: 'present' });
    await call('post', `/sessions/${sessionId}/attendance/status`, admin, { enrollment_id: enrollmentId, status: 'late' }, [400]);
    await call('post', `/sessions/${sessionId}/attendance/status`, admin, { enrollment_id: enrollmentId, status: 'late', reason: 'arrived late' });
    const sessions = await call('get', `/programs/${programId}/sessions`, admin);
    assert.equal(sessions[0].attendanceCount, 1);
    const profile = await call('get', `/programs/${programId}/trainees/${enrollmentId}`, admin);
    assert.equal(profile.attendance.length, 1);
    await call('patch', `/sessions/${sessionId}`, admin, { status: 'COMPLETED' });
  });

  it('serves overview, search and activity history', async () => {
    const overview = await call('get', `/programs/${programId}/management-overview`, admin);
    assert.equal(overview.metrics.enrolledTrainees, 1);
    const search = await call('get', `/programs/${programId}/search?q=Synthetic`, admin);
    assert.ok(search.groups.length);
    const activity = await call('get', `/programs/${programId}/activity?limit=50`, admin);
    const actions = new Set(activity.items.map((i) => i.actionType));
    for (const action of ['TRAINING_COHORT_CREATED', 'TRAINING_COHORT_ARCHIVED', 'TRAINING_COHORT_RESTORED', 'COURSE_ENROLLMENT_TRANSFERRED', 'TRAINING_SESSION_CREATED', 'TRAINING_ATTENDANCE_CORRECTED']) {
      assert.ok(actions.has(action), `${action} missing from ${[...actions].join(',')}`);
    }
  });

  it('denies trainees and other institutions access to management data', async () => {
    for (const url of [
      `/programs/${programId}/management-overview`,
      `/programs/${programId}/roster`,
      `/programs/${programId}/sessions`,
      `/programs/${programId}/search?q=Synthetic`,
      `/programs/${programId}/trainees/${enrollmentId}`,
      `/programs/${programId}/activity`,
    ]) {
      // eslint-disable-next-line no-await-in-loop
      await call('get', url, tokens.trainee1, null, [403]);
      // eslint-disable-next-line no-await-in-loop
      await call('get', url, tokens.outsider, null, [403, 404]);
    }
    await call('patch', `/cohorts/${cohortA}`, tokens.trainer, { name: 'x' }, [403]);
    await call('post', `/enrollments/${enrollmentId}/cancel`, tokens.trainee1, { reason: 'nope' }, [403]);
    const trainerCourses = await call('get', '/trainer/courses', tokens.trainer);
    assert.ok(JSON.stringify(trainerCourses).includes(programId));
    await call('get', `/cohorts/${cohortA}/enrollments`, tokens.trainee1, null, [403]);
    await call('get', `/enrollments/${enrollmentId}/progress`, tokens.trainee2, null, [403]);
    await call('get', `/enrollments/${enrollmentId}/progress`, tokens.trainee1);
  });

  it('restores enrollments and keeps deleted content in the audit trail', async () => {
    const withdrawn = await prisma.training_enrollments.findFirst({ where: { user_id: users.trainee2.id } });
    const restored = await call('post', `/enrollments/${withdrawn.id}/restore`, admin, { reason: 'returned' });
    assert.equal(restored.status, 'ACTIVE');
    const material = await call('post', `/programs/${programId}/materials`, admin, { title: 'Handout', url: 'https://example.com/h', material_type: 'LINK' });
    await call('delete', `/materials/${material.id}`, admin);
    const history = await call('get', `/programs/${programId}/activity?entityId=${material.id}`, admin);
    assert.ok(history.items.some((i) => i.actionType === 'MATERIAL_DELETED' && i.actionLabelEn));
    const progress = await prisma.training_progress.findUnique({ where: { enrollment_id: enrollmentId } });
    assert.equal(Number(progress.hours_completed), 1);
  });

  it('configures the final evaluation for a course', async () => {
    await call('put', `/programs/${programId}/evaluation`, tokens.trainer, { is_active: true }, [403]);
    const configured = await call('put', `/programs/${programId}/evaluation`, admin, { is_active: true, is_required: true });
    assert.equal(configured.isConfigured, true);
    assert.ok(configured.template.sections.length);
    const overview = await call('get', `/programs/${programId}/management-overview`, admin);
    assert.equal(overview.completionRequirements.requiresEvaluation, true);
    const mine = await call('get', `/enrollments/${enrollmentId}/evaluation`, tokens.trainee1);
    assert.equal(mine.status, 'IN_PROGRESS');
    const disabled = await call('put', `/programs/${programId}/evaluation`, admin, { is_active: false });
    assert.equal(disabled.isActive, false);
    const requirement = await prisma.training_requirements.findUnique({
      where: { program_id_code: { program_id: programId, code: 'EVALUATION' } },
    });
    assert.equal(requirement.is_required, false);
  });

  it('lists only the signed-in trainee issued certificates', async () => {
    await prisma.training_certificates.create({
      data: {
        enrollment_id: enrollmentId,
        organization_id: org.id,
        certificate_number: `TRN-${suffix}`,
        verification_code: `verify-${suffix}`,
        status: 'ISSUED',
        issued_at: new Date(),
        hours: 1,
      },
    });
    const mine = await call('get', '/trainee/certificates', tokens.trainee1);
    assert.equal(mine.length, 1);
    assert.equal(mine[0].programId, programId);
    assert.equal(mine[0].certificateNumber, `TRN-${suffix}`);
    assert.deepEqual(await call('get', '/trainee/certificates', tokens.trainee2), []);
    await call('get', '/trainee/certificates', tokens.trainer, null, [403]);
  });
});
