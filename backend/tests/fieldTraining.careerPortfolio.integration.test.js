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
const pdf = require('../src/modules/fieldTraining/fieldTraining.careerPortfolio.pdf');

let fixture;
const created = { taskId: null, pendingTaskId: null, projectIds: [] };

async function login(email) {
  const res = await request(app).post('/api/v1/auth/login').send({
    email,
    password: PASSWORD,
    portalType: 'UNIVERSITY',
  });
  assert.equal(res.status, 200, res.body?.message || JSON.stringify(res.body));
  return res.body?.data?.token;
}

describe('field training career portfolio workflow', () => {
  before(async () => {
    fixture = await seed();
  });

  after(async () => {
    const studentId = fixture?.users?.cs;
    if (studentId) {
      await prisma.field_training_career_projects.deleteMany({ where: { student_id: studentId } });
      await prisma.field_training_career_portfolios.deleteMany({ where: { student_id: studentId } });
    }
    if (created.taskId) await prisma.field_training_tasks.deleteMany({ where: { id: created.taskId } });
    if (created.pendingTaskId) await prisma.field_training_tasks.deleteMany({ where: { id: created.pendingTaskId } });
    await prisma.$disconnect();
  });

  it('maps verified achievements, keeps portfolios private, and revokes share links', async () => {
    const instructorToken = await login('spec.instructor@local.test');
    const csToken = await login('spec.cs@local.test');
    const otherToken = await login('spec.other.student@local.test');
    const reviewerToken = await login('spec.reviewer@local.test');
    const instructorUser = { userId: fixture.users.instructor, roles: ['instructor'] };

    const passedTask = await ftService.createOpportunityTask(
      fixture.opportunityId,
      { title: 'QA phase 12 professional CV workshop', grading_mode: 'MANUAL', is_required: false },
      instructorUser
    );
    created.taskId = passedTask.task.id;
    const pendingTask = await ftService.createOpportunityTask(
      fixture.opportunityId,
      { title: 'QA phase 12 unpublished claim task', grading_mode: 'MANUAL', is_required: false },
      instructorUser
    );
    created.pendingTaskId = pendingTask.task.id;

    const csApp = await prisma.field_training_applications.findFirst({
      where: { opportunity_id: fixture.opportunityId, student_id: fixture.users.cs },
    });
    assert.ok(csApp);

    const passedSubmission = await prisma.field_training_task_submissions.create({
      data: {
        task_id: created.taskId,
        application_id: csApp.id,
        student_id: fixture.users.cs,
        review_status: 'approved',
        instructor_feedback: 'Approved CV structure',
        is_draft: false,
      },
    });
    await prisma.field_training_task_submissions.create({
      data: {
        task_id: created.pendingTaskId,
        application_id: csApp.id,
        student_id: fixture.users.cs,
        review_status: 'submitted',
        is_draft: false,
      },
    });

    const save = await request(app)
      .put('/api/v1/student/field-training/career-portfolio')
      .set('Authorization', `Bearer ${csToken}`)
      .send({
        professional_introduction: 'Synthetic career introduction',
        academic_background: 'Synthetic academic background',
        career_interests: 'Software engineering',
        github_url: 'https://github.com/example/student',
        selected_achievement_ids: [`assignment:${passedSubmission.id}`],
      });
    assert.equal(save.status, 200, save.body?.message || JSON.stringify(save.body));
    const titles = (save.body.data.available_achievements.passed_assignments || []).map((row) => row.title);
    assert.ok(titles.includes('QA phase 12 professional CV workshop'));
    assert.equal(titles.includes('QA phase 12 unpublished claim task'), false);
    assert.equal(save.body.data.claims.professional_introduction, 'Synthetic career introduction');
    assert.equal(save.body.data.employability_score, null);
    assert.equal(save.body.data.share_enabled, false);

    const project = await request(app)
      .post('/api/v1/student/field-training/career-portfolio/projects')
      .set('Authorization', `Bearer ${csToken}`)
      .send({
        name: 'Clinic intake showcase',
        description: 'Student project claim',
        technologies: 'React, Express',
        individual_contribution: 'Implemented the intake form',
        demonstration_url: 'https://example.test/demo',
        repository_url: 'https://github.com/example/clinic',
        verified_evidence_json: [`assignment:${passedSubmission.id}`],
      });
    assert.equal(project.status, 200, project.body?.message || JSON.stringify(project.body));
    assert.equal(project.body.data.projects[0].teammate_personal_information_hidden, true);

    const otherDenied = await request(app)
      .get('/api/v1/student/field-training/career-portfolio')
      .set('Authorization', `Bearer ${otherToken}`);
    assert.equal(otherDenied.status, 200);
    assert.notEqual(otherDenied.body.data.claims.professional_introduction, 'Synthetic career introduction');

    const unauthPdf = await request(app).get('/api/v1/student/field-training/career-portfolio/pdf');
    assert.equal(unauthPdf.status, 401);

    const html = pdf.buildCareerPortfolioHtml(save.body.data, { locale: 'en' });
    assert.match(html, /eprojecto/);
    assert.match(html, /Synthetic career introduction/);
    assert.doesNotMatch(html, /university_student_number|manual_score/);

    const share = await request(app)
      .put('/api/v1/student/field-training/career-portfolio/share')
      .set('Authorization', `Bearer ${csToken}`)
      .send({ share_enabled: true, share_sections_json: ['name', 'verified', 'projects'], allow_indexing: false });
    assert.equal(share.status, 200, share.body?.message || JSON.stringify(share.body));
    assert.equal(share.body.data.share_enabled, true);
    const token = share.body.data.share_token;
    assert.ok(token);

    const preview = await request(app)
      .get('/api/v1/student/field-training/career-portfolio/share/preview')
      .set('Authorization', `Bearer ${csToken}`);
    assert.equal(preview.status, 200);
    assert.equal(preview.body.data.university_student_number, undefined);
    assert.equal(preview.body.data.employability_score, undefined);
    assert.equal(preview.body.data.employment_guarantee, false);

    const publicView = await request(app).get(`/api/v1/public/career-portfolios/${token}`);
    assert.equal(publicView.status, 200, publicView.body?.message || JSON.stringify(publicView.body));
    assert.equal(publicView.headers['x-robots-tag'], 'noindex,nofollow');
    assert.equal(publicView.body.data.display_name != null, true);
    assert.equal(JSON.stringify(publicView.body.data).includes('Approved CV structure'), false);
    assert.equal(JSON.stringify(publicView.body.data).includes('manual_score'), false);

    const revoke = await request(app)
      .post('/api/v1/student/field-training/career-portfolio/share/revoke')
      .set('Authorization', `Bearer ${csToken}`);
    assert.equal(revoke.status, 200);
    assert.equal(revoke.body.data.share_enabled, false);
    const revoked = await request(app).get(`/api/v1/public/career-portfolios/${token}`);
    assert.equal(revoked.status, 404);

    const staff = await request(app)
      .get(`/api/v1/instructor/field-training/career-portfolio/students/${fixture.users.cs}`)
      .set('Authorization', `Bearer ${instructorToken}`);
    assert.equal(staff.status, 200, staff.body?.message || JSON.stringify(staff.body));

    const academic = await request(app)
      .get('/api/v1/academic/field-training/career-portfolio')
      .set('Authorization', `Bearer ${reviewerToken}`);
    assert.equal(academic.status, 200, academic.body?.message || JSON.stringify(academic.body));

    const otherAdminToken = await login('spec.other.admin@local.test');
    const otherAdminDenied = await request(app)
      .get(`/api/v1/admin/field-training/career-portfolio/students/${fixture.users.cs}`)
      .set('Authorization', `Bearer ${otherAdminToken}`);
    assert.equal(otherAdminDenied.status, 403);
  });
});
