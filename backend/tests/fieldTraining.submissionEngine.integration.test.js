'use strict';

require('./helpers/requireIntegrationDb');

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');
const request = require('supertest');

process.env.MFA_ENABLED = 'false';
process.env.EMAIL_PROVIDER = 'mock';

const { prisma } = require('../src/config/db');
const { seed, PASSWORD } = require('../scripts/seed-spec-tasks-local');
const ftService = require('../src/modules/fieldTraining/fieldTraining.service');
const app = require('../src/app');

let fixture;
const createdTaskIds = [];
const pdfPath = path.join(__dirname, 'fixtures', 'phase03-report.pdf');
fs.writeFileSync(pdfPath, '%PDF-1.1\n1 0 obj<< /Type /Catalog >>\nendobj\ntrailer<<>>\n%%EOF\n');

async function login(email) {
  const res = await request(app).post('/api/v1/auth/login').send({
    email,
    password: PASSWORD,
    portalType: 'UNIVERSITY',
  });
  assert.equal(res.status, 200, res.body?.message || JSON.stringify(res.body));
  return res.body?.data?.token;
}

describe('flexible field-training submission engine', () => {
  before(async () => {
    fixture = await seed();
  });

  after(async () => {
    if (createdTaskIds.length) {
      await prisma.field_training_tasks.deleteMany({ where: { id: { in: createdTaskIds } } });
    }
    await prisma.$disconnect();
  });

  it('persists typed submissions, blocks invalid files, and preserves legacy tasks', async () => {
    const admin = { userId: fixture.users.admin, roles: ['super_admin'], isGlobal: true };
    const documentTask = await ftService.createOpportunityTask(
      fixture.opportunityId,
      {
        title: 'QA document assignment',
        grading_mode: 'MANUAL',
        task_type: 'DOCUMENT_ASSIGNMENT',
      },
      admin
    );
    createdTaskIds.push(documentTask.task.id);

    const legacyTask = await ftService.createOpportunityTask(
      fixture.opportunityId,
      {
        title: 'QA legacy notes task',
        grading_mode: 'MANUAL',
      },
      admin
    );
    createdTaskIds.push(legacyTask.task.id);

    const programmingTask = await ftService.createOpportunityTask(
      fixture.opportunityId,
      {
        title: 'QA programming assignment',
        grading_mode: 'MANUAL',
        task_type: 'PROGRAMMING_ASSIGNMENT',
      },
      admin
    );
    createdTaskIds.push(programmingTask.task.id);

    const cyberToken = await login('spec.cyber@local.test');
    const otherToken = await login('spec.other.student@local.test');

    const missing = await request(app)
      .post(`/api/v1/student/field-training/tasks/${documentTask.task.id}/submit`)
      .set('Authorization', `Bearer ${cyberToken}`)
      .send({ written_answer: 'no pdf' });
    assert.equal(missing.status, 400);

    const draft = await request(app)
      .put(`/api/v1/student/field-training/tasks/${documentTask.task.id}/draft`)
      .set('Authorization', `Bearer ${cyberToken}`)
      .send({ written_answer: 'draft notes' });
    assert.equal(draft.status, 200, draft.body?.message || JSON.stringify(draft.body));
    assert.equal(draft.body.data.submission.is_draft, true);

    const submitted = await request(app)
      .post(`/api/v1/student/field-training/tasks/${documentTask.task.id}/submit`)
      .set('Authorization', `Bearer ${cyberToken}`)
      .attach('file', pdfPath, { filename: 'report.pdf', contentType: 'application/pdf' })
      .field('written_answer', 'final document notes')
      .field('idempotency_key', 'qa-doc-1');
    assert.equal(submitted.status, 200, submitted.body?.message || JSON.stringify(submitted.body));
    const submissionId = submitted.body.data.submission.id;
    assert.ok(submitted.body.data.submission.receipt_code);
    assert.equal(submitted.body.data.submission.is_draft, false);
    assert.ok((submitted.body.data.submission.files || []).length >= 1);

    const replay = await request(app)
      .post(`/api/v1/student/field-training/tasks/${documentTask.task.id}/submit`)
      .set('Authorization', `Bearer ${cyberToken}`)
      .send({ written_answer: 'retry', idempotency_key: 'qa-doc-1' });
    assert.equal(replay.status, 200, replay.body?.message || JSON.stringify(replay.body));
    assert.equal(replay.body.data.submission.id, submissionId);

    const persisted = await prisma.field_training_task_submissions.findUnique({
      where: { id: submissionId },
      include: { field_training_task_submission_files: true },
    });
    assert.equal(persisted.is_draft, false);
    assert.ok(persisted.receipt_code);
    assert.ok(persisted.field_training_task_submission_files.length >= 1);
    assert.equal(persisted.field_training_task_submission_files[0].file_name, 'report.pdf');

    const stolen = await request(app)
      .get(`/api/v1/student/field-training/submissions/${submissionId}/download`)
      .set('Authorization', `Bearer ${otherToken}`);
    assert.ok([403, 404].includes(stolen.status));

    const owner = await request(app)
      .get(`/api/v1/student/field-training/submissions/${submissionId}/download`)
      .set('Authorization', `Bearer ${cyberToken}`);
    assert.equal(owner.status, 200);

    await prisma.field_training_task_submissions.update({
      where: { id: submissionId },
      data: { review_status: 'approved', manual_score: 8, max_score: 10 },
    });
    const overwrite = await request(app)
      .post(`/api/v1/student/field-training/tasks/${documentTask.task.id}/submit`)
      .set('Authorization', `Bearer ${cyberToken}`)
      .send({ written_answer: 'should not overwrite', idempotency_key: 'qa-doc-2' });
    assert.equal(overwrite.status, 409);
    const still = await prisma.field_training_task_submissions.findUnique({ where: { id: submissionId } });
    assert.equal(Number(still.manual_score), 8);

    const badUrl = await request(app)
      .post(`/api/v1/student/field-training/tasks/${programmingTask.task.id}/submit`)
      .set('Authorization', `Bearer ${cyberToken}`)
      .send({ github_url: 'javascript:alert(1)', written_answer: 'x' });
    assert.equal(badUrl.status, 400);

    const exe = await request(app)
      .post(`/api/v1/student/field-training/tasks/${programmingTask.task.id}/submit`)
      .set('Authorization', `Bearer ${cyberToken}`)
      .attach('file', Buffer.from('MZ'), { filename: 'tool.exe', contentType: 'application/octet-stream' });
    assert.equal(exe.status, 400);

    const legacy = await request(app)
      .post(`/api/v1/student/field-training/tasks/${legacyTask.task.id}/submit`)
      .set('Authorization', `Bearer ${cyberToken}`)
      .send({ solution_notes: 'legacy compatible notes' });
    assert.equal(legacy.status, 200, legacy.body?.message || JSON.stringify(legacy.body));

    const storedTask = await prisma.field_training_tasks.findUnique({ where: { id: documentTask.task.id } });
    assert.equal(storedTask.task_type, 'DOCUMENT_ASSIGNMENT');
    assert.ok(fs.existsSync(pdfPath));
  });
});
