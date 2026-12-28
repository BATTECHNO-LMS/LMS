'use strict';

require('./helpers/requireIntegrationDb');

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const crypto = require('crypto');

process.env.MFA_ENABLED = 'false';
process.env.EMAIL_PROVIDER = 'mock';

const { prisma } = require('../src/config/db');
const { seed, PASSWORD } = require('../scripts/seed-spec-tasks-local');
const library = require('../src/modules/fieldTraining/fieldTraining.taskLibrary.service');
const app = require('../src/app');

let fixture;
const createdTaskIds = [];
const createdTemplateIds = [];
const createdPathwayIds = [];
const createdOpportunityIds = [];
const createdFileIds = [];

async function login(email, portalType = 'UNIVERSITY') {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: PASSWORD, portalType });
  assert.equal(res.status, 200, res.body?.message || JSON.stringify(res.body));
  return res.body?.data?.token;
}

describe('task library and curriculum templates', () => {
  before(async () => {
    fixture = await seed();
  });

  after(async () => {
    if (createdTaskIds.length) {
      await prisma.field_training_task_submissions.deleteMany({ where: { task_id: { in: createdTaskIds } } });
      await prisma.field_training_tasks.deleteMany({ where: { id: { in: createdTaskIds } } });
    }
    if (createdPathwayIds.length) {
      await prisma.field_training_pathway_applications.deleteMany({ where: { pathway_id: { in: createdPathwayIds } } });
      await prisma.field_training_pathway_templates.deleteMany({ where: { id: { in: createdPathwayIds } } });
    }
    if (createdTemplateIds.length) {
      await prisma.field_training_task_templates.deleteMany({ where: { id: { in: createdTemplateIds } } });
    }
    if (createdOpportunityIds.length) {
      await prisma.field_training_opportunities.deleteMany({ where: { id: { in: createdOpportunityIds } } });
    }
    if (createdFileIds.length) {
      await prisma.files.deleteMany({ where: { id: { in: createdFileIds } } });
    }
    await prisma.$disconnect();
  });

  it('creates, versions, reuses attachments, assigns independently, and blocks unauthorized access', async () => {
    const admin = { userId: fixture.users.admin, roles: ['super_admin'], isGlobal: true };
    const storageKey = `private/library/qa-${crypto.randomUUID()}.pdf`;
    const file = await prisma.files.create({
      data: {
        user_id: fixture.users.admin,
        created_by_id: fixture.users.admin,
        original_name: 'library-instructions.pdf',
        storage_key: storageKey,
        bucket: 'local-qa',
        mime_type: 'application/pdf',
        size: 128,
        visibility: 'private',
      },
    });
    createdFileIds.push(file.id);

    const created = await library.createTemplate(
      {
        title: 'QA library template',
        description: 'Synthetic owner content',
        category: 'PROFESSIONAL_DEVELOPMENT',
        tags: ['qa', 'library'],
        difficulty: 'INTERMEDIATE',
        estimated_hours: 3,
        assignment_mode: 'ALL_SPECIALIZATIONS',
        is_required: true,
        grading_mode: 'MANUAL',
        instruction_file_path: storageKey,
        instruction_file_name: 'library-instructions.pdf',
        instruction_file_mime_type: 'application/pdf',
        instruction_file_size: 128,
        attachment_refs: [{ file_id: file.id, storage_key: storageKey, name: 'library-instructions.pdf' }],
        submission_config: { allowed: ['pdf'] },
        rubric_ref: 'rubric-qa',
        model_answer_ref: 'model-qa',
      },
      admin
    );
    createdTemplateIds.push(created.template.id);
    assert.equal(created.template.current_version, 1);
    assert.ok(created.template.code);

    const listed = await library.listTemplates({ q: 'QA library', page: 1, pageSize: 12 });
    assert.ok(listed.templates.some((row) => row.id === created.template.id));
    assert.ok(listed.pagination.total >= 1);
    assert.ok(listed.categories.length >= 1);

    const secondOpp = await prisma.field_training_opportunities.create({
      data: {
        title: 'Second library isolation opportunity',
        slug: `spec-library-${crypto.randomUUID().slice(0, 8)}`,
        location: 'Local Lab',
        training_mode: 'hybrid',
        university_id: (await prisma.field_training_opportunities.findUnique({
          where: { id: fixture.opportunityId },
          select: { university_id: true },
        })).university_id,
        assigned_instructor_id: fixture.users.instructor,
        status: 'in_progress',
        requires_pre_assessment: false,
        requires_post_assessment: false,
        published_at: new Date(),
        created_by_id: fixture.users.admin,
      },
    });
    createdOpportunityIds.push(secondOpp.id);

    const firstApply = await library.applyTemplateToOpportunity(
      fixture.opportunityId,
      created.template.id,
      { due_date: '2026-12-30' },
      admin
    );
    createdTaskIds.push(firstApply.task.id);
    const secondApply = await library.applyTemplateToOpportunity(
      secondOpp.id,
      created.template.id,
      { due_date: '2027-01-15' },
      admin
    );
    createdTaskIds.push(secondApply.task.id);

    const firstTask = await prisma.field_training_tasks.findUnique({ where: { id: firstApply.task.id } });
    const secondTask = await prisma.field_training_tasks.findUnique({ where: { id: secondApply.task.id } });
    assert.equal(firstTask.instruction_file_path, storageKey);
    assert.equal(secondTask.instruction_file_path, storageKey);
    assert.equal(firstTask.library_template_version, 1);
    assert.notEqual(firstTask.id, secondTask.id);

    const fileCount = await prisma.files.count({ where: { storage_key: storageKey } });
    assert.equal(fileCount, 1);

    await prisma.field_training_task_submissions.create({
      data: {
        task_id: firstTask.id,
        application_id: fixture.applications.cyber,
        student_id: fixture.users.cyber,
        review_status: 'approved',
        manual_score: 8,
        max_score: 10,
        file_name: 'opp-a.pdf',
      },
    });

    const updated = await library.updateTemplate(
      created.template.id,
      { title: 'QA library template v2', estimated_hours: 5 },
      admin
    );
    assert.equal(updated.template.current_version, 2);

    const unchanged = await prisma.field_training_tasks.findUnique({ where: { id: firstTask.id } });
    assert.equal(unchanged.title, 'QA library template');
    assert.equal(new Date(unchanged.due_date).toISOString().slice(0, 10), '2026-12-30');
    const keptSubmission = await prisma.field_training_task_submissions.findFirst({
      where: { task_id: firstTask.id, student_id: fixture.users.cyber },
    });
    assert.equal(keptSubmission.manual_score, 8);
    assert.equal(keptSubmission.file_name, 'opp-a.pdf');

    const secondUnchanged = await prisma.field_training_tasks.findUnique({ where: { id: secondTask.id } });
    assert.equal(secondUnchanged.title, 'QA library template');
    assert.equal(new Date(secondUnchanged.due_date).toISOString().slice(0, 10), '2027-01-15');

    const duplicateApply = await library.applyTemplateToOpportunity(
      fixture.opportunityId,
      created.template.id,
      { due_date: '2026-12-31' },
      admin
    );
    assert.equal(duplicateApply.skipped, true);
    assert.equal(duplicateApply.task.id, firstTask.id);

    const pathway = await library.createPathway(
      {
        title: 'QA curriculum package',
        description: 'Synthetic curriculum',
        template_ids: [created.template.id],
        final_project_requirements: 'Owner supplies the final project brief.',
        status: 'draft',
      },
      admin
    );
    createdPathwayIds.push(pathway.pathway.id);
    assert.equal(pathway.pathway.tasks.length, 1);

    const preview = await library.previewBulkApply(fixture.opportunityId, {
      pathway_id: pathway.pathway.id,
      start_date: '2026-12-22',
    });
    assert.equal(preview.total_tasks, 1);
    assert.equal(preview.duplicates, 1);
    assert.ok(preview.mandatory_by_specialization);
    assert.ok(preview.deadlines.length === 1);

    const draftApply = await library.applyBulk(
      secondOpp.id,
      {
        template_ids: [created.template.id],
        as_draft: true,
        skip_duplicates: true,
      },
      admin
    );
    assert.equal(draftApply.created.length, 0);
    assert.equal(draftApply.skipped.length, 1);

    const draftTemplate = await library.createTemplate(
      { title: 'QA draft library template', category: 'PROFESSIONAL_DEVELOPMENT', grading_mode: 'MANUAL' },
      admin
    );
    createdTemplateIds.push(draftTemplate.template.id);
    const draftCreated = await library.applyBulk(
      secondOpp.id,
      { template_ids: [draftTemplate.template.id], as_draft: true },
      admin
    );
    assert.equal(draftCreated.created.length, 1);
    createdTaskIds.push(draftCreated.created[0].id);
    assert.equal(draftCreated.created[0].is_published, false);

    const studentToken = await login(fixture.emails.cyber);
    const studentTasks = await request(app)
      .get(`/api/v1/student/field-training/${fixture.opportunityId}/tasks`)
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(studentTasks.status, 200, studentTasks.body?.message);
    const titles = (studentTasks.body.data.tasks || []).map((row) => row.title);
    assert.ok(titles.includes('QA library template'));
    assert.equal(titles.includes('QA library template v2'), false);

    const denied = await request(app)
      .get('/api/v1/admin/field-training/task-templates')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(denied.status, 403);

    const adminToken = await login(fixture.emails.admin);
    const apiCreate = await request(app)
      .post('/api/v1/admin/field-training/task-templates')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'API library template',
        category: 'PROFESSIONAL_DEVELOPMENT',
        grading_mode: 'MANUAL',
        estimated_hours: 2,
      });
    assert.equal(apiCreate.status, 201, apiCreate.body?.message);
    createdTemplateIds.push(apiCreate.body.data.template.id);

    const persisted = await prisma.field_training_task_templates.findUnique({
      where: { id: apiCreate.body.data.template.id },
    });
    assert.equal(persisted.title, 'API library template');
    const versions = await prisma.field_training_task_template_versions.findMany({
      where: { template_id: created.template.id },
      orderBy: { version_number: 'asc' },
    });
    assert.equal(versions.length, 2);
  });
});
