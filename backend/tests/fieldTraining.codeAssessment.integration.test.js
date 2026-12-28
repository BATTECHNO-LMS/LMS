'use strict';

require('./helpers/requireIntegrationDb');

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

process.env.MFA_ENABLED = 'false';
process.env.EMAIL_PROVIDER = 'mock';
process.env.NODE_ENV = 'test';
process.env.FT_GITHUB_FIXTURE = 'true';

const { prisma } = require('../src/config/db');
const { seed, PASSWORD } = require('../scripts/seed-spec-tasks-local');
const ftService = require('../src/modules/fieldTraining/fieldTraining.service');
const app = require('../src/app');

let fixture;
const createdTaskIds = [];

async function login(email) {
  const res = await request(app).post('/api/v1/auth/login').send({
    email,
    password: PASSWORD,
    portalType: 'UNIVERSITY',
  });
  assert.equal(res.status, 200, res.body?.message || JSON.stringify(res.body));
  return res.body?.data?.token;
}

describe('field training github revision tracking and disabled execution', () => {
  before(async () => {
    fixture = await seed();
  });

  after(async () => {
    if (createdTaskIds.length) {
      await prisma.field_training_tasks.deleteMany({ where: { id: { in: createdTaskIds } } });
    }
    await prisma.$disconnect();
  });

  it('freezes the submitted commit, hides private tests, and keeps execution blocked', async () => {
    const adminUser = { userId: fixture.users.admin, roles: ['super_admin'], isGlobal: true };
    const task = await ftService.createOpportunityTask(
      fixture.opportunityId,
      {
        title: 'QA phase 07 programming task',
        task_type: 'PROGRAMMING_ASSIGNMENT',
        grading_mode: 'MANUAL',
        is_required: false,
        submission_config: {
          max_files: 10,
          allow_draft: true,
          fields: [
            { kind: 'github', required: true },
            { kind: 'written', required: false },
          ],
        },
      },
      adminUser
    );
    createdTaskIds.push(task.task.id);

    const adminToken = await login('spec.admin@local.test');
    const studentToken = await login('spec.cs@local.test');

    const saveConfig = await request(app)
      .put(`/api/v1/admin/field-training/tasks/${task.task.id}/code-assessment`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        language: 'python',
        runtime: 'python-3.12',
        required_files: ['README.md', 'src/main.py'],
        require_readme: true,
        public_tests: [{ name: 'public-add', input: '1 2', expected_output: '3' }],
        private_tests: [{ name: 'PHASE07_PRIVATE_TEST', input: '9 9', expected_output: 'PHASE07_SECRET_OUTPUT' }],
        execution_limits: { timeout_ms: 4000, memory_mb: 64 },
        rubric_mapping: [{ criterion: 'Correctness', tests: ['public-add'] }],
      });
    assert.equal(saveConfig.status, 200, saveConfig.body?.message || JSON.stringify(saveConfig.body));

    const missing = await request(app)
      .post(`/api/v1/student/field-training/tasks/${task.task.id}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        github_url: 'https://github.com/qa-org/missing-files',
        github_branch: 'main',
        github_commit: 'cccccccccccccccccccccccccccccccccccccccc',
        confirm_submit: true,
      });
    assert.equal(missing.status, 400);

    const credential = await request(app)
      .post(`/api/v1/student/field-training/tasks/${task.task.id}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        github_url: 'https://github.com/qa-org/accessible',
        github_commit: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        github_password: 'should-not-be-accepted',
        confirm_submit: true,
      });
    assert.equal(credential.status, 400);

    const submitted = await request(app)
      .post(`/api/v1/student/field-training/tasks/${task.task.id}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({
        github_url: 'https://github.com/qa-org/accessible',
        github_branch: 'main',
        github_commit: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
        project_description: 'Synthetic programming submission',
        setup_instructions: 'Use the approved runtime only.',
        supporting_documentation: 'Synthetic README is included.',
        confirm_submit: true,
      });
    assert.equal(submitted.status, 200, submitted.body?.message || JSON.stringify(submitted.body));
    const submissionId = submitted.body?.data?.submission?.id;
    assert.ok(submissionId);

    const frozen = await prisma.field_training_github_revisions.findFirst({
      where: { submission_id: submissionId },
      orderBy: { attempt_number: 'desc' },
    });
    assert.equal(frozen.frozen_commit, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
    assert.equal(frozen.verification_status, 'verified');

    const recheck = await request(app)
      .post(`/api/v1/admin/field-training/submissions/${submissionId}/code-assessment/verify`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(recheck.status, 200, recheck.body?.message || JSON.stringify(recheck.body));
    assert.equal(recheck.body?.data?.frozen_commit, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
    assert.equal(recheck.body?.data?.later_head, 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');
    assert.equal(recheck.body?.data?.drifted, true);

    const stillFrozen = await prisma.field_training_github_revisions.findFirst({
      where: { submission_id: submissionId },
      orderBy: { attempt_number: 'desc' },
    });
    assert.equal(stillFrozen.frozen_commit, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');

    const studentTasks = await request(app)
      .get(`/api/v1/student/field-training/${fixture.opportunityId}/tasks`)
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(studentTasks.status, 200, studentTasks.body?.message || JSON.stringify(studentTasks.body));
    const payload = JSON.stringify(studentTasks.body);
    assert.equal(payload.includes('PHASE07_PRIVATE_TEST'), false);
    assert.equal(payload.includes('PHASE07_SECRET_OUTPUT'), false);
    const listed = (studentTasks.body?.data?.tasks || []).find((row) => row.id === task.task.id);
    assert.equal(listed?.code_assessment?.revision?.frozen_commit, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
    assert.equal(listed?.code_assessment?.isolation?.execution_enabled, false);

    const execute = await request(app)
      .post(`/api/v1/admin/field-training/submissions/${submissionId}/code-assessment/execute`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(execute.status, 200, execute.body?.message || JSON.stringify(execute.body));
    assert.equal(execute.body?.data?.executed, false);
    assert.equal(execute.body?.data?.job?.status, 'blocked');

    const fakeResults = await request(app)
      .post(`/api/v1/admin/field-training/submissions/${submissionId}/automated-results`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ executed: true, score: 100, max_score: 100, passed: ['public-add'] });
    assert.equal(fakeResults.status, 409);

    const staffView = await request(app)
      .get(`/api/v1/admin/field-training/submissions/${submissionId}/code-assessment`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(staffView.status, 200);
    assert.equal(
      (staffView.body?.data?.config?.private_tests || []).some((row) => row.name === 'PHASE07_PRIVATE_TEST'),
      true
    );
    assert.equal(staffView.body?.data?.rubric_mapping?.mapped, false);
    assert.equal(staffView.body?.data?.observed_results?.executed, false);
  });
});
