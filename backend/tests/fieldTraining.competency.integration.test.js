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
const rubricService = require('../src/modules/fieldTraining/fieldTraining.rubric.service');
const app = require('../src/app');

let fixture;
const createdTaskIds = [];
const createdSkillIds = [];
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

describe('field training skills matrix and evidence-based competency', () => {
  before(async () => {
    fixture = await seed();
  });

  after(async () => {
    if (createdTaskIds.length) {
      await prisma.field_training_tasks.deleteMany({ where: { id: { in: createdTaskIds } } });
    }
    if (createdSkillIds.length) {
      await prisma.field_training_skills.deleteMany({ where: { id: { in: createdSkillIds } } });
    }
    if (createdRubricIds.length) {
      await prisma.rubrics.deleteMany({ where: { id: { in: createdRubricIds } } });
    }
    await prisma.$disconnect();
  });

  it('creates skills, maps evidence, calculates competency, and isolates tenants', async () => {
    const adminUser = { userId: fixture.users.admin, roles: ['super_admin'], isGlobal: true };
    const adminToken = await login('spec.admin@local.test');
    const instructorToken = await login('spec.instructor@local.test');
    const studentToken = await login('spec.cs@local.test');
    const otherStudentToken = await login('spec.other.student@local.test');
    const otherAdminToken = await login('spec.other.admin@local.test');

    const created = await request(app)
      .post('/api/v1/admin/field-training/skills')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        code: `QA_PHASE08_${Date.now()}`,
        name_en: 'QA synthetic communication',
        name_ar: 'تواصل اصطناعي للاختبار',
        category: 'communication',
        description_en: 'Synthetic QA skill only',
        related_specialization_ids: [fixture.specialties.cs].filter(Boolean),
      });
    assert.equal(created.status, 200, created.body?.message || JSON.stringify(created.body));
    const skillId = created.body.data.skill.id;
    createdSkillIds.push(skillId);

    const studentCreate = await request(app)
      .post('/api/v1/admin/field-training/skills')
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ code: 'NOPE', name_en: 'Nope', category: 'teamwork' });
    assert.ok([401, 403].includes(studentCreate.status));

    const taskA = await ftService.createOpportunityTask(
      fixture.opportunityId,
      { title: 'QA phase 08 required task A', grading_mode: 'MANUAL', is_required: true },
      adminUser
    );
    const taskB = await ftService.createOpportunityTask(
      fixture.opportunityId,
      { title: 'QA phase 08 required task B', grading_mode: 'MANUAL', is_required: true },
      adminUser
    );
    const optionalTask = await ftService.createOpportunityTask(
      fixture.opportunityId,
      { title: 'QA phase 08 optional task', grading_mode: 'MANUAL', is_required: false },
      adminUser
    );
    createdTaskIds.push(taskA.task.id, taskB.task.id, optionalTask.task.id);

    for (const taskId of [taskA.task.id, taskB.task.id, optionalTask.task.id]) {
      const mapped = await request(app)
        .put(`/api/v1/admin/field-training/tasks/${taskId}/skill-mappings`)
        .set('Authorization', `Bearer ${adminToken}`)
        .send({
          skill_id: skillId,
          relationship: 'PRIMARY',
          evidence_weight: 1,
          expected_level: 'DEMONSTRATED',
          minimum_result: 60,
          evidence_type: 'TASK_SCORE',
          required_independent_assessments: 2,
        });
      assert.equal(mapped.status, 200, mapped.body?.message || JSON.stringify(mapped.body));
    }

    const emptyProfile = await request(app)
      .get('/api/v1/student/field-training/competencies')
      .set('Authorization', `Bearer ${studentToken}`);
    assert.equal(emptyProfile.status, 200, emptyProfile.body?.message || JSON.stringify(emptyProfile.body));
    const emptySkill = (emptyProfile.body.data.skills || []).find((row) => row.skill.id === skillId);
    assert.equal(emptySkill.mandatory.level, 'NOT_ASSESSED');
    assert.equal(emptySkill.mandatory.percentage, null);

    const submitA = await request(app)
      .post(`/api/v1/student/field-training/tasks/${taskA.task.id}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ solution_notes: 'phase 08 evidence A' });
    assert.equal(submitA.status, 200, submitA.body?.message || JSON.stringify(submitA.body));
    const submissionA = submitA.body.data.submission.id;

    const reviewA = await request(app)
      .patch(`/api/v1/admin/field-training/submissions/${submissionA}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ review_status: 'graded', manual_score: 80, max_score: 100, instructor_feedback: 'Published A' });
    assert.equal(reviewA.status, 200, reviewA.body?.message || JSON.stringify(reviewA.body));

    const afterOne = await request(app)
      .get('/api/v1/student/field-training/competencies')
      .set('Authorization', `Bearer ${studentToken}`);
    const oneSkill = (afterOne.body.data.skills || []).find((row) => row.skill.id === skillId);
    assert.equal(oneSkill.mandatory.level, 'DEVELOPING');
    assert.equal(oneSkill.mandatory.percentage, 80);
    assert.equal(oneSkill.mandatory.evidence[0].submission_id, submissionA);

    const submitAAgain = await request(app)
      .post(`/api/v1/student/field-training/tasks/${taskA.task.id}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ solution_notes: 'phase 08 duplicate evidence A' });
    assert.ok([200, 400, 409].includes(submitAAgain.status));

    const submitB = await request(app)
      .post(`/api/v1/student/field-training/tasks/${taskB.task.id}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ solution_notes: 'phase 08 evidence B' });
    assert.equal(submitB.status, 200, submitB.body?.message || JSON.stringify(submitB.body));
    const submissionB = submitB.body.data.submission.id;
    const reviewB = await request(app)
      .patch(`/api/v1/admin/field-training/submissions/${submissionB}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ review_status: 'graded', manual_score: 82, max_score: 100 });
    assert.equal(reviewB.status, 200, reviewB.body?.message || JSON.stringify(reviewB.body));

    const afterTwo = await request(app)
      .get('/api/v1/student/field-training/competencies')
      .set('Authorization', `Bearer ${studentToken}`);
    const twoSkill = (afterTwo.body.data.skills || []).find((row) => row.skill.id === skillId);
    assert.equal(twoSkill.mandatory.level, 'PROFICIENT');
    assert.equal(twoSkill.mandatory.evidence_count, 2);
    assert.ok(twoSkill.mandatory.evidence.every((row) => row.submission_id));

    const submitOptional = await request(app)
      .post(`/api/v1/student/field-training/tasks/${optionalTask.task.id}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ solution_notes: 'phase 08 optional evidence' });
    assert.equal(submitOptional.status, 200, submitOptional.body?.message || JSON.stringify(submitOptional.body));
    const optionalSubmission = submitOptional.body.data.submission.id;
    const reviewOptional = await request(app)
      .patch(`/api/v1/admin/field-training/submissions/${optionalSubmission}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ review_status: 'graded', manual_score: 99, max_score: 100 });
    assert.equal(reviewOptional.status, 200);

    const afterOptional = await request(app)
      .get('/api/v1/student/field-training/competencies')
      .set('Authorization', `Bearer ${studentToken}`);
    const optionalSkill = (afterOptional.body.data.skills || []).find((row) => row.skill.id === skillId);
    assert.equal(optionalSkill.mandatory.percentage, 81);
    assert.equal(optionalSkill.optional.percentage, 99);
    assert.equal(optionalSkill.optional.evidence_count, 1);

    const regrade = await request(app)
      .patch(`/api/v1/admin/field-training/submissions/${submissionB}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ review_status: 'graded', manual_score: 50, max_score: 100 });
    assert.equal(regrade.status, 200, regrade.body?.message || JSON.stringify(regrade.body));
    const afterRegrade = await request(app)
      .get('/api/v1/student/field-training/competencies')
      .set('Authorization', `Bearer ${studentToken}`);
    const regraded = (afterRegrade.body.data.skills || []).find((row) => row.skill.id === skillId);
    assert.equal(regraded.mandatory.level, 'DEVELOPING');

    const revoke = await request(app)
      .patch(`/api/v1/admin/field-training/submissions/${submissionA}/review`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ review_status: 'needs_revision', instructor_feedback: 'Revoked for QA' });
    assert.equal(revoke.status, 200, revoke.body?.message || JSON.stringify(revoke.body));
    const afterRevoke = await request(app)
      .get('/api/v1/student/field-training/competencies')
      .set('Authorization', `Bearer ${studentToken}`);
    const revoked = (afterRevoke.body.data.skills || []).find((row) => row.skill.id === skillId);
    assert.equal(revoked.mandatory.evidence_count, 1);
    assert.equal(revoked.mandatory.evidence[0].submission_id, submissionB);

    const history = await request(app)
      .get(`/api/v1/instructor/field-training/competencies/students/${fixture.users.cs}/skills/${skillId}/history`)
      .set('Authorization', `Bearer ${instructorToken}`);
    assert.equal(history.status, 200, history.body?.message || JSON.stringify(history.body));
    assert.ok((history.body.data.history || []).length >= 2);
    const historical = history.body.data.history.find((row) => row.level === 'PROFICIENT' && row.evidence_scope === 'MANDATORY');
    assert.ok(historical);
    assert.equal(historical.calculation_json.evidence_count, 2);

    const otherStudent = await request(app)
      .get(`/api/v1/admin/field-training/competencies/students/${fixture.users.cs}`)
      .set('Authorization', `Bearer ${otherStudentToken}`);
    assert.ok([401, 403].includes(otherStudent.status));

    const otherAdmin = await request(app)
      .get(`/api/v1/admin/field-training/competencies/students/${fixture.users.cs}`)
      .set('Authorization', `Bearer ${otherAdminToken}`);
    assert.ok([403, 404].includes(otherAdmin.status));

    const ownOnly = await request(app)
      .get('/api/v1/student/field-training/competencies')
      .set('Authorization', `Bearer ${otherStudentToken}`);
    assert.equal(ownOnly.status, 200);
    const leaked = JSON.stringify(ownOnly.body);
    assert.equal(leaked.includes(submissionA), false);

    const savedRubric = await rubricService.saveReusableRubric(
      {
        title: 'QA phase 08 rubric',
        criteria: [
          { criterion_name: 'Accuracy', weight: 100, max_marks: 10, student_visible: true },
        ],
      },
      adminUser
    );
    createdRubricIds.push(savedRubric.rubric.rubric_id);
    const rubricTask = await ftService.createOpportunityTask(
      fixture.opportunityId,
      { title: 'QA phase 08 rubric evidence task', grading_mode: 'MANUAL', is_required: true },
      adminUser
    );
    createdTaskIds.push(rubricTask.task.id);
    await rubricService.attachRubricToTask(
      rubricTask.task.id,
      { rubric_id: savedRubric.rubric.rubric_id, criteria_published: true },
      adminUser
    );
    const criterion = savedRubric.rubric.criteria[0];
    const criterionMap = await request(app)
      .put(`/api/v1/admin/field-training/tasks/${rubricTask.task.id}/skill-mappings`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({
        skill_id: skillId,
        rubric_criterion_id: criterion.id,
        evidence_type: 'RUBRIC_CRITERION',
        evidence_weight: 1,
        minimum_result: 60,
        required_independent_assessments: 1,
      });
    assert.equal(criterionMap.status, 200, criterionMap.body?.message || JSON.stringify(criterionMap.body));

    const rubricSubmit = await request(app)
      .post(`/api/v1/student/field-training/tasks/${rubricTask.task.id}/submit`)
      .set('Authorization', `Bearer ${studentToken}`)
      .send({ solution_notes: 'phase 08 rubric evidence' });
    assert.equal(rubricSubmit.status, 200);
    const rubricSubmissionId = rubricSubmit.body.data.submission.id;
    const draftOnly = await request(app)
      .put(`/api/v1/admin/field-training/submissions/${rubricSubmissionId}/grading-draft`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scores: { [criterion.id]: { score: 9 } } });
    assert.equal(draftOnly.status, 200);
    const beforePublish = await request(app)
      .get('/api/v1/student/field-training/competencies')
      .set('Authorization', `Bearer ${studentToken}`);
    const beforeSkill = (beforePublish.body.data.skills || []).find((row) => row.skill.id === skillId);
    assert.equal(
      (beforeSkill.mandatory.evidence || []).some((row) => row.submission_id === rubricSubmissionId),
      false
    );

    const published = await request(app)
      .post(`/api/v1/admin/field-training/submissions/${rubricSubmissionId}/grading-publish`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ scores: { [criterion.id]: { score: 9 } }, instructor_feedback: 'Published rubric evidence' });
    assert.equal(published.status, 200, published.body?.message || JSON.stringify(published.body));
    const afterRubric = await request(app)
      .get('/api/v1/student/field-training/competencies')
      .set('Authorization', `Bearer ${studentToken}`);
    const rubricSkill = (afterRubric.body.data.skills || []).find((row) => row.skill.id === skillId);
    const criterionEvidence = (rubricSkill.mandatory.evidence || []).find((row) => row.submission_id === rubricSubmissionId);
    assert.ok(criterionEvidence);
    assert.equal(criterionEvidence.rubric_criterion_id, criterion.id);
    assert.equal(criterionEvidence.result_percent, 90);
  });
});
