/** Fail-closed: approve TEST_DATABASE_URL before Prisma/app load. */
require('./helpers/requireIntegrationDb');

const test = require('node:test');
const assert = require('node:assert');
const path = require('path');
const fs = require('fs');
const request = require('supertest');
const app = require('../src/app');
const { prisma } = require('../src/config/db');
const aiService = require('../src/modules/fieldTraining/fieldTraining.ai.service');
const coreAiService = require('../src/modules/ai/ai.service');
const { env } = require('../src/config/env');
const {
  canConnectDatabase,
  fieldTrainingMigrationsApplied,
  ensureIntegrationFixtures,
  bearerForUser,
  cleanupOpportunity,
  tomorrowDateOnly,
  nextWeekDateOnly,
} = require('./helpers/fieldTrainingIntegration');

let dbReady = false;
let migrationsReady = false;
let fixtures = null;

const originalFetch = global.fetch;
const originalAiProvider = process.env.AI_PROVIDER;
const originalAiKey = process.env.OPENAI_API_KEY;
const originalRunAi = aiService.runSelfEvaluationAi;
const originalIsAiConfigured = coreAiService.isAiConfigured;
const originalEnvProvider = env.AI_PROVIDER;
const originalEnvOpenAiKey = env.OPENAI_API_KEY;

test.before(async () => {
  aiService.runSelfEvaluationAi = async () => ({
    text: 'ملاحظات إيجابية على التقييم الذاتي.',
    provider: 'openai',
    model: 'integration-test',
  });
  coreAiService.isAiConfigured = () => true;
  env.AI_PROVIDER = 'openai';
  env.OPENAI_API_KEY = 'test-integration-key';

  dbReady = await canConnectDatabase();
  if (!dbReady) return;
  migrationsReady = await fieldTrainingMigrationsApplied();
  if (!migrationsReady) {
    console.warn(
      '[fieldTraining.integration] skipping: run npx prisma migrate deploy (field_training_workflow migrations)'
    );
    return;
  }
  try {
    fixtures = await ensureIntegrationFixtures();
  } catch (err) {
    dbReady = false;
    fixtures = null;
    console.warn('[fieldTraining.integration] skipping:', err.message);
  }

  process.env.AI_PROVIDER = 'openai';
  process.env.OPENAI_API_KEY = 'test-integration-key';
  global.fetch = async (url, options) => {
    const href = String(url);
    if (href.includes('openai.com')) {
      return {
        ok: true,
        text: async () => '',
        json: async () => ({
          choices: [{ message: { content: 'ملاحظات إيجابية على التقييم الذاتي.' } }],
        }),
      };
    }
    if (href.includes('example.com')) {
      return {
        ok: true,
        headers: { get: (name) => (String(name).toLowerCase() === 'content-type' ? 'text/html' : null) },
        text: async () =>
          '<html><body><p>Integration test submission content with enough readable text for extraction.</p></body></html>',
      };
    }
    return originalFetch(url, options);
  };
});

test.after(async () => {
  aiService.runSelfEvaluationAi = originalRunAi;
  coreAiService.isAiConfigured = originalIsAiConfigured;
  env.AI_PROVIDER = originalEnvProvider;
  env.OPENAI_API_KEY = originalEnvOpenAiKey;
  global.fetch = originalFetch;
  if (originalAiProvider === undefined) delete process.env.AI_PROVIDER;
  else process.env.AI_PROVIDER = originalAiProvider;
  if (originalAiKey === undefined) delete process.env.OPENAI_API_KEY;
  else process.env.OPENAI_API_KEY = originalAiKey;
  if (dbReady) await prisma.$disconnect();
});

