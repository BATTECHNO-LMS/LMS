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
const rubricService = require('../src/modules/fieldTraining/fieldTraining.rubric.service');
const app = require('../src/app');

let fixture;
const createdTaskIds = [];
const createdRubricIds = [];

async function login(email) {
  const res = await request(app).post('/api/v1/auth/login').send({
    email,
    password: PASSWORD,
    portalType: 'UNIVERSITY',
  });
  assert.equal(res.status, 200, res.body?.message || JSON.stringify(res.body));
  return res.body?.data?.token;
}

describe('field training rubrics, reference confidentiality, and grading', () => {
  before(async () => {
    fixture = await seed();
  });

  after(async () => {
    if (createdTaskIds.length) {
      await prisma.field_training_tasks.deleteMany({ where: { id: { in: createdTaskIds } } });
    }
    if (createdRubricIds.length) {
      await prisma.rubrics.deleteMany({ where: { id: { in: createdRubricIds } } });
    }
    await prisma.$disconnect();
  });

  it('persists drafts, publishes normalized grades, and hides model answers from students', async () => {
    const adminUser = { userId: fixture.users.admin, roles: ['super_admin'], isGlobal: true };
    const task = await ftService.createOpportunityTask(
      fixture.opportunityId,
      { title: 'QA rubric grading task', grading_mode: 'MANUAL', is_required: true },
      adminUser
    );
    createdTaskIds.push(task.task.id);

    const invalid = await rubricService.saveReusableRubric(
      {
        title: 'QA invalid rubric',
        criteria: [{ criterion_name: 'Only', weight: 40, max_marks: 10 }],
        publish: true,
      },
      adminUser
    ).then(() => null).catch((error) => error);
    assert.equal(invalid.statusCode, 400);

    const saved = await rubricService.saveReusableRubric(
      {
        title: 'QA reusable rubric',
        publish: true,
        criteria: [
          {
            criterion_name: 'Accuracy',
            criterion_description: 'Correct result',
            weight: 60,
            max_marks: 10,
            student_visible: true,
            is_mandatory: true,
            grader_instructions: 'Do not reveal this instruction',
            acceptance_conditions: 'Matches the required output',
          },
          {
            criterion_name: 'Clarity',
            weight: 40,
            max_marks: 10,
            student_visible: true,
            acceptance_conditions: 'Readable structure',
          },
        ],
      },
      adminUser
    );
    createdRubricIds.push(saved.rubric.rubric_id);
    const firstVersionId = saved.version.id;

    await rubricService.attachRubricToTask(
      task.task.id,
      { rubric_id: saved.rubric.rubric_id, criteria_published: true },
      adminUser
    );
    await rubricService.saveReferenceMaterial(
      task.task.id,
      { kind: 'MODEL_ANSWER', title: 'QA private model answer', body_text: 'CONFIDENTIAL_MODEL_ANSWER_TOKEN' },
      adminUser
    );
    await rubricService.saveReferenceMaterial(
      task.task.id,
      { kind: 'TEST_CASE', title: 'QA private test', body_text: 'CONFIDENTIAL_TEST_CASE_TOKEN' },
      adminUser
    );

    const cyberToken = await login('spec.cyber@local.test');
    const submitted = await request(app)
      .post(`/api/v1/student/field-training/tasks/${task.task.id}/submit`)
      .set('Authorization', `Bearer ${cyberToken}`)
      .send({ solution_notes: 'rubric grading submission' });
    assert.equal(submitted.status, 200, submitted.body?.message || JSON.stringify(submitted.body));
    const submissionId = submitted.body.data.submission.id;

    const studentList = await request(app)
      .get(`/api/v1/student/field-training/${fixture.opportunityId}/tasks`)
      .set('Authorization', `Bearer ${cyberToken}`);
    assert.equal(studentList.status, 200);
    const studentPayload = JSON.stringify(studentList.body);
    assert.equal(studentPayload.includes('CONFIDENTIAL_MODEL_ANSWER_TOKEN'), false);
    assert.equal(studentPayload.includes('CONFIDENTIAL_TEST_CASE_TOKEN'), false);
    assert.equal(studentPayload.includes('Do not reveal this instruction'), false);
    const studentTask = (studentList.body.data.tasks || []).find((row) => row.id === task.task.id);
    assert.ok((studentTask.evaluation_criteria || []).some((row) => row.criterion_name === 'Accuracy'));

    const stolen = await request(app)
      .get(`/api/v1/admin/field-training/tasks/${task.task.id}/evaluation`)
      .set('Authorization', `Bearer ${cyberToken}`);
    assert.ok([401, 403].includes(stolen.status));

    const adminToken = await login('spec.admin@local.test');
    const accuracy = saved.rubric.criteria.find((row) => row.criterion_name === 'Accuracy');
    const clarity = saved.rubric.criteria.find((row) => row.criterion_name === 'Clarity');
    const draft = await request(app)
      .put(`/api/v1/admin/field-training/submissions/${submissionId}/grading-draft`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        scores: {
          [accuracy.id]: { score: 8, feedback: 'Mostly correct' },
          [clarity.id]: { score: 10, feedback: 'Clear' },
        },
      });
    assert.equal(draft.status, 200, draft.body?.message || JSON.stringify(draft.body));

    const persistedDraft = await prisma.field_training_submission_rubric_grades.findUnique({
      where: { submission_id: submissionId },
    });
    assert.equal(persistedDraft.status, 'draft');
    const beforePublish = await prisma.field_training_task_submissions.findUnique({ where: { id: submissionId } });
    assert.equal(beforePublish.manual_score, null);

    const published = await request(app)
      .post(`/api/v1/admin/field-training/submissions/${submissionId}/grading-publish`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        scores: {
          [accuracy.id]: { score: 8, feedback: 'Mostly correct' },
          [clarity.id]: { score: 10, feedback: 'Clear' },
        },
        instructor_feedback: 'Published from rubric workspace',
        review_status: 'graded',
      });
    assert.equal(published.status, 200, published.body?.message || JSON.stringify(published.body));

    const graded = await prisma.field_training_task_submissions.findUnique({ where: { id: submissionId } });
    assert.equal(Number(graded.manual_score), 88);
    assert.equal(graded.review_status, 'graded');
    const persistedGrade = await prisma.field_training_submission_rubric_grades.findUnique({
      where: { submission_id: submissionId },
    });
    assert.equal(persistedGrade.status, 'published');
    assert.equal(persistedGrade.rubric_version_id, firstVersionId);

    await rubricService.saveReusableRubric(
      {
        id: saved.rubric.rubric_id,
        title: 'QA reusable rubric v2',
        publish: true,
        criteria: [
          { criterion_name: 'Accuracy', weight: 50, max_marks: 10, student_visible: true },
          { criterion_name: 'Clarity', weight: 50, max_marks: 10, student_visible: true },
        ],
      },
      adminUser
    );
    const historical = await rubricService.getGradingWorkspace(submissionId, adminUser);
    assert.equal(historical.rubric_version.id, firstVersionId);
    assert.equal(historical.calculation.normalized_score, 88);
  });
});
