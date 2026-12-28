'use strict';

require('./helpers/requireIntegrationDb');

const { describe, it, before, after, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

process.env.MFA_ENABLED = 'false';
process.env.NODE_ENV = 'test';

const { prisma } = require('../src/config/db');
const { seed, PASSWORD } = require('../scripts/seed-spec-tasks-local');
const ftService = require('../src/modules/fieldTraining/fieldTraining.service');
const evaluation = require('../src/modules/fieldTraining/fieldTraining.aiEvaluation.service');
const provider = require('../src/modules/fieldTraining/fieldTraining.aiEvaluation.provider');
const aiService = require('../src/modules/ai/ai.service');
const app = require('../src/app');

const API = '/api/v1/admin/field-training';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

describe('evaluation worker and provider enforcement', () => {
  let fixture;
  let adminUser;
  let adminToken;
  let studentToken;
  const taskIds = [];
  const original = {
    evaluate: provider.evaluateWithProvider,
    configured: aiService.isAiConfigured,
    generate: aiService.generateText,
  };

  async function login(email) {
    const res = await request(app).post('/api/v1/auth/login').send({ email, password: PASSWORD, portalType: 'UNIVERSITY' });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return `Bearer ${res.body.data.token}`;
  }

  async function submissionFor(mode, notes = 'Synthetic submission evidence') {
    const { task } = await ftService.createOpportunityTask(
      fixture.opportunityId,
      { title: `Worker ${mode}`, description: 'Write a short report', grading_mode: mode, is_required: false },
      adminUser
    );
    taskIds.push(task.id);
    const res = await request(app)
      .post(`/api/v1/student/field-training/tasks/${task.id}/submit`)
      .set('Authorization', studentToken)
      .send({ solution_notes: notes });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    return { taskId: task.id, submissionId: res.body.data.submission.id };
  }

  const jobFor = (submissionId) => prisma.field_training_evaluation_jobs.findFirst({ where: { submission_id: submissionId } });

  before(async () => {
    fixture = await seed();
    adminUser = { userId: fixture.users.admin, roles: ['super_admin'], isGlobal: true };
    adminToken = await login('spec.admin@local.test');
    studentToken = await login('spec.cyber@local.test');
    await prisma.field_training_evaluation_jobs.updateMany({ where: { status: { in: ['pending', 'processing'] } }, data: { status: 'cancelled' } });
  });

  afterEach(async () => {
    await evaluation.stopEvaluationWorker();
    process.env.NODE_ENV = 'test';
    delete process.env.FT_AI_EVAL_PROVIDER;
    process.env.FT_AI_EVAL_ALLOW_LIVE_PROVIDER = '';
    provider.evaluateWithProvider = original.evaluate;
    aiService.isAiConfigured = original.configured;
    aiService.generateText = original.generate;
  });

  after(async () => {
    await prisma.field_training_tasks.deleteMany({ where: { id: { in: taskIds } } });
    await prisma.$disconnect();
  });

  it('does not start or poll when evaluation is disabled', async () => {
    process.env.FT_AI_EVAL_PROVIDER = 'disabled';
    const before = evaluation.evaluationWorkerStats().polls;
    assert.equal(evaluation.startEvaluationWorker(), false);
    await sleep(1200);
    assert.equal(evaluation.evaluationWorkerStats().polls, before);
  });

  it('backs off on an empty queue and wakes immediately for new jobs', async () => {
    assert.equal(evaluation.startEvaluationWorker(), true);
    await sleep(1500);
    const idle = evaluation.evaluationWorkerStats();
    assert.equal(idle.idleDelay, 60000);
    const { submissionId } = await submissionFor('HYBRID');
    let job;
    for (let i = 0; i < 40; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      job = await jobFor(submissionId);
      if (job?.status === 'completed') break;
      // eslint-disable-next-line no-await-in-loop
      await sleep(100);
    }
    assert.equal(job.status, 'completed');
  });

  it('evaluates a job only once under concurrent workers', async () => {
    const { submissionId } = await submissionFor('HYBRID');
    const job = await jobFor(submissionId);
    let calls = 0;
    provider.evaluateWithProvider = async (args) => {
      calls += 1;
      await sleep(100);
      return original.evaluate(args);
    };
    await Promise.all([
      evaluation.processJob(job.id),
      evaluation.processJob(job.id),
      evaluation.processPendingJobs(),
      evaluation.processPendingJobs(),
    ]);
    assert.equal(calls, 1);
    assert.equal((await jobFor(submissionId)).status, 'completed');
  });

  it('recovers interrupted jobs and fails them at the retry limit', async () => {
    const { submissionId } = await submissionFor('HYBRID');
    const job = await jobFor(submissionId);
    const stale = new Date(Date.now() - 10 * 60 * 1000);
    await prisma.field_training_evaluation_jobs.update({ where: { id: job.id }, data: { status: 'processing', started_at: stale } });
    await evaluation.processPendingJobs();
    let row = await jobFor(submissionId);
    assert.equal(row.status, 'completed');
    assert.equal(row.retry_count, 1);

    await prisma.field_training_evaluation_jobs.update({
      where: { id: job.id },
      data: { status: 'processing', started_at: stale, retry_count: row.max_retries },
    });
    await evaluation.processPendingJobs();
    row = await jobFor(submissionId);
    assert.equal(row.status, 'failed');
    assert.equal(row.error_code, 'JOB_LEASE_EXPIRED');
  });

  it('schedules backoff retries for transient live provider failures', async () => {
    const { submissionId } = await submissionFor('HYBRID');
    process.env.FT_AI_EVAL_ALLOW_LIVE_PROVIDER = 'true';
    aiService.isAiConfigured = () => true;
    aiService.generateText = async () => {
      throw new Error('upstream unavailable');
    };
    evaluation.startEvaluationWorker();
    evaluation.wakeEvaluationWorker();
    let row;
    for (let i = 0; i < 40; i += 1) {
      // eslint-disable-next-line no-await-in-loop
      row = await jobFor(submissionId);
      if (row.retry_count > 0) break;
      // eslint-disable-next-line no-await-in-loop
      await sleep(100);
    }
    assert.equal(row.status, 'pending');
    assert.equal(row.retry_count, 1);
    assert.ok(row.updated_at > new Date());
    await prisma.field_training_evaluation_jobs.update({ where: { id: row.id }, data: { status: 'cancelled' } });
  });

  it('ignores client-supplied extraction text for live evaluation and records usage', async () => {
    const { submissionId } = await submissionFor('HYBRID', 'Real notes');
    await prisma.field_training_task_submissions.update({
      where: { id: submissionId },
      data: { file_extracted_text: 'FORGED_CLIENT_TEXT', file_extraction_status: 'ok' },
    });
    process.env.FT_AI_EVAL_ALLOW_LIVE_PROVIDER = 'true';
    aiService.isAiConfigured = () => true;
    let seen = '';
    aiService.generateText = async ({ userInput }) => {
      seen = userInput;
      return {
        provider: 'gemini',
        model: 'stub',
        raw: { usage: { prompt_tokens: 10, completion_tokens: 5 } },
        text: JSON.stringify({
          criterion_scores: [{ criterion_id: 'overall', score: 70, evidence: 'Real notes', feedback: 'ok' }],
          missing_requirements: [],
          identified_mistakes: [],
          recommended_improvements: [],
          proposed_total: 70,
          uncertainty: 'low',
        }),
      };
    };
    const row = await evaluation.processJob((await jobFor(submissionId)).id);
    assert.equal(row.status, 'completed', row.error_message || '');
    assert.ok(seen.includes('Real notes'));
    assert.equal(seen.includes('FORGED_CLIENT_TEXT'), false);
    assert.equal(row.usage_json.simulated, false);
    const usage = await request(app).get(`${API}/evaluation-usage/summary`).set('Authorization', adminToken);
    assert.equal(usage.status, 200);
    assert.ok(usage.body.data.input_tokens >= 10);
  });

  it('rejects modified requests that try to invoke disabled or simulated providers', async () => {
    const hybrid = await submissionFor('HYBRID');
    const manual = await submissionFor('MANUAL');
    const live = await submissionFor('LIVE');
    const post = (id, body) => request(app).post(`${API}/submissions/${id}/assisted-evaluation`).set('Authorization', adminToken).send(body);

    assert.equal((await post(manual.submissionId, {})).status, 409);
    assert.equal((await post(hybrid.submissionId, { provider: 'mock' })).status, 400);
    assert.equal((await post(hybrid.submissionId, { kind: 'AUTOMATED' })).status, 400);

    // Behave as production for the remainder of this case.
    process.env.NODE_ENV = 'production';
    aiService.isAiConfigured = () => false;
    const disabled = await post(hybrid.submissionId, {});
    assert.equal(disabled.status, 409);
    assert.equal(disabled.body.code, 'AI_PROVIDER_UNAVAILABLE');
    const modes = await request(app).get(`${API}/grading-modes/availability`).set('Authorization', adminToken);
    assert.equal(modes.body.data.modes.AUTOMATED.available, false);
    assert.equal(modes.body.data.modes.HYBRID.available, false);

    const change = await request(app).patch(`${API}/tasks/${manual.taskId}`).set('Authorization', adminToken).send({ grading_mode: 'AUTOMATED' });
    assert.equal(change.status, 409, JSON.stringify(change.body));

    aiService.isAiConfigured = () => true;
    const mocked = await post(hybrid.submissionId, { mock_mode: 'success' });
    assert.equal(mocked.status, 400);

    const forged = await request(app)
      .post(`${API}/submissions/${hybrid.submissionId}/automated-results`)
      .set('Authorization', adminToken)
      .send({ executed: true, score: 100 });
    assert.equal(forged.status, 409);

    let called = false;
    aiService.generateText = async () => {
      called = true;
      throw new Error('should not be called');
    };
    const liveRes = await post(live.submissionId, { process_now: true });
    assert.equal(liveRes.status, 200, JSON.stringify(liveRes.body));
    assert.equal(called, false);
    assert.equal(liveRes.body.data.kind, 'LIVE');
    assert.equal(liveRes.body.data.result_json.proposed_total, null);
  });

  it('stores an explicit maximum for new manual grades', async () => {
    const { submissionId } = await submissionFor('MANUAL');
    const res = await request(app)
      .patch(`${API}/submissions/${submissionId}/review`)
      .set('Authorization', adminToken)
      .send({ review_status: 'graded', manual_score: 87 });
    assert.equal(res.status, 200, JSON.stringify(res.body));
    const row = await prisma.field_training_task_submissions.findUnique({ where: { id: submissionId } });
    assert.equal(Number(row.max_score), 100);
  });
});
