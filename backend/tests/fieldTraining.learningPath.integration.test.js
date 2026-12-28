'use strict';

require('./helpers/requireIntegrationDb');

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

process.env.MFA_ENABLED = 'false';
process.env.EMAIL_PROVIDER = 'mock';

const { prisma } = require('../src/config/db');
const { seed, PASSWORD } = require('../scripts/seed-spec-tasks-local');
const ftService = require('../src/modules/fieldTraining/fieldTraining.service');
const learningPath = require('../src/modules/fieldTraining/fieldTraining.learningPath.service');
const app = require('../src/app');

let fixture;
const createdTaskIds = [];
let createdPath = false;

async function login(email) {
  const res = await request(app).post('/api/v1/auth/login').send({
    email,
    password: PASSWORD,
    portalType: 'UNIVERSITY',
  });
  assert.equal(res.status, 200, res.body?.message || JSON.stringify(res.body));
  return res.body?.data?.token;
}

describe('learning path progression and prerequisite enforcement', () => {
  before(async () => {
    fixture = await seed();
  });

  after(async () => {
    if (createdPath) {
      await prisma.field_training_learning_paths.deleteMany({
        where: { opportunity_id: fixture.opportunityId },
      });
    }
    if (createdTaskIds.length) {
      await prisma.field_training_tasks.deleteMany({ where: { id: { in: createdTaskIds } } });
    }
    await prisma.$disconnect();
  });

  it('locks later tasks server-side, preserves legacy availability, and records overrides', async () => {
    const admin = { userId: fixture.users.admin, roles: ['super_admin'], isGlobal: true };
    const first = await ftService.createOpportunityTask(
      fixture.opportunityId,
      { title: 'QA path stage one', grading_mode: 'MANUAL', is_required: true },
      admin
    );
    const second = await ftService.createOpportunityTask(
      fixture.opportunityId,
      { title: 'QA path stage two', grading_mode: 'MANUAL', is_required: true },
      admin
    );
    const optional = await ftService.createOpportunityTask(
      fixture.opportunityId,
      { title: 'QA path optional', grading_mode: 'MANUAL', is_required: false },
      admin
    );
    createdTaskIds.push(first.task.id, second.task.id, optional.task.id);

    const cyberToken = await login('spec.cyber@local.test');
    const before = await request(app)
      .get(`/api/v1/student/field-training/${fixture.opportunityId}/tasks`)
      .set('Authorization', `Bearer ${cyberToken}`);
    assert.equal(before.status, 200, before.body?.message || JSON.stringify(before.body));
    const beforeSecond = (before.body.data.tasks || []).find((task) => task.id === second.task.id);
    assert.equal(Boolean(beforeSecond?.learning_path_locked), false);

    const stageOne = '11111111-1111-4111-8111-111111111111';
    const stageTwo = '22222222-2222-4222-8222-222222222222';
    await learningPath.saveLearningPath(
      fixture.opportunityId,
      {
        progression_mode: 'SEQUENTIAL',
        sequential_condition: 'SUBMISSION',
        stages: [
          {
            id: stageOne,
            title_ar: 'مرحلة أولى للاختبار',
            title_en: 'QA stage one',
            sort_order: 0,
            is_milestone: true,
            tasks: [{ task_id: first.task.id, sort_order: 0 }],
          },
          {
            id: stageTwo,
            title_ar: 'مرحلة ثانية للاختبار',
            title_en: 'QA stage two',
            sort_order: 1,
            tasks: [
              { task_id: second.task.id, sort_order: 0 },
              { task_id: optional.task.id, sort_order: 1 },
            ],
          },
        ],
        prerequisites: [],
        reason: 'QA draft path',
      },
      admin
    );
    createdPath = true;

    const draftList = await request(app)
      .get(`/api/v1/student/field-training/${fixture.opportunityId}/tasks`)
      .set('Authorization', `Bearer ${cyberToken}`);
    const draftSecond = (draftList.body.data.tasks || []).find((task) => task.id === second.task.id);
    assert.equal(Boolean(draftSecond?.learning_path_locked), false);

    await learningPath.publishLearningPath(fixture.opportunityId, { reason: 'QA publish sequential path' }, admin);

    const lockedSubmit = await request(app)
      .post(`/api/v1/student/field-training/tasks/${second.task.id}/submit`)
      .set('Authorization', `Bearer ${cyberToken}`)
      .send({ solution_notes: 'should stay locked' });
    assert.equal(lockedSubmit.status, 403);
    assert.equal(lockedSubmit.body?.code || lockedSubmit.body?.error?.code, 'TASK_PREREQUISITE_LOCKED');

    const lockedDraft = await request(app)
      .put(`/api/v1/student/field-training/tasks/${second.task.id}/draft`)
      .set('Authorization', `Bearer ${cyberToken}`)
      .send({ solution_notes: 'locked draft' });
    assert.equal(lockedDraft.status, 403);

    const firstSubmit = await request(app)
      .post(`/api/v1/student/field-training/tasks/${first.task.id}/submit`)
      .set('Authorization', `Bearer ${cyberToken}`)
      .send({ solution_notes: 'stage one complete' });
    assert.equal(firstSubmit.status, 200, firstSubmit.body?.message || JSON.stringify(firstSubmit.body));

    const unlocked = await request(app)
      .post(`/api/v1/student/field-training/tasks/${second.task.id}/submit`)
      .set('Authorization', `Bearer ${cyberToken}`)
      .send({ solution_notes: 'stage two after prerequisite' });
    assert.equal(unlocked.status, 200, unlocked.body?.message || JSON.stringify(unlocked.body));

    const persisted = await prisma.field_training_task_submissions.findFirst({
      where: { task_id: second.task.id, student_id: fixture.users.cyber },
    });
    assert.equal(persisted.is_draft, false);
    assert.equal(persisted.solution_notes, 'stage two after prerequisite');

    const listed = await request(app)
      .get(`/api/v1/student/field-training/${fixture.opportunityId}/tasks`)
      .set('Authorization', `Bearer ${cyberToken}`);
    assert.equal(listed.body.data.learning_path.recommended_next_task?.optional !== true || listed.body.data.learning_path.mandatory_progress.total >= 1, true);

    await learningPath.createOverride(
      fixture.opportunityId,
      {
        student_id: fixture.users.cyber,
        task_id: optional.task.id,
        reason: 'QA authorized unlock',
      },
      admin
    );
    const history = await prisma.field_training_learning_path_history.findMany({
      where: { opportunity_id: fixture.opportunityId, action: 'OVERRIDE' },
    });
    assert.ok(history.length >= 1);

    const report = await learningPath.progressionReport(fixture.opportunityId);
    assert.ok(Array.isArray(report.assumptions) && report.assumptions.length > 0);
    assert.ok(report.students.some((row) => row.student_id === fixture.users.cyber));

    const circular = await request(app)
      .put(`/api/v1/admin/field-training/${fixture.opportunityId}/learning-path`)
      .set('Authorization', `Bearer ${await login('spec.admin@local.test')}`)
      .send({
        progression_mode: 'PREREQUISITE',
        confirm_published_change: true,
        reason: 'QA circular rejection',
        stages: [
          { id: stageOne, title_ar: 'مرحلة أولى للاختبار', title_en: 'QA stage one', sort_order: 0, tasks: [{ task_id: first.task.id }] },
          { id: stageTwo, title_ar: 'مرحلة ثانية للاختبار', title_en: 'QA stage two', sort_order: 1, tasks: [{ task_id: second.task.id }] },
        ],
        prerequisites: [
          { task_id: first.task.id, prerequisite_task_id: second.task.id, condition: 'SUBMISSION' },
          { task_id: second.task.id, prerequisite_task_id: first.task.id, condition: 'SUBMISSION' },
        ],
      });
    assert.equal(circular.status, 400);
  });
});
