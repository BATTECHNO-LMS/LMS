'use strict';

require('./helpers/requireIntegrationDb');

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

process.env.MFA_ENABLED = 'false';
process.env.EMAIL_PROVIDER = 'mock';
process.env.NODE_ENV = 'test';

const { prisma } = require('../src/config/db');
const { seed, PASSWORD } = require('../scripts/seed-spec-tasks-local');
const ftService = require('../src/modules/fieldTraining/fieldTraining.service');
const app = require('../src/app');

let fixture;
const createdTaskIds = [];
const createdWarningIds = [];

async function login(email) {
  const res = await request(app).post('/api/v1/auth/login').send({
    email,
    password: PASSWORD,
    portalType: 'UNIVERSITY',
  });
  assert.equal(res.status, 200, res.body?.message || JSON.stringify(res.body));
  return res.body?.data?.token;
}

describe('field training task analytics and early warning', () => {
  before(async () => {
    fixture = await seed();
  });

  after(async () => {
    if (createdWarningIds.length) {
      await prisma.field_training_task_warnings.deleteMany({ where: { id: { in: createdWarningIds } } });
    }
    if (createdTaskIds.length) {
      await prisma.field_training_tasks.deleteMany({ where: { id: { in: createdTaskIds } } });
    }
    await prisma.$disconnect();
  });

  it('computes authorized metrics, excludes optional warnings, and records intervention history', async () => {
    const adminUser = { userId: fixture.users.admin, roles: ['super_admin'], isGlobal: true };
    const adminToken = await login('spec.admin@local.test');
    const instructorToken = await login('spec.instructor@local.test');
    const studentToken = await login('spec.cs@local.test');
    const otherAdminToken = await login('spec.other.admin@local.test');

    const mandatory = await ftService.createOpportunityTask(
      fixture.opportunityId,
      {
        title: 'QA phase 09 overdue mandatory',
        grading_mode: 'MANUAL',
        is_required: true,
        due_date: '2026-12-01',
      },
      adminUser
    );
    const mandatoryTwo = await ftService.createOpportunityTask(
      fixture.opportunityId,
      {
        title: 'QA phase 09 overdue mandatory two',
        grading_mode: 'MANUAL',
        is_required: true,
        due_date: '2026-12-02',
      },
      adminUser
    );
    const optional = await ftService.createOpportunityTask(
      fixture.opportunityId,
      {
        title: 'QA phase 09 overdue optional',
        grading_mode: 'MANUAL',
        is_required: false,
        due_date: '2026-12-01',
      },
      adminUser
    );
    createdTaskIds.push(mandatory.task.id, mandatoryTwo.task.id, optional.task.id);

    const analyticsRes = await request(app)
      .get('/api/v1/admin/field-training/task-analytics')
      .query({ opportunity_id: fixture.opportunityId, page_size: 100 })
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(analyticsRes.status, 200, analyticsRes.body?.message || JSON.stringify(analyticsRes.body));
    const metrics = analyticsRes.body.data.metrics;
    assert.ok(metrics.definitions.total_applicable_assignments);
    assert.ok(metrics.unique_students >= 1);
    assert.ok(metrics.mandatory_assignments >= 1);
    assert.ok(metrics.optional_assignments >= 1);
    assert.ok(analyticsRes.body.data.meta.query_count >= 1);
    assert.ok(analyticsRes.body.data.meta.duration_ms >= 0);
    const studentRows = await request(app)
      .get('/api/v1/admin/field-training/task-analytics')
      .query({ opportunity_id: fixture.opportunityId, student_id: fixture.users.cs, page_size: 100 })
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(studentRows.status, 200);
    const optionalRow = (studentRows.body.data.instances.rows || []).find((row) => row.task_id === optional.task.id);
    assert.equal(optionalRow.requirement, 'OPTIONAL');
    assert.equal(optionalRow.overdue, false);

    const studentDenied = await request(app)
      .get('/api/v1/admin/field-training/task-analytics')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.ok([401, 403].includes(studentDenied.status));

    const otherAdmin = await request(app)
      .get('/api/v1/admin/field-training/task-analytics')
      .query({ opportunity_id: fixture.opportunityId, student_id: fixture.users.cs, page_size: 100 })
      .set('Authorization', `Bearer ${otherAdminToken}`);
    assert.equal(otherAdmin.status, 200);
    assert.equal(otherAdmin.body.data.metrics.unique_students, 0);
    assert.equal((otherAdmin.body.data.instances.rows || []).some((row) => row.student_id === fixture.users.cs), false);

    const evaluated = await request(app)
      .post('/api/v1/instructor/field-training/task-analytics/warnings/evaluate')
      .query({ opportunity_id: fixture.opportunityId })
      .set('Authorization', `Bearer ${instructorToken}`);
    assert.equal(evaluated.status, 200, evaluated.body?.message || JSON.stringify(evaluated.body));

    const listed = await request(app)
      .get('/api/v1/instructor/field-training/task-analytics/warnings')
      .query({ opportunity_id: fixture.opportunityId, page_size: 100 })
      .set('Authorization', `Bearer ${instructorToken}`);
    assert.equal(listed.status, 200, listed.body?.message || JSON.stringify(listed.body));
    createdWarningIds.push(...(listed.body.data.warnings || []).map((row) => row.id));
    const warning = (listed.body.data.warnings || []).find(
      (row) => row.student_id === fixture.users.cs && row.indicator_code === 'MULTIPLE_OVERDUE_MANDATORY'
    );
    assert.ok(warning, 'expected an explainable overdue mandatory warning for the CS student');
    const supporting = warning.trigger_json.supporting_records || [];
    assert.ok(warning.trigger_json.conditions);
    assert.equal(warning.trigger_json.automatic_penalty, false);
    assert.equal(
      supporting.some((row) => row.task_id === optional.task.id),
      false
    );
    {
      const ack = await request(app)
        .post(`/api/v1/instructor/field-training/task-analytics/warnings/${warning.id}/acknowledge`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({ note: 'Acknowledged in QA' });
      assert.equal(ack.status, 200, ack.body?.message || JSON.stringify(ack.body));
      const note = await request(app)
        .post(`/api/v1/instructor/field-training/task-analytics/warnings/${warning.id}/notes`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({ note: 'Support note' });
      assert.equal(note.status, 200);
      const follow = await request(app)
        .post(`/api/v1/instructor/field-training/task-analytics/warnings/${warning.id}/follow-up`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({ note: 'Follow up this week' });
      assert.equal(follow.status, 200);
      const contact = await request(app)
        .post(`/api/v1/instructor/field-training/task-analytics/warnings/${warning.id}/contact`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({ note: 'Contacted through in-app notification' });
      assert.equal(contact.status, 200);
      const resolved = await request(app)
        .post(`/api/v1/instructor/field-training/task-analytics/warnings/${warning.id}/resolve`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({ note: 'Resolved after support' });
      assert.equal(resolved.status, 200);
      const reopened = await request(app)
        .post(`/api/v1/instructor/field-training/task-analytics/warnings/${warning.id}/reopen`)
        .set('Authorization', `Bearer ${instructorToken}`)
        .send({ note: 'Reopened for monitoring' });
      assert.equal(reopened.status, 200);
      const history = await prisma.field_training_task_warning_events.findMany({ where: { warning_id: warning.id } });
      assert.ok(history.length >= 5);
    }

    const reviewerToken = await login('spec.reviewer@local.test');
    const academic = await request(app)
      .get('/api/v1/academic/field-training/task-analytics')
      .query({ opportunity_id: fixture.opportunityId })
      .set('Authorization', `Bearer ${reviewerToken}`);
    assert.equal(academic.status, 200, academic.body?.message || JSON.stringify(academic.body));
    assert.ok(academic.body.data.metrics.unique_students >= 1);
    assert.ok(academic.body.data.metrics.unique_students <= analyticsRes.body.data.metrics.unique_students);
    const academicCs = await request(app)
      .get('/api/v1/academic/field-training/task-analytics')
      .query({ opportunity_id: fixture.opportunityId, student_id: fixture.users.cs })
      .set('Authorization', `Bearer ${reviewerToken}`);
    assert.equal(academicCs.status, 200);
    assert.equal(academicCs.body.data.metrics.unique_students, 1);
    const academicWrite = await request(app)
      .post('/api/v1/academic/field-training/task-analytics/warnings/evaluate')
      .query({ opportunity_id: fixture.opportunityId })
      .set('Authorization', `Bearer ${reviewerToken}`);
    assert.ok([403, 404, 405].includes(academicWrite.status));

    const firstNotify = await request(app)
      .post('/api/v1/instructor/field-training/task-analytics/warnings/notify')
      .query({ opportunity_id: fixture.opportunityId })
      .set('Authorization', `Bearer ${instructorToken}`);
    assert.equal(firstNotify.status, 200, firstNotify.body?.message || JSON.stringify(firstNotify.body));
    assert.ok(firstNotify.body.data.sent >= 1);
    const secondNotify = await request(app)
      .post('/api/v1/instructor/field-training/task-analytics/warnings/notify')
      .query({ opportunity_id: fixture.opportunityId })
      .set('Authorization', `Bearer ${instructorToken}`);
    assert.equal(secondNotify.status, 200);
    assert.equal(secondNotify.body.data.sent, 0);
    assert.ok(secondNotify.body.data.skipped >= 1);

    const instructorAnalytics = await request(app)
      .get('/api/v1/instructor/field-training/task-analytics')
      .query({ opportunity_id: fixture.opportunityId })
      .set('Authorization', `Bearer ${instructorToken}`);
    assert.equal(instructorAnalytics.status, 200);
    assert.equal(instructorAnalytics.body.data.metrics.unique_students, analyticsRes.body.data.metrics.unique_students);
  });
});
