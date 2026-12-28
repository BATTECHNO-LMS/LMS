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
const created = { taskId: null, caseId: null };

async function login(email) {
  const res = await request(app).post('/api/v1/auth/login').send({
    email,
    password: PASSWORD,
    portalType: 'UNIVERSITY',
  });
  assert.equal(res.status, 200, res.body?.message || JSON.stringify(res.body));
  return res.body?.data?.token;
}

describe('field training academic integrity workflow', () => {
  before(async () => {
    fixture = await seed();
  });

  after(async () => {
    if (created.caseId) {
      await prisma.field_training_integrity_cases.deleteMany({ where: { id: created.caseId } });
    }
    if (created.taskId) {
      await prisma.field_training_integrity_policies.deleteMany({ where: { task_id: created.taskId } });
      await prisma.field_training_tasks.deleteMany({ where: { id: created.taskId } });
    }
    await prisma.$disconnect();
  });

  it('handles templates, declared AI use, clarification, permissions, and human review without changing grades', async () => {
    const instructorToken = await login('spec.instructor@local.test');
    const csToken = await login('spec.cs@local.test');
    const cyberToken = await login('spec.cyber@local.test');
    const otherToken = await login('spec.other.student@local.test');
    const reviewerToken = await login('spec.reviewer@local.test');
    const adminUser = { userId: fixture.users.instructor, roles: ['instructor'] };

    const createdTask = await ftService.createOpportunityTask(
      fixture.opportunityId,
      {
        title: 'QA phase 11 integrity writing task',
        grading_mode: 'MANUAL',
        is_required: false,
      },
      adminUser
    );
    created.taskId = createdTask.task.id;

    const policy = await request(app)
      .put(`/api/v1/instructor/field-training/integrity/tasks/${created.taskId}/policy`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({
        require_ai_declaration: true,
        ai_use_policy: 'ALLOWED_WITH_DECLARATION',
        starter_code: 'shared starter helper',
        approved_template: 'approved clinic template',
        assignment_instructions: 'describe the clinic workflow',
        reference_material: 'course notes on services',
      });
    assert.equal(policy.status, 200, policy.body?.message || JSON.stringify(policy.body));
    assert.equal(policy.body.data.automatic_penalty, false);

    const csSubmit = await request(app)
      .post(`/api/v1/student/field-training/tasks/${created.taskId}/submit`)
      .set('Authorization', `Bearer ${csToken}`)
      .send({
        solution_notes:
          'approved clinic template shared starter helper describe the clinic workflow I designed the intake service and verified the edge cases myself',
      });
    const cyberSubmit = await request(app)
      .post(`/api/v1/student/field-training/tasks/${created.taskId}/submit`)
      .set('Authorization', `Bearer ${cyberToken}`)
      .send({
        solution_notes:
          'approved clinic template shared starter helper describe the clinic workflow I designed the intake service and verified the edge cases myself',
      });
    assert.equal(csSubmit.status, 200, csSubmit.body?.message || JSON.stringify(csSubmit.body));
    assert.equal(cyberSubmit.status, 200, cyberSubmit.body?.message || JSON.stringify(cyberSubmit.body));
    const csSubmissionId = csSubmit.body.data.submission.id;

    const declaration = await request(app)
      .post(`/api/v1/student/field-training/integrity/submissions/${csSubmissionId}/declaration`)
      .set('Authorization', `Bearer ${csToken}`)
      .send({
        tools_used: 'local writing assistant',
        purpose: 'clarity edit',
        sections_assisted: 'introduction wording',
        verification_performed: 'checked every claim against the running service',
        own_contribution: 'designed and implemented the intake workflow',
      });
    assert.equal(declaration.status, 200);
    assert.equal(declaration.body.data.automatic_penalty, false);

    const evidence = await request(app)
      .post(`/api/v1/student/field-training/integrity/submissions/${csSubmissionId}/evidence`)
      .set('Authorization', `Bearer ${csToken}`)
      .send({
        development_history: 'drafted locally then revised after tests',
        source_references: 'course notes on services',
        implementation_explanation: 'intake service validates required fields',
        design_decisions: 'kept validation on the server',
        screenshot_names: 'intake-flow.png',
        repository_revision: 'abc1234',
      });
    assert.equal(evidence.status, 200);

    const otherDeclaration = await request(app)
      .post(`/api/v1/student/field-training/integrity/submissions/${csSubmissionId}/declaration`)
      .set('Authorization', `Bearer ${otherToken}`)
      .send({ tools_used: 'should not write' });
    assert.equal(otherDeclaration.status, 404);

    const analysis = await request(app)
      .post(`/api/v1/instructor/field-training/integrity/submissions/${csSubmissionId}/analyze`)
      .set('Authorization', `Bearer ${instructorToken}`);
    assert.equal(analysis.status, 200, analysis.body?.message || JSON.stringify(analysis.body));
    assert.equal(analysis.body.data.automatic_penalty, false);
    assert.ok((analysis.body.data.reports || []).every((row) => row.external_service_used === false && row.indicator_only === true));
    assert.ok((analysis.body.data.reports || []).some((row) => Number(row.adjusted_score) <= Number(row.raw_score)));

    const opened = await request(app)
      .post('/api/v1/instructor/field-training/integrity/cases')
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ submission_id: csSubmissionId, flag_reason: 'Similarity indicator requires human review' });
    assert.equal(opened.status, 200, opened.body?.message || JSON.stringify(opened.body));
    created.caseId = opened.body.data.case.id;

    const premature = await request(app)
      .post(`/api/v1/instructor/field-training/integrity/cases/${created.caseId}/transition`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ status: 'CONFIRMED_ISSUE', reason: 'too early', human_reviewed: true });
    assert.equal(premature.status, 409);

    await request(app)
      .post(`/api/v1/instructor/field-training/integrity/cases/${created.caseId}/transition`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ status: 'UNDER_REVIEW', reason: 'Started human review' });

    const generated = await request(app)
      .post(`/api/v1/instructor/field-training/integrity/cases/${created.caseId}/questions/generate`)
      .set('Authorization', `Bearer ${instructorToken}`);
    assert.equal(generated.status, 200);
    assert.equal(generated.body.data.review_required_before_use, true);

    const oralBlocked = await request(app)
      .post(`/api/v1/instructor/field-training/integrity/cases/${created.caseId}/oral`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ method: 'ORAL', result_notes: 'attempted before review' });
    assert.equal(oralBlocked.status, 409);

    for (const question of generated.body.data.questions) {
      const reviewed = await request(app)
        .post(`/api/v1/instructor/field-training/integrity/questions/${question.id}/review`)
        .set('Authorization', `Bearer ${instructorToken}`);
      assert.equal(reviewed.status, 200);
    }

    const oral = await request(app)
      .post(`/api/v1/instructor/field-training/integrity/cases/${created.caseId}/oral`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ method: 'LIVE_DEMO', result_notes: 'Student explained the intake validation clearly.' });
    assert.equal(oral.status, 200);

    const clarify = await request(app)
      .post(`/api/v1/instructor/field-training/integrity/cases/${created.caseId}/clarification`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ reason: 'Please explain the shared template sections.' });
    assert.equal(clarify.status, 200);

    const otherCase = await request(app)
      .get(`/api/v1/student/field-training/integrity/cases/${created.caseId}`)
      .set('Authorization', `Bearer ${otherToken}`);
    assert.equal(otherCase.status, 403);

    const studentCase = await request(app)
      .get(`/api/v1/student/field-training/integrity/cases/${created.caseId}`)
      .set('Authorization', `Bearer ${csToken}`);
    assert.equal(studentCase.status, 200);
    assert.equal(studentCase.body.data.case.clarification_requested, true);
    assert.equal(studentCase.body.data.declaration, undefined);

    const response = await request(app)
      .post(`/api/v1/student/field-training/integrity/cases/${created.caseId}/clarification`)
      .set('Authorization', `Bearer ${csToken}`)
      .send({ response: 'The template was provided. I wrote the intake validation and verified it locally.' });
    assert.equal(response.status, 200);

    const reviewerWrite = await request(app)
      .post(`/api/v1/instructor/field-training/integrity/cases/${created.caseId}/transition`)
      .set('Authorization', `Bearer ${reviewerToken}`)
      .send({ status: 'REVIEWED_NO_ISSUE', reason: 'reviewer cannot mutate instructor route' });
    assert.ok([401, 403].includes(reviewerWrite.status));

    const cleared = await request(app)
      .post(`/api/v1/instructor/field-training/integrity/cases/${created.caseId}/transition`)
      .set('Authorization', `Bearer ${instructorToken}`)
      .send({ status: 'REVIEWED_NO_ISSUE', reason: 'Shared template and declared assistance explained; no issue confirmed.' });
    assert.equal(cleared.status, 200, cleared.body?.message || JSON.stringify(cleared.body));
    assert.equal(cleared.body.data.official_scoring_unchanged, true);
    assert.equal(cleared.body.data.submission_score_unchanged, true);

    const academic = await request(app)
      .get('/api/v1/academic/field-training/integrity/cases')
      .query({ opportunity_id: fixture.opportunityId })
      .set('Authorization', `Bearer ${reviewerToken}`);
    assert.equal(academic.status, 200, academic.body?.message || JSON.stringify(academic.body));
    assert.ok((academic.body.data.cases || []).some((row) => row.id === created.caseId && row.student_name));
    assert.ok((academic.body.data.cases || []).every((row) => !row.email));

    const academicDetail = await request(app)
      .get(`/api/v1/academic/field-training/integrity/cases/${created.caseId}`)
      .set('Authorization', `Bearer ${reviewerToken}`);
    assert.equal(academicDetail.status, 200);
    assert.ok(academicDetail.body.data.declaration);
    assert.ok((academicDetail.body.data.case.field_training_integrity_case_events || []).length >= 3);

    const submission = await prisma.field_training_task_submissions.findUnique({ where: { id: csSubmissionId } });
    assert.equal(submission.manual_score, null);
    assert.notEqual(submission.review_status, 'rejected');
  });
});
