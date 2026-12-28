'use strict';

require('./helpers/requireIntegrationDb');

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

process.env.MFA_ENABLED = 'false';
process.env.EMAIL_PROVIDER = 'mock';

const { prisma } = require('../src/config/db');
const { seed, PASSWORD } = require('../scripts/seed-spec-tasks-local');
const assignment = require('../src/modules/fieldTraining/fieldTraining.taskAssignment.service');
const resolver = require('../src/modules/fieldTraining/fieldTraining.taskAssignment.resolver');
const ftService = require('../src/modules/fieldTraining/fieldTraining.service');
const taskProgress = require('../src/modules/fieldTraining/fieldTraining.taskProgress');
const { buildRequiredTaskRows } = require('../src/modules/fieldTraining/fieldTraining.qualification');
const app = require('../src/app');

let fixture;
const createdTaskIds = [];

async function login(email, portalType = 'UNIVERSITY') {
  const res = await request(app).post('/api/v1/auth/login').send({ email, password: PASSWORD, portalType });
  assert.equal(res.status, 200, res.body?.message || JSON.stringify(res.body));
  return res.body?.data?.token;
}

describe('specialization task assignment integration', () => {
  before(async () => {
    fixture = await seed();
  });

  after(async () => {
    if (createdTaskIds.length) {
      await prisma.field_training_tasks.deleteMany({ where: { id: { in: createdTaskIds } } });
    }
    await prisma.$disconnect();
  });

  it('persists common, specialized, optional, and legacy assignment behavior', async () => {
    const admin = { userId: fixture.users.admin, roles: ['super_admin'], isGlobal: true };

    const legacy = await prisma.field_training_tasks.create({
      data: {
        opportunity_id: fixture.opportunityId,
        title: 'Legacy required CV',
        is_required: true,
        grading_mode: 'MANUAL',
      },
    });
    createdTaskIds.push(legacy.id);

    const common = await ftService.createOpportunityTask(
      fixture.opportunityId,
      {
        title: 'Common CV task',
        grading_mode: 'MANUAL',
        is_required: true,
        assignment_mode: 'ALL_SPECIALIZATIONS',
        category: 'PROFESSIONAL_DEVELOPMENT',
      },
      admin
    );
    createdTaskIds.push(common.task.id);

    const optionalCommon = await ftService.createOpportunityTask(
      fixture.opportunityId,
      {
        title: 'Optional workshop',
        grading_mode: 'MANUAL',
        is_required: false,
        assignment_mode: 'ALL_SPECIALIZATIONS',
      },
      admin
    );
    createdTaskIds.push(optionalCommon.task.id);

    const cyberTask = await ftService.createOpportunityTask(
      fixture.opportunityId,
      {
        title: 'Cybersecurity lab',
        grading_mode: 'MANUAL',
        assignment_mode: 'SELECTED_SPECIALIZATIONS',
        category: 'CYBERSECURITY',
        specialization_rules: [
          { university_specialty_id: fixture.universitySpecialties.cyberA, requirement: 'MANDATORY' },
          { university_specialty_id: fixture.universitySpecialties.aiA, requirement: 'OPTIONAL' },
        ],
      },
      admin
    );
    createdTaskIds.push(cyberTask.task.id);

    const aiTask = await ftService.createOpportunityTask(
      fixture.opportunityId,
      {
        title: 'AI model task',
        grading_mode: 'MANUAL',
        assignment_mode: 'SELECTED_SPECIALIZATIONS',
        category: 'ARTIFICIAL_INTELLIGENCE',
        specialization_rules: [
          { university_specialty_id: fixture.universitySpecialties.aiA, requirement: 'MANDATORY' },
        ],
      },
      admin
    );
    createdTaskIds.push(aiTask.task.id);

    const finalTask = await ftService.createOpportunityTask(
      fixture.opportunityId,
      {
        title: 'Final integrated project',
        grading_mode: 'MANUAL',
        is_final_task: true,
        assignment_mode: 'SELECTED_SPECIALIZATIONS',
        specialization_rules: [
          { university_specialty_id: fixture.universitySpecialties.cyberA, requirement: 'MANDATORY' },
          { university_specialty_id: fixture.universitySpecialties.csA, requirement: 'OPTIONAL' },
        ],
      },
      admin
    );
    createdTaskIds.push(finalTask.task.id);

    const storedLegacy = await prisma.field_training_tasks.findUnique({ where: { id: legacy.id } });
    assert.equal(storedLegacy.assignment_mode, 'ALL_SPECIALIZATIONS');
    assert.equal(storedLegacy.is_required, true);

    const cyberList = await ftService.listStudentOpportunityTasks(fixture.opportunityId, fixture.users.cyber);
    const aiList = await ftService.listStudentOpportunityTasks(fixture.opportunityId, fixture.users.ai);
    const csList = await ftService.listStudentOpportunityTasks(fixture.opportunityId, fixture.users.cs);
    const titles = (list) => list.tasks.map((t) => t.title);
    assert.ok(titles(cyberList).includes('Common CV task'));
    assert.ok(titles(aiList).includes('Common CV task'));
    assert.ok(titles(csList).includes('Common CV task'));
    assert.ok(titles(cyberList).includes('Cybersecurity lab'));
    assert.equal(cyberList.tasks.find((t) => t.title === 'Cybersecurity lab').effective_requirement, 'MANDATORY');
    assert.equal(aiList.tasks.find((t) => t.title === 'Cybersecurity lab').effective_requirement, 'OPTIONAL');
    assert.equal(titles(csList).includes('Cybersecurity lab'), false);
    assert.equal(titles(csList).includes('AI model task'), false);

    const unmappedProfile = await prisma.users.findUnique({ where: { id: fixture.users.unmapped } });
    const unmappedResolution = resolver.resolveTaskAssignment({
      task: await prisma.field_training_tasks.findUnique({
        where: { id: cyberTask.task.id },
        include: assignment.TASK_INCLUDE,
      }),
      student: unmappedProfile,
      mappingIndex: await assignment.loadMappingIndex(),
    });
    assert.equal(unmappedResolution.mandatory, true);
    assert.equal(unmappedResolution.source, resolver.ASSIGNMENT_SOURCE.UNRESOLVED_MAPPING_FAIL_CLOSED);

    await assert.rejects(
      () => assignment.assertStudentCanAccessTask(cyberTask.task.id, fixture.users.cs),
      (err) => err.statusCode === 403
    );

    const cyberProgress = await taskProgress.calculateTaskProgressForApplication({
      id: fixture.applications.cyber,
      opportunity_id: fixture.opportunityId,
      student_id: fixture.users.cyber,
      status: 'approved',
    });
    const csProgress = await taskProgress.calculateTaskProgressForApplication({
      id: fixture.applications.cs,
      opportunity_id: fixture.opportunityId,
      student_id: fixture.users.cs,
      status: 'approved',
    });
    assert.ok(cyberProgress.total_required > csProgress.total_required);

    const preview = await assignment.previewAssignment(fixture.opportunityId, {
      assignment_mode: 'SELECTED_SPECIALIZATIONS',
      specialization_rules: [
        { university_specialty_id: fixture.universitySpecialties.cyberA, requirement: 'MANDATORY' },
      ],
    });
    assert.ok(preview.unresolved_count >= 1);
    assert.ok(preview.mandatory_count >= 1);

    const mappedAi = await ftService.createOpportunityTask(
      fixture.opportunityId,
      {
        title: 'Mapped AI pathway task',
        grading_mode: 'MANUAL',
        assignment_mode: 'SELECTED_SPECIALIZATIONS',
        specialization_rules: [
          {
            university_specialty_id: fixture.universitySpecialties.aiA,
            group_id: fixture.aiGroupId,
            requirement: 'MANDATORY',
          },
        ],
      },
      admin
    );
    createdTaskIds.push(mappedAi.task.id);
    const otherList = await ftService.listStudentOpportunityTasks(fixture.opportunityId, fixture.users.other);
    assert.ok(otherList.tasks.some((task) => task.title === 'Mapped AI pathway task' && task.effective_requirement === 'MANDATORY'));
    const csMapped = await ftService.listStudentOpportunityTasks(fixture.opportunityId, fixture.users.cs);
    assert.equal(csMapped.tasks.some((task) => task.title === 'Mapped AI pathway task'), false);

    const laterStudent = await prisma.users.findUnique({ where: { email: 'spec.cs@local.test' } });
    assert.ok(laterStudent);
    const csAfter = await ftService.listStudentOpportunityTasks(fixture.opportunityId, fixture.users.cs);
    assert.ok(csAfter.tasks.some((task) => task.title === 'Common CV task'));

    await prisma.field_training_task_submissions.create({
      data: {
        task_id: optionalCommon.task.id,
        application_id: fixture.applications.cyber,
        student_id: fixture.users.cyber,
        review_status: 'approved',
        manual_score: 10,
        max_score: 10,
      },
    });
    const afterOptional = await taskProgress.calculateTaskProgressForApplication({
      id: fixture.applications.cyber,
      opportunity_id: fixture.opportunityId,
      student_id: fixture.users.cyber,
      status: 'approved',
    });
    assert.equal(afterOptional.total_required, cyberProgress.total_required);

    const decorated = await assignment.decorateTasksForStudent(fixture.opportunityId, fixture.users.cyber, [
      { id: cyberTask.task.id, title: 'Cybersecurity lab' },
      { id: optionalCommon.task.id, title: 'Optional workshop' },
    ]);
    const scoringRows = buildRequiredTaskRows({
      tasks: decorated,
      submissions: [],
      studentId: fixture.users.cyber,
    });
    assert.ok(scoringRows.every((row) => row.taskId !== optionalCommon.task.id));

    await assignment.persistTaskAssignment({
      taskId: cyberTask.task.id,
      body: {
        assignment_mode: 'SELECTED_SPECIALIZATIONS',
        specialization_rules: [
          { university_specialty_id: fixture.universitySpecialties.cyberA, requirement: 'MANDATORY' },
          { university_specialty_id: fixture.universitySpecialties.aiA, requirement: 'OPTIONAL' },
        ],
        student_overrides: [
          {
            student_id: fixture.users.cyber,
            requirement: 'OPTIONAL',
            reason: 'Authorized academic exception',
          },
        ],
      },
      user: admin,
      enrolledStudentIds: Object.values(fixture.users),
    });
    const overridden = await assignment.assertStudentCanAccessTask(cyberTask.task.id, fixture.users.cyber);
    assert.equal(overridden.resolution.requirement, 'OPTIONAL');
    assert.equal(overridden.resolution.source, 'STUDENT_OVERRIDE');

    await prisma.field_training_task_submissions.create({
      data: {
        task_id: cyberTask.task.id,
        application_id: fixture.applications.cyber,
        student_id: fixture.users.cyber,
        review_status: 'approved',
        file_name: 'keep-me.pdf',
      },
    });
    await assignment.persistTaskAssignment({
      taskId: cyberTask.task.id,
      body: {
        assignment_mode: 'SELECTED_SPECIALIZATIONS',
        specialization_rules: [
          { university_specialty_id: fixture.universitySpecialties.cyberA, requirement: 'NOT_APPLICABLE' },
        ],
      },
      user: admin,
    });
    const kept = await prisma.field_training_task_submissions.findFirst({
      where: { task_id: cyberTask.task.id, student_id: fixture.users.cyber },
    });
    assert.equal(kept.file_name, 'keep-me.pdf');

    const template = await prisma.field_training_task_templates.create({
      data: {
        title: 'Reusable CV template',
        assignment_mode: 'ALL_SPECIALIZATIONS',
        is_required: true,
        grading_mode: 'MANUAL',
        category: 'PROFESSIONAL_DEVELOPMENT',
      },
    });
    const library = require('../src/modules/fieldTraining/fieldTraining.taskLibrary.service');
    const applied = await library.applyTemplateToOpportunity(fixture.opportunityId, template.id, {}, admin);
    createdTaskIds.push(applied.task.id);
    await prisma.field_training_task_templates.update({
      where: { id: template.id },
      data: { title: 'Changed template title' },
    });
    const instance = await prisma.field_training_tasks.findUnique({ where: { id: applied.task.id } });
    assert.equal(instance.title, 'Reusable CV template');

    const storedRules = await prisma.field_training_task_specialization_rules.findMany({
      where: { task_id: aiTask.task.id },
    });
    assert.equal(storedRules.length, 1);
    assert.equal(storedRules[0].requirement, 'MANDATORY');
  });

  it('enforces API authorization, personalized lists, and cross-tenant denial', async () => {
    const adminToken = await login(fixture.emails.admin);
    const cyberToken = await login(fixture.emails.cyber);
    const csToken = await login(fixture.emails.cs);
    const otherAdminToken = await login(fixture.emails.otherAdmin);

    const created = await request(app)
      .post(`/api/v1/admin/field-training/${fixture.opportunityId}/tasks`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        title: 'API specialized task',
        grading_mode: 'MANUAL',
        assignment_mode: 'SELECTED_SPECIALIZATIONS',
        specialization_rules: [
          { university_specialty_id: fixture.universitySpecialties.cyberA, requirement: 'MANDATORY' },
        ],
      });
    assert.equal(created.status, 201, created.body?.message);
    createdTaskIds.push(created.body.data.task.id);

    const cyberTasks = await request(app)
      .get(`/api/v1/student/field-training/${fixture.opportunityId}/tasks`)
      .set('Authorization', `Bearer ${cyberToken}`);
    assert.equal(cyberTasks.status, 200, cyberTasks.body?.message);
    const cyberTitles = (cyberTasks.body.data.tasks || []).map((t) => t.title);
    assert.ok(cyberTitles.includes('API specialized task'));

    const csTasks = await request(app)
      .get(`/api/v1/student/field-training/${fixture.opportunityId}/tasks`)
      .set('Authorization', `Bearer ${csToken}`);
    assert.equal(csTasks.status, 200);
    const csTitles = (csTasks.body.data.tasks || []).map((t) => t.title);
    assert.equal(csTitles.includes('API specialized task'), false);

    const denied = await request(app)
      .post(`/api/v1/admin/field-training/${fixture.opportunityId}/tasks`)
      .set('Authorization', `Bearer ${otherAdminToken}`)
      .send({ title: 'Cross tenant task', grading_mode: 'MANUAL' });
    assert.equal([401, 403].includes(denied.status), true);

    const preview = await request(app)
      .post(`/api/v1/admin/field-training/${fixture.opportunityId}/tasks/preview`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        assignment_mode: 'ALL_SPECIALIZATIONS',
        is_required: true,
      });
    assert.equal(preview.status, 200);
    assert.ok(preview.body.data.total_enrolled >= 4);

    const csReport = await request(app)
      .get(`/api/v1/academic/field-training/reports/students/${fixture.applications.cs}`)
      .set('Authorization', `Bearer ${adminToken}`);
    assert.equal(csReport.status, 200, csReport.body?.message);
    const csReportTitles = (csReport.body.data.tasks || []).map((task) => task.title);
    assert.equal(csReportTitles.includes('API specialized task'), false);
    assert.ok((csReport.body.data.application?.task_progress?.total_required || 0) >= 1);

    const studentDenied = await request(app)
      .post(`/api/v1/admin/field-training/${fixture.opportunityId}/tasks/preview`)
      .set('Authorization', `Bearer ${cyberToken}`)
      .send({ assignment_mode: 'ALL_SPECIALIZATIONS', is_required: true });
    assert.equal([401, 403].includes(studentDenied.status), true);

    const unconfirmed = await request(app)
      .patch(`/api/v1/admin/field-training/tasks/${created.body.data.task.id}`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        assignment_mode: 'SELECTED_SPECIALIZATIONS',
        specialization_rules: [
          { university_specialty_id: fixture.universitySpecialties.cyberA, requirement: 'OPTIONAL' },
        ],
      });
    assert.equal(unconfirmed.status, 409);

    const instructionDenied = await request(app)
      .get(`/api/v1/student/field-training/tasks/${created.body.data.task.id}/instruction-file/download`)
      .set('Authorization', `Bearer ${csToken}`);
    assert.equal([403, 404].includes(instructionDenied.status), true);
  });
});