test.describe('Field training integration', { concurrency: 1 }, () => {
  const ctx = {
    opportunityId: null,
    applicationId: null,
    preAssessmentId: null,
    postAssessmentId: null,
    sessionId: null,
    taskId: null,
    submissionId: null,
    aiMeta: null,
    otherStudentId: null,
  };

  test.after(async () => {
    if (ctx.otherStudentId) {
      try {
        await prisma.users.delete({ where: { id: ctx.otherStudentId } });
      } catch {
        // ignore
      }
    }
    if (ctx.opportunityId) {
      await cleanupOpportunity(ctx.opportunityId);
    }
  });

  test('complete workflow: opportunity through completion letter', async (t) => {
    if (!dbReady || !migrationsReady || !fixtures) {
      return t.skip(
        'Approved TEST_DATABASE_URL unavailable, migrations missing, or fixtures incomplete'
      );
    }
    const { admin, instructor, student, specialty, universitySpecialty } = fixtures;
    const title = `FT Integration ${Date.now()}`;

    const createOpp = await request(app)
      .post('/api/v1/admin/field-training')
      .set('Authorization', bearerForUser(admin))
      .send({
        title,
        specialty_id: specialty.id,
        eligibility: [
          {
            university_id: student.primary_university_id,
            university_specialty_id: universitySpecialty.id,
          },
        ],
        assigned_instructor_id: instructor.id,
        location: 'عمان',
        training_mode: 'hybrid',
        // Completion letters require 140 recorded hours; attendance alone does not write completed hours.
        required_training_hours: 140,
        description: 'وصف كامل لفرصة تدريب ميداني للاختبار التكاملي.',
        requires_pre_assessment: true,
        requires_post_assessment: true,
        requires_final_task: true,
        minimum_attendance_percentage: 50,
        minimum_post_assessment_score: 1,
        start_date: tomorrowDateOnly(),
        end_date: nextWeekDateOnly(),
        application_deadline: tomorrowDateOnly(),
      });
    assert.strictEqual(createOpp.status, 201, JSON.stringify(createOpp.body));
    ctx.opportunityId = createOpp.body.data.opportunity.id;

    const publishOpp = await request(app)
      .post(`/api/v1/admin/field-training/${ctx.opportunityId}/publish`)
      .set('Authorization', bearerForUser(admin));
    assert.strictEqual(publishOpp.status, 200);

    const listOpp = await request(app)
      .get('/api/v1/student/field-training')
      .set('Authorization', bearerForUser(student));
    assert.ok((listOpp.body.data.opportunities || []).some((o) => o.id === ctx.opportunityId));

    const applyRes = await request(app)
      .post(`/api/v1/student/field-training/${ctx.opportunityId}/apply`)
      .set('Authorization', bearerForUser(student))
      .send({ student_message: 'أرغب بالانضمام' });
    assert.strictEqual(applyRes.status, 201);
    ctx.applicationId = applyRes.body.data.application.id;

    const approveRes = await request(app)
      .patch(`/api/v1/admin/field-training/applications/${ctx.applicationId}/status`)
      .set('Authorization', bearerForUser(admin))
      .send({ status: 'approved' });
    assert.strictEqual(approveRes.body.data.application.training_status, 'pre_assessment_pending');

    const progressRes = await request(app)
      .get(`/api/v1/student/field-training/${ctx.opportunityId}/progress`)
      .set('Authorization', bearerForUser(student));
    assert.strictEqual(progressRes.body.data.progress.next_action.key, 'complete_pre_assessment');

    const preCreate = await request(app)
      .post(`/api/v1/admin/field-training/${ctx.opportunityId}/assessments`)
      .set('Authorization', bearerForUser(admin))
      .send({
        type: 'pre',
        title: 'التقييم القبلي',
        closes_at: nextWeekDateOnly() + 'T23:59:00+03:00',
        questions: [
          {
            question_text: 'سؤال 1',
            question_type: 'true_false',
            correct_answer: true,
            points: 1,
          },
        ],
      });
    assert.strictEqual(preCreate.status, 201);
    ctx.preAssessmentId = preCreate.body.data.assessment.id;

    const prePublish = await request(app)
      .post(`/api/v1/admin/field-training/assessments/${ctx.preAssessmentId}/publish`)
      .set('Authorization', bearerForUser(admin));
    assert.strictEqual(prePublish.status, 200, JSON.stringify(prePublish.body));

    const preQ = await prisma.field_training_assessment_questions.findFirst({
      where: { assessment_id: ctx.preAssessmentId },
    });
    const preSubmit = await request(app)
      .post(`/api/v1/student/field-training/assessments/${ctx.preAssessmentId}/submit`)
      .set('Authorization', bearerForUser(student))
      .send({ answers: { [preQ.id]: true } });
    assert.strictEqual(preSubmit.status, 200);

    const startRes = await request(app)
      .post(`/api/v1/instructor/field-training/${ctx.opportunityId}/start-training`)
      .set('Authorization', bearerForUser(instructor));
    assert.strictEqual(startRes.status, 200);

    const sessionRes = await request(app)
      .post(`/api/v1/instructor/field-training/${ctx.opportunityId}/sessions`)
      .set('Authorization', bearerForUser(instructor))
      .send({
        title: 'جلسة افتتاحية',
        session_date: tomorrowDateOnly(),
        start_time: '10:00',
        end_time: '11:00',
        zoom_link: 'https://zoom.us/j/123456789',
        is_required: true,
      });
    assert.strictEqual(sessionRes.status, 201);
    ctx.sessionId = sessionRes.body.data.session.id;

    const attendanceRes = await request(app)
      .post(`/api/v1/instructor/field-training/sessions/${ctx.sessionId}/attendance`)
      .set('Authorization', bearerForUser(instructor))
      .send({
        records: [
          {
            applicationId: ctx.applicationId,
            studentId: student.id,
            status: 'present',
            manual_reason: 'تسجيل حضور للاختبار التكاملي',
          },
        ],
      });
    assert.strictEqual(attendanceRes.status, 200, JSON.stringify(attendanceRes.body));

    const taskRes = await request(app)
      .post(`/api/v1/instructor/field-training/${ctx.opportunityId}/tasks`)
      .set('Authorization', bearerForUser(instructor))
      .send({
        title: 'مهمة نهائية',
        requires_ai_self_evaluation: true,
        is_final_task: true,
        ai_self_evaluation_prompt: 'قيّم أداء الطالب.',
      });
    assert.strictEqual(taskRes.status, 201);
    ctx.taskId = taskRes.body.data.task.id;

    const aiRes = await request(app)
      .post(`/api/v1/student/field-training/tasks/${ctx.taskId}/ai-self-evaluate`)
      .set('Authorization', bearerForUser(student))
      .send({
        studentInput: 'أنجزت المهمة وفق المتطلبات المذكورة في الوصف.',
        projectUrl: 'https://example.com/ft-integration-submission',
      });
    assert.strictEqual(aiRes.status, 200, JSON.stringify(aiRes.body));
    const aiData = aiRes.body.data;
    ctx.aiMeta = {
      ai_response: aiData.ai_response,
      ai_prompt_used: aiData.ai_prompt_used,
      ai_model_provider: aiData.ai_model_provider,
      ai_model_name: aiData.ai_model_name,
      ai_raw_response: aiData.ai_response,
      file_extraction_status: aiData.file_extraction_status,
      url_extraction_status: aiData.url_extraction_status,
      url_extracted_text: aiData.url_extracted_text,
      file_extracted_text: aiData.file_extracted_text,
      evaluated_at: aiData.evaluated_at,
    };

    const tmpFile = path.join(__dirname, 'fixtures', 'ft-task.pdf');
    fs.mkdirSync(path.dirname(tmpFile), { recursive: true });
    fs.writeFileSync(tmpFile, '%PDF-1.4 integration test');

    const submitRes = await request(app)
      .post(`/api/v1/student/field-training/tasks/${ctx.taskId}/submit`)
      .set('Authorization', bearerForUser(student))
      .field('student_self_evaluation_input', 'أنجزت المهمة وفق المتطلبات المذكورة في الوصف.')
      .field('ai_response_inserted_text', ctx.aiMeta.ai_response)
      .field('ai_raw_response', ctx.aiMeta.ai_raw_response)
      .field('ai_prompt_used', ctx.aiMeta.ai_prompt_used || '')
      .field('ai_model_provider', ctx.aiMeta.ai_model_provider || '')
      .field('ai_model_name', ctx.aiMeta.ai_model_name || '')
      .field('file_extraction_status', ctx.aiMeta.file_extraction_status || 'skipped')
      .field('url_extraction_status', ctx.aiMeta.url_extraction_status || 'ok')
      .field('url_extracted_text', ctx.aiMeta.url_extracted_text || 'readable')
      .field('ai_evaluated_at', ctx.aiMeta.evaluated_at || new Date().toISOString())
      .field('project_url', 'https://example.com/ft-integration-submission')
      .attach('file', tmpFile, { contentType: 'application/pdf' });
    assert.strictEqual(submitRes.status, 200, JSON.stringify(submitRes.body));
    ctx.submissionId = submitRes.body.data.submission.id;

    const notif = await prisma.notifications.findFirst({
      where: { user_id: instructor.id, title: 'تسليم مهمة جديد' },
      orderBy: { created_at: 'desc' },
    });
    assert.ok(notif, 'expected instructor notification after task submission');

    await request(app)
      .patch(`/api/v1/instructor/field-training/submissions/${ctx.submissionId}/review`)
      .set('Authorization', bearerForUser(instructor))
      .send({ review_status: 'approved' });

    const postCreate = await request(app)
      .post(`/api/v1/admin/field-training/${ctx.opportunityId}/assessments`)
      .set('Authorization', bearerForUser(admin))
      .send({
        type: 'post',
        title: 'التقييم البعدي',
        closes_at: nextWeekDateOnly() + 'T23:59:00+03:00',
        questions: [
          {
            question_text: 'سؤال بعدي',
            question_type: 'true_false',
            correct_answer: true,
            points: 1,
          },
        ],
      });
    assert.strictEqual(postCreate.status, 201, JSON.stringify(postCreate.body));
    ctx.postAssessmentId = postCreate.body.data.assessment.id;
    const postPublish = await request(app)
      .post(`/api/v1/admin/field-training/assessments/${ctx.postAssessmentId}/publish`)
      .set('Authorization', bearerForUser(admin));
    assert.strictEqual(postPublish.status, 200, JSON.stringify(postPublish.body));

    const postQ = await prisma.field_training_assessment_questions.findFirst({
      where: { assessment_id: ctx.postAssessmentId },
    });
    await request(app)
      .post(`/api/v1/student/field-training/assessments/${ctx.postAssessmentId}/submit`)
      .set('Authorization', bearerForUser(student))
      .send({ answers: { [postQ.id]: true } });

    // Attendance percentage and completed hours are separate gates.
    // One attended hour must be recorded explicitly before eligibility.
    const hoursRes = await request(app)
      .patch(`/api/v1/admin/field-training/applications/${ctx.applicationId}/hours`)
      .set('Authorization', bearerForUser(admin))
      .send({ completed_hours: 140, note: 'ساعات مكتملة وفق الحد الأدنى لكتاب الإنهاء' });
    assert.strictEqual(hoursRes.status, 200, JSON.stringify(hoursRes.body));

    const ratingRes = await request(app)
      .post(`/api/v1/admin/field-training/applications/${ctx.applicationId}/supervisor-ratings`)
      .set('Authorization', bearerForUser(admin))
      .send({
        thinking_and_initiative: 5,
        problem_solving: 5,
        teamwork: 5,
        professional_conduct: 5,
        supervisor_cooperation: 5,
        rules_compliance: 5,
        notes: 'تقييم مهني مكتمل للاختبار التكاملي',
        source: 'MANUAL_AUTHORIZED_EVALUATION',
      });
    assert.strictEqual(ratingRes.status, 201, JSON.stringify(ratingRes.body));

    const appRow = await prisma.field_training_applications.findUnique({
      where: { id: ctx.applicationId },
    });
    assert.strictEqual(
      appRow.completion_eligibility_status,
      'eligible',
      JSON.stringify(appRow.eligibility_reason)
    );

    const letterRes = await request(app)
      .post(`/api/v1/admin/field-training/applications/${ctx.applicationId}/issue-completion-letter`)
      .set('Authorization', bearerForUser(admin));
    assert.strictEqual(letterRes.status, 201, JSON.stringify(letterRes.body));

    const dl = await request(app)
      .get(`/api/v1/student/field-training/completion-letters/${ctx.applicationId}/download`)
      .set('Authorization', bearerForUser(student));
    assert.strictEqual(dl.status, 200);
    assert.ok(dl.headers['content-type']?.includes('pdf'));
  });

  test('expelled student cannot access tasks or completion letter', async (t) => {
    if (!dbReady || !migrationsReady || !fixtures) {
      return t.skip(
        'Approved TEST_DATABASE_URL unavailable, migrations missing, or fixtures incomplete'
      );
    }
    if (!ctx.applicationId) return t.skip('workflow test did not complete');
    const { admin, student } = fixtures;

    await request(app)
      .post(`/api/v1/admin/field-training/applications/${ctx.applicationId}/expel`)
      .set('Authorization', bearerForUser(admin))
      .send({ reason: 'اختبار الاستبعاد', notifyStudent: false });

    const tasksRes = await request(app)
      .get(`/api/v1/student/field-training/${ctx.opportunityId}/tasks`)
      .set('Authorization', bearerForUser(student));
    assert.strictEqual(tasksRes.status, 403);

    const letterRes = await request(app)
      .get(`/api/v1/student/field-training/completion-letters/${ctx.applicationId}/download`)
      .set('Authorization', bearerForUser(student));
    // Expelled students are denied. The completion-letter gate reports the
    // application state as no longer valid (409) rather than a generic 403.
    assert.strictEqual(letterRes.status, 409, JSON.stringify(letterRes.body));
    assert.equal(letterRes.body.code, 'COMPLETION_LETTER_NOT_CURRENTLY_VALID');
  });

  test('student cannot download another student submission', async (t) => {
    if (!dbReady || !migrationsReady || !fixtures) {
      return t.skip(
        'Approved TEST_DATABASE_URL unavailable, migrations missing, or fixtures incomplete'
      );
    }
    if (!ctx.submissionId) return t.skip('workflow test did not complete');
    const { specialty } = fixtures;
    const other = await prisma.users.create({
      data: {
        email: `ft-other-${Date.now()}@batuni.edu`,
        full_name: 'Other Student',
        password_hash: 'x',
        status: 'active',
        primary_university_id: fixtures.admin.primary_university_id,
        specialty_id: specialty.id,
      },
    });
    ctx.otherStudentId = other.id;
    const studentRole = await prisma.roles.findFirst({ where: { code: 'student' } });
    await prisma.user_roles.create({ data: { user_id: other.id, role_id: studentRole.id } });

    const res = await request(app)
      .get(`/api/v1/student/field-training/submissions/${ctx.submissionId}/download`)
      .set('Authorization', bearerForUser(other));
    assert.strictEqual(res.status, 403);
  });

  test('field training reports: university dashboard and student report', async (t) => {
    if (!dbReady || !migrationsReady || !fixtures || !ctx.applicationId) {
      return t.skip(
        'Approved TEST_DATABASE_URL unavailable, migrations missing, or workflow incomplete'
      );
    }
    const { admin, student } = fixtures;
    const uniId = student.primary_university_id;

    const dashRes = await request(app)
      .get('/api/v1/reports/field-training/dashboard')
      .query({ university_id: uniId })
      .set('Authorization', bearerForUser(admin));
    assert.strictEqual(dashRes.status, 200);
    assert.ok(dashRes.body.data.summary);
    assert.strictEqual(dashRes.body.data.university_id, uniId);

    const uniRes = await request(app)
      .get('/api/v1/reports/field-training/university')
      .query({ university_id: uniId })
      .set('Authorization', bearerForUser(admin));
    assert.strictEqual(uniRes.status, 200);
    assert.strictEqual(uniRes.body.data.report_title, 'التقرير الشامل للتدريب الميداني للجامعة');

    const studentRes = await request(app)
      .get(`/api/v1/reports/field-training/applications/${ctx.applicationId}`)
      .set('Authorization', bearerForUser(admin));
    assert.strictEqual(studentRes.status, 200);
    assert.strictEqual(studentRes.body.data.report_title, 'التقرير الفردي للتدريب الميداني للطالب');
    assert.ok(studentRes.body.data.student);
    assert.ok(Array.isArray(studentRes.body.data.timeline));
  });

  test('field training reports: global, admin routes, and academic scoping', async (t) => {
    if (!dbReady || !migrationsReady || !fixtures || !ctx.applicationId) {
      return t.skip(
        'Approved TEST_DATABASE_URL unavailable, migrations missing, or workflow incomplete'
      );
    }
    const { admin, instructor, student } = fixtures;
    const uniId = student.primary_university_id;

    const globalRes = await request(app)
      .get('/api/v1/admin/field-training/reports/global')
      .set('Authorization', bearerForUser(admin));
    assert.strictEqual(globalRes.status, 200);
    assert.strictEqual(globalRes.body.data.report_title, 'التقرير الشامل للتدريب الميداني');
    assert.ok(globalRes.body.data.summary);
    assert.ok(Array.isArray(globalRes.body.data.university_comparison));

    const globalExcel = await request(app)
      .get('/api/v1/admin/field-training/reports/global/export/excel')
      .set('Authorization', bearerForUser(admin));
    assert.strictEqual(globalExcel.status, 200);
    assert.ok(globalExcel.headers['content-type']?.includes('spreadsheet'));

    const forbiddenGlobal = await request(app)
      .get('/api/v1/admin/field-training/reports/global')
      .set('Authorization', bearerForUser(instructor));
    assert.strictEqual(forbiddenGlobal.status, 403);

    const adminUniRes = await request(app)
      .get('/api/v1/admin/field-training/reports/university')
      .query({ university_id: uniId })
      .set('Authorization', bearerForUser(admin));
    assert.strictEqual(adminUniRes.status, 200);
    assert.strictEqual(adminUniRes.body.data.report_title, 'التقرير الشامل للتدريب الميداني للجامعة');

    const adminStudentRes = await request(app)
      .get(`/api/v1/admin/field-training/reports/students/${ctx.applicationId}`)
      .set('Authorization', bearerForUser(admin));
    assert.strictEqual(adminStudentRes.status, 200);

    const reviewer = await prisma.users.findUnique({ where: { email: 'reviewer@batuni.edu' } });
    if (!reviewer) return t.skip('reviewer@batuni.edu missing from seed');
    const reviewerRoles = await prisma.user_roles.findMany({ where: { user_id: reviewer.id } });
    const roleRows = reviewerRoles.length
      ? await prisma.roles.findMany({ where: { id: { in: reviewerRoles.map((r) => r.role_id) } } })
      : [];
    const reviewerUser = {
      ...reviewer,
      roleCodes: roleRows.map((r) => r.code),
    };

    const academicUniRes = await request(app)
      .get('/api/v1/academic/field-training/reports/university')
      .set('Authorization', bearerForUser(reviewerUser));
    assert.strictEqual(academicUniRes.status, 200);
    assert.strictEqual(academicUniRes.body.data.university?.id, reviewer.primary_university_id);

    const crossUniRes = await request(app)
      .get('/api/v1/academic/field-training/reports/university')
      .query({ university_id: '00000000-0000-4000-8000-000000000001' })
      .set('Authorization', bearerForUser(reviewerUser));
    assert.strictEqual(crossUniRes.status, 403);

    const analyticsRes = await request(app)
      .get('/api/v1/analytics/field-training')
      .set('Authorization', bearerForUser(admin));
    assert.strictEqual(analyticsRes.status, 200);
    assert.ok(analyticsRes.body.data.field_training?.eligibility_metrics);
  });

  test('student visibility, apply guards, and report access control', async (t) => {
    if (!dbReady || !migrationsReady || !fixtures) {
      return t.skip(
        'Approved TEST_DATABASE_URL unavailable, migrations missing, or fixtures incomplete'
      );
    }
    const { admin, student, specialty, universitySpecialty } = fixtures;

    const createRes = await request(app)
      .post('/api/v1/admin/field-training')
      .set('Authorization', bearerForUser(admin))
      .send({
        title: `FT Eligibility Guard ${Date.now()}`,
        specialty_id: specialty.id,
        eligibility: [
          {
            university_id: student.primary_university_id,
            university_specialty_id: universitySpecialty.id,
          },
        ],
        location: 'عمان',
        training_mode: 'remote',
        required_training_hours: 160,
        description: 'فرصة لاختبار أهلية الطالب والتقارير.',
      });
    assert.strictEqual(createRes.status, 201);
    const eligibleOppId = createRes.body.data.opportunity.id;

    const otherSpecialty = await prisma.university_specialties.findFirst({
      where: {
        university_id: student.primary_university_id,
        status: 'active',
        NOT: { id: universitySpecialty.id },
      },
    });

    let restrictedOppId = null;
    if (otherSpecialty) {
      const restrictedRes = await request(app)
        .post('/api/v1/admin/field-training')
        .set('Authorization', bearerForUser(admin))
        .send({
          title: `FT Other Specialty ${Date.now()}`,
          specialty_id: specialty.id,
          eligibility: [
            {
              university_id: student.primary_university_id,
              university_specialty_id: otherSpecialty.id,
            },
          ],
          location: 'عمان',
          training_mode: 'remote',
          required_training_hours: 120,
          description: 'فرصة لتخصص مختلف في نفس الجامعة.',
        });
      assert.strictEqual(restrictedRes.status, 201);
      restrictedOppId = restrictedRes.body.data.opportunity.id;
      await request(app)
        .post(`/api/v1/admin/field-training/${restrictedOppId}/publish`)
        .set('Authorization', bearerForUser(admin));
    }

    await request(app)
      .post(`/api/v1/admin/field-training/${eligibleOppId}/publish`)
      .set('Authorization', bearerForUser(admin));

    const listRes = await request(app)
      .get('/api/v1/student/field-training')
      .set('Authorization', bearerForUser(student));
    assert.strictEqual(listRes.status, 200);
    const listedIds = (listRes.body.data.opportunities || []).map((row) => row.id);
    assert.ok(listedIds.includes(eligibleOppId));
    if (restrictedOppId) {
      assert.ok(!listedIds.includes(restrictedOppId));
      const detailForbidden = await request(app)
        .get(`/api/v1/student/field-training/${restrictedOppId}`)
        .set('Authorization', bearerForUser(student));
      assert.strictEqual(detailForbidden.status, 403);
      const applyForbidden = await request(app)
        .post(`/api/v1/student/field-training/${restrictedOppId}/apply`)
        .set('Authorization', bearerForUser(student))
        .send({ student_message: 'محاولة غير مصرح بها' });
      assert.strictEqual(applyForbidden.status, 403);
    }

    const dashboardForbidden = await request(app)
      .get('/api/v1/admin/field-training/reports')
      .query({ university_id: student.primary_university_id })
      .set('Authorization', bearerForUser(student));
    assert.strictEqual(dashboardForbidden.status, 403);

    const incompleteStudent = await prisma.users.create({
      data: {
        email: `ft-incomplete-${Date.now()}@batuni.edu`,
        full_name: 'Incomplete Student',
        password_hash: 'x',
        status: 'active',
        primary_university_id: student.primary_university_id,
        university_specialty_id: null,
      },
    });
    const studentRole = await prisma.roles.findFirst({ where: { code: 'student' } });
    await prisma.user_roles.create({ data: { user_id: incompleteStudent.id, role_id: studentRole.id } });
    const incompleteUser = { ...incompleteStudent, roleCodes: ['student'] };

    try {
      const incompleteList = await request(app)
        .get('/api/v1/student/field-training')
        .set('Authorization', bearerForUser(incompleteUser));
      assert.strictEqual(incompleteList.status, 200);
      assert.strictEqual(incompleteList.body.data.profile_incomplete, true);
      assert.strictEqual((incompleteList.body.data.opportunities || []).length, 0);
    } finally {
      await prisma.user_roles.deleteMany({ where: { user_id: incompleteStudent.id } });
      await prisma.users.delete({ where: { id: incompleteStudent.id } });
      if (restrictedOppId) await cleanupOpportunity(restrictedOppId);
      await cleanupOpportunity(eligibleOppId);
    }
  });

  test('instructor cannot manage unassigned training opportunity', async (t) => {
    if (!dbReady || !migrationsReady || !fixtures) {
      return t.skip(
        'Approved TEST_DATABASE_URL unavailable, migrations missing, or fixtures incomplete'
      );
    }
    const { instructor, specialty, admin, student, universitySpecialty } = fixtures;
    const createRes = await request(app)
      .post('/api/v1/admin/field-training')
      .set('Authorization', bearerForUser(admin))
      .send({
        title: `FT Unassigned ${Date.now()}`,
        specialty_id: specialty.id,
        eligibility: [
          {
            university_id: student.primary_university_id,
            university_specialty_id: universitySpecialty.id,
          },
        ],
        location: 'عمان',
        training_mode: 'remote',
        required_training_hours: 80,
        description: 'فرصة بدون مدرب معين للاختبار الأمني.',
      });
    assert.strictEqual(createRes.status, 201);
    const unassignedId = createRes.body.data.opportunity.id;

    try {
      const res = await request(app)
        .post(`/api/v1/instructor/field-training/${unassignedId}/sessions`)
        .set('Authorization', bearerForUser(instructor))
        .send({
          title: 'جلسة',
          session_date: tomorrowDateOnly(),
          start_time: '09:00',
          end_time: '10:00',
        });
      assert.strictEqual(res.status, 403);
    } finally {
      await cleanupOpportunity(unassignedId);
    }
  });
});
