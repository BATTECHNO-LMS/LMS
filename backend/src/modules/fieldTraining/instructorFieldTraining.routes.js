const express = require('express');
const { authenticate } = require('../../middlewares/auth.middleware');
const { authorizeRoles, requireOrganizationType } = require('../../middlewares/authorization.middleware');
const { validateRequest } = require('../../middlewares/validate.middleware');
const { env } = require('../../config/env');
const adminFieldTrainingController = require('./adminFieldTraining.controller');
const assignmentController = require('./fieldTraining.taskAssignment.controller');
const learningPathController = require('./fieldTraining.learningPath.controller');
const rubricController = require('./fieldTraining.rubric.controller');
const assistedEvaluationController = require('./fieldTraining.aiEvaluation.controller');
const codeAssessmentController = require('./fieldTraining.codeAssessment.controller');
const competencyController = require('./fieldTraining.competency.controller');
const analyticsController = require('./fieldTraining.analytics.controller');
const teamProjectController = require('./fieldTraining.teamProject.controller');
const integrityController = require('./fieldTraining.integrity.controller');
const workflowController = require('./fieldTraining.workflow.controller');
const {
  uuidParamSchema,
  applicationIdParamSchema,
  opportunityApplicationParamSchema,
  comprehensiveReportQuerySchema,
  listAdminQuerySchema,
  listAdminStatsQuerySchema,
  taskIdParamSchema,
  taskBodySchema,
  updateTaskBodySchema,
  sessionIdParamSchema,
  sessionBodySchema,
  updateSessionBodySchema,
  saveAttendanceBodySchema,
  openAttendanceWindowBodySchema,
  manualAttendanceBodySchema,
  markAllPresentBodySchema,
  studentIdParamSchema,
  assessmentTypeParamSchema,
  assessmentIdParamSchema,
  attemptIdParamSchema,
  gradeAttemptBodySchema,
  assessmentBodySchema,
  createAssessmentBodySchema,
  updateAssessmentBodySchema,
  expelBodySchema,
  requestExpulsionBodySchema,
  submissionIdParamSchema,
  reviewSubmissionBodySchema,
  updateApplicationHoursBodySchema,
  listApplicationsQuerySchema,
  commandCenterQuerySchema,
  logbookEntryIdParamSchema,
  logbookAttachmentIdParamSchema,
  logbookListQuerySchema,
  logbookRevisionBodySchema,
  bulkStudentReportsExportBodySchema,
  jobIdParamSchema,
} = require('./fieldTraining.validation');

const router = express.Router();
router.use(authenticate);
router.use(requireOrganizationType('UNIVERSITY'));
const reportController = require('./fieldTrainingReport.controller');
const { applicationIdParamSchema: reportApplicationIdParamSchema } = require('./fieldTrainingReport.validation');
const instructorOnly = authorizeRoles(...env.FIELD_TRAINING_INSTRUCTOR_ROLE_CODES);

const evaluationRoutes = require('./fieldTrainingEvaluation.routes');
evaluationRoutes.mountReadRoutes(router, instructorOnly);
evaluationRoutes.mountWriteRoutes(router, instructorOnly);

const recordedLectureRoutes = require('./fieldTraining.recordedLectures.routes');
recordedLectureRoutes.mountManageRoutes(router, instructorOnly);

/* -------- Static paths (must be before /:id) -------- */

router.get(
  '/reports/students/:applicationId',
  authenticate,
  instructorOnly,
  validateRequest({ params: reportApplicationIdParamSchema }),
  reportController.studentReport
);
router.get(
  '/reports/students/:applicationId/export/pdf',
  authenticate,
  instructorOnly,
  validateRequest({ params: reportApplicationIdParamSchema }),
  reportController.exportStudentPdf
);
router.get(
  '/reports/students/:applicationId/export/excel',
  authenticate,
  instructorOnly,
  validateRequest({ params: reportApplicationIdParamSchema }),
  reportController.exportStudentExcel
);

router.get(
  '/',
  authenticate,
  instructorOnly,
  validateRequest({ query: listAdminQuerySchema }),
  adminFieldTrainingController.list
);

router.get(
  '/stats',
  authenticate,
  instructorOnly,
  validateRequest({ query: listAdminStatsQuerySchema }),
  adminFieldTrainingController.stats
);

router.get(
  '/submissions/:submissionId/download-url',
  authenticate,
  instructorOnly,
  validateRequest({ params: submissionIdParamSchema }),
  adminFieldTrainingController.getSubmissionDownloadUrl
);

router.get(
  '/submissions/:submissionId/download',
  authenticate,
  instructorOnly,
  validateRequest({ params: submissionIdParamSchema }),
  adminFieldTrainingController.downloadSubmission
);

router.patch(
  '/submissions/:submissionId/review',
  authenticate,
  instructorOnly,
  validateRequest({ params: submissionIdParamSchema, body: reviewSubmissionBodySchema }),
  adminFieldTrainingController.reviewSubmission
);

router.get(
  '/tasks/:taskId/instruction-file/download-url',
  authenticate,
  instructorOnly,
  validateRequest({ params: taskIdParamSchema }),
  adminFieldTrainingController.getTaskInstructionDownloadUrl
);

router.get(
  '/tasks/:taskId/instruction-file/download',
  authenticate,
  instructorOnly,
  validateRequest({ params: taskIdParamSchema }),
  adminFieldTrainingController.downloadTaskInstruction
);

router.patch(
  '/tasks/:taskId',
  authenticate,
  instructorOnly,
  validateRequest({ params: taskIdParamSchema, body: updateTaskBodySchema }),
  adminFieldTrainingController.updateTask
);

router.delete(
  '/tasks/:taskId',
  authenticate,
  instructorOnly,
  validateRequest({ params: taskIdParamSchema }),
  adminFieldTrainingController.deleteTask
);

router.get(
  '/sessions/:sessionId/participants',
  authenticate,
  instructorOnly,
  validateRequest({ params: sessionIdParamSchema }),
  workflowController.listSessionParticipants
);

router.get(
  '/sessions/:sessionId/attendance',
  authenticate,
  instructorOnly,
  validateRequest({ params: sessionIdParamSchema }),
  workflowController.getSessionAttendance
);

router.post(
  '/sessions/:sessionId/attendance',
  authenticate,
  instructorOnly,
  validateRequest({ params: sessionIdParamSchema, body: saveAttendanceBodySchema }),
  workflowController.saveAttendance
);

router.get(
  '/sessions/:sessionId/attendance-window',
  authenticate,
  instructorOnly,
  validateRequest({ params: sessionIdParamSchema }),
  workflowController.getAttendanceWindow
);

router.post(
  '/sessions/:sessionId/attendance-window/open',
  authenticate,
  instructorOnly,
  validateRequest({ params: sessionIdParamSchema, body: openAttendanceWindowBodySchema }),
  workflowController.openAttendanceWindow
);

router.get(
  '/sessions/:sessionId/attendance-qr/live',
  authenticate,
  instructorOnly,
  validateRequest({ params: sessionIdParamSchema }),
  workflowController.getLiveQrAttendance
);

router.post(
  '/sessions/:sessionId/attendance-window/close',
  authenticate,
  instructorOnly,
  validateRequest({ params: sessionIdParamSchema }),
  workflowController.closeAttendanceWindow
);

router.post(
  '/sessions/:sessionId/attendance/finalize-absences',
  authenticate,
  instructorOnly,
  validateRequest({ params: sessionIdParamSchema }),
  workflowController.finalizeAttendanceAbsences
);

router.post(
  '/sessions/:sessionId/attendance/mark-all-present',
  authenticate,
  instructorOnly,
  validateRequest({ params: sessionIdParamSchema, body: markAllPresentBodySchema }),
  workflowController.markAllPresent
);

router.patch(
  '/sessions/:sessionId/attendance/:studentId',
  authenticate,
  instructorOnly,
  validateRequest({
    params: sessionIdParamSchema.merge(studentIdParamSchema),
    body: manualAttendanceBodySchema,
  }),
  workflowController.patchStudentAttendance
);

router.patch(
  '/sessions/:sessionId',
  authenticate,
  instructorOnly,
  validateRequest({ params: sessionIdParamSchema, body: updateSessionBodySchema }),
  workflowController.updateSession
);

router.delete(
  '/sessions/:sessionId',
  authenticate,
  instructorOnly,
  validateRequest({ params: sessionIdParamSchema }),
  workflowController.deleteSession
);

router.patch(
  '/assessments/:assessmentId',
  authenticate,
  instructorOnly,
  validateRequest({ params: assessmentIdParamSchema, body: updateAssessmentBodySchema }),
  workflowController.updateAssessment
);

router.post(
  '/assessments/:assessmentId/publish',
  authenticate,
  instructorOnly,
  validateRequest({ params: assessmentIdParamSchema }),
  workflowController.publishAssessmentById
);

router.post(
  '/assessment-attempts/:attemptId/grade',
  authenticate,
  instructorOnly,
  validateRequest({ params: attemptIdParamSchema, body: gradeAttemptBodySchema }),
  workflowController.gradeAssessmentAttempt
);

router.get(
  '/applications/:applicationId/progress',
  authenticate,
  instructorOnly,
  validateRequest({ params: applicationIdParamSchema }),
  workflowController.getApplicationProgress
);

router.get(
  '/applications/:applicationId/progress-snapshot',
  authenticate,
  instructorOnly,
  validateRequest({ params: applicationIdParamSchema }),
  workflowController.getApplicationProgressSnapshot
);

router.get(
  '/applications/:applicationId/hours',
  authenticate,
  instructorOnly,
  validateRequest({ params: applicationIdParamSchema }),
  workflowController.getApplicationHours
);

router.patch(
  '/applications/:applicationId/hours',
  authenticate,
  instructorOnly,
  validateRequest({ params: applicationIdParamSchema, body: updateApplicationHoursBodySchema }),
  workflowController.updateApplicationHours
);

router.post(
  '/applications/:applicationId/recalculate-eligibility',
  authenticate,
  instructorOnly,
  validateRequest({ params: applicationIdParamSchema }),
  workflowController.recalculateEligibility
);

router.get(
  '/applications/:applicationId/completion-letter/preview',
  authenticate,
  instructorOnly,
  validateRequest({ params: applicationIdParamSchema }),
  workflowController.previewCompletionLetterAsManager
);

router.get(
  '/applications/:applicationId/completion-letter/download',
  authenticate,
  instructorOnly,
  validateRequest({ params: applicationIdParamSchema }),
  workflowController.downloadCompletionLetterAsManager
);

router.post(
  '/applications/:applicationId/expel',
  authenticate,
  instructorOnly,
  validateRequest({ params: applicationIdParamSchema, body: expelBodySchema }),
  workflowController.expelParticipant
);

router.post(
  '/applications/:applicationId/request-expulsion',
  authenticate,
  instructorOnly,
  validateRequest({ params: applicationIdParamSchema, body: requestExpulsionBodySchema }),
  workflowController.requestExpulsion
);

/* -------- Dynamic opportunity id routes -------- */

router.post(
  '/:id/start-training',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema }),
  workflowController.startTraining
);

router.get(
  '/:id/sessions',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema }),
  workflowController.listSessions
);

router.post(
  '/:id/sessions',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema, body: sessionBodySchema }),
  workflowController.createSession
);

router.put(
  '/:id/assessments/:type',
  authenticate,
  instructorOnly,
  validateRequest({ params: assessmentTypeParamSchema, body: assessmentBodySchema }),
  workflowController.upsertAssessment
);

router.get(
  '/:id/assessments',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema }),
  workflowController.listOpportunityAssessments
);

router.post(
  '/:id/assessments',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema, body: createAssessmentBodySchema }),
  workflowController.createOpportunityAssessment
);

router.post(
  '/:id/assessments/:type/publish',
  authenticate,
  instructorOnly,
  validateRequest({ params: assessmentTypeParamSchema }),
  workflowController.publishAssessment
);

router.get(
  '/:id/overview-summary',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema }),
  adminFieldTrainingController.overviewSummary
);

router.get(
  '/:id/command-center',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema, query: commandCenterQuerySchema }),
  workflowController.getOpportunityCommandCenter
);

const logbookController = require('./fieldTraining.logbook.controller');

router.get(
  '/:id/logbook',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema, query: logbookListQuerySchema }),
  logbookController.staffList
);

router.post(
  '/logbook/:entryId/approve',
  authenticate,
  instructorOnly,
  validateRequest({ params: logbookEntryIdParamSchema }),
  logbookController.staffApprove
);

router.post(
  '/logbook/:entryId/request-revision',
  authenticate,
  instructorOnly,
  validateRequest({ params: logbookEntryIdParamSchema, body: logbookRevisionBodySchema }),
  logbookController.staffRequestRevision
);

router.get(
  '/logbook/attachments/:attachmentId/download',
  authenticate,
  instructorOnly,
  validateRequest({ params: logbookAttachmentIdParamSchema }),
  logbookController.downloadAttachment
);

router.get(
  '/applications/:applicationId/portfolio',
  authenticate,
  instructorOnly,
  validateRequest({ params: applicationIdParamSchema }),
  logbookController.getPortfolio
);

router.get(
  '/applications/:applicationId/portfolio/pdf',
  authenticate,
  instructorOnly,
  validateRequest({ params: applicationIdParamSchema }),
  logbookController.downloadPortfolioPdf
);

router.get(
  '/:id/applications/export/excel',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema, query: listApplicationsQuerySchema }),
  adminFieldTrainingController.exportApplicationsExcel
);

router.get(
  '/:id/applications',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema, query: listApplicationsQuerySchema }),
  adminFieldTrainingController.listApplications
);

router.get(
  '/:id/eligibility',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema }),
  adminFieldTrainingController.listEligibility
);

router.post(
  '/:id/reports/students/bulk-export/preview',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema, body: bulkStudentReportsExportBodySchema }),
  workflowController.previewBulkStudentReports
);

router.post(
  '/:id/reports/students/bulk-export',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema, body: bulkStudentReportsExportBodySchema }),
  workflowController.startBulkStudentReports
);

router.get(
  '/:id/reports/students/bulk-export/jobs/:jobId',
  authenticate,
  instructorOnly,
  validateRequest({ params: jobIdParamSchema }),
  workflowController.getBulkStudentReportsJob
);

router.get(
  '/:id/reports/students/bulk-export/jobs/:jobId/download',
  authenticate,
  instructorOnly,
  validateRequest({ params: jobIdParamSchema }),
  workflowController.downloadBulkStudentReportsZip
);

router.get(
  '/:id/reports/final',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema }),
  async (req, res, next) => {
    try {
      const report = await require('./fieldTraining.cohortReports.service').buildOpportunityFinalReport(
        req.user,
        req.params.id,
        req.query || {}
      );
      res.json({ success: true, data: report });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id/reports/comprehensive',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema }),
  async (req, res, next) => {
    try {
      const report = await require('./fieldTraining.cohortReports.service').buildOpportunityComprehensiveReport(
        req.user,
        req.params.id,
        req.query || {}
      );
      res.json({ success: true, data: report });
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id/reports/validation',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema }),
  async (req, res, next) => {
    try {
      const data = await require('./fieldTraining.cohortReports.service').validateOpportunityReport(
        req.user,
        req.params.id,
        req.query || {}
      );
      res.json({ success: true, data });
    } catch (err) {
      next(err);
    }
  }
);

function sendInstructorBinaryExport(res, result) {
  const filename = result.filename || 'report.bin';
  const safeAscii = String(filename).replace(/[^\x20-\x7E]/g, '_');
  res.setHeader('Content-Type', result.contentType || 'application/octet-stream');
  res.setHeader(
    'Content-Disposition',
    `attachment; filename="${safeAscii}"; filename*=UTF-8''${encodeURIComponent(filename)}`
  );
  return res.send(result.buffer);
}

router.get(
  '/:id/reports/final/pdf',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema }),
  async (req, res, next) => {
    try {
      const result = await require('./fieldTraining.cohortReports.service').exportOpportunityFinalReportPdf(
        req.user,
        req.params.id,
        req.query || {}
      );
      return sendInstructorBinaryExport(res, result);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id/reports/comprehensive/pdf',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema }),
  async (req, res, next) => {
    try {
      const result = await require('./fieldTraining.cohortReports.service').exportOpportunityComprehensiveReportPdf(
        req.user,
        req.params.id,
        req.query || {}
      );
      return sendInstructorBinaryExport(res, result);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id/reports/export/excel',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema }),
  async (req, res, next) => {
    try {
      const result = await require('./fieldTraining.cohortReports.service').exportOpportunityOfficialExcel(
        req.user,
        req.params.id,
        req.query || {}
      );
      return sendInstructorBinaryExport(res, result);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id/applications/:applicationId/comprehensive-report',
  authenticate,
  instructorOnly,
  validateRequest({
    params: opportunityApplicationParamSchema,
    query: comprehensiveReportQuerySchema,
  }),
  workflowController.getComprehensiveStudentReport
);

router.get(
  '/:id/applications/:applicationId/comprehensive-report/pdf',
  authenticate,
  instructorOnly,
  validateRequest({
    params: opportunityApplicationParamSchema,
    query: comprehensiveReportQuerySchema,
  }),
  workflowController.downloadComprehensiveStudentReportPdf
);

router.get(
  '/:id/assignment-directory',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema }),
  assignmentController.directory
);
router.get('/:id/learning-path', authenticate, instructorOnly, validateRequest({ params: uuidParamSchema }), learningPathController.getPath);
router.put('/:id/learning-path', authenticate, instructorOnly, validateRequest({ params: uuidParamSchema }), learningPathController.savePath);
router.post('/:id/learning-path/validate', authenticate, instructorOnly, validateRequest({ params: uuidParamSchema }), learningPathController.validatePath);
router.post('/:id/learning-path/publish', authenticate, instructorOnly, validateRequest({ params: uuidParamSchema }), learningPathController.publishPath);
router.post('/:id/learning-path/unpublish', authenticate, instructorOnly, validateRequest({ params: uuidParamSchema }), learningPathController.unpublishPath);
router.post('/:id/learning-path/release', authenticate, instructorOnly, validateRequest({ params: uuidParamSchema }), learningPathController.releaseItem);
router.post('/:id/learning-path/overrides', authenticate, instructorOnly, validateRequest({ params: uuidParamSchema }), learningPathController.createOverride);
router.get('/:id/learning-path/report', authenticate, instructorOnly, validateRequest({ params: uuidParamSchema }), learningPathController.report);
router.get('/rubrics', authenticate, instructorOnly, rubricController.listRubrics);
router.post('/rubrics', authenticate, instructorOnly, rubricController.saveRubric);
router.get('/tasks/:taskId/evaluation', authenticate, instructorOnly, validateRequest({ params: taskIdParamSchema }), rubricController.getTaskEvaluation);
router.put('/tasks/:taskId/evaluation/rubric', authenticate, instructorOnly, validateRequest({ params: taskIdParamSchema }), rubricController.attachRubric);
router.post('/tasks/:taskId/reference-materials', authenticate, instructorOnly, validateRequest({ params: taskIdParamSchema }), rubricController.saveReference);
router.delete('/tasks/:taskId/reference-materials/:materialId', authenticate, instructorOnly, validateRequest({ params: taskIdParamSchema }), rubricController.deleteReference);
router.get('/submissions/:submissionId/grading-workspace', authenticate, instructorOnly, validateRequest({ params: submissionIdParamSchema }), rubricController.gradingWorkspace);
router.put('/submissions/:submissionId/grading-draft', authenticate, instructorOnly, validateRequest({ params: submissionIdParamSchema }), rubricController.saveDraft);
router.post('/submissions/:submissionId/grading-publish', authenticate, instructorOnly, validateRequest({ params: submissionIdParamSchema }), rubricController.publishGrade);
router.get('/grading-modes/availability', authenticate, instructorOnly, assistedEvaluationController.getGradingAvailability);
router.get('/submissions/:submissionId/assisted-evaluation', authenticate, instructorOnly, validateRequest({ params: submissionIdParamSchema }), assistedEvaluationController.getAdminEvaluation);
router.post('/submissions/:submissionId/assisted-evaluation', authenticate, instructorOnly, validateRequest({ params: submissionIdParamSchema }), assistedEvaluationController.requestEvaluation);
router.post('/submissions/:submissionId/automated-results', authenticate, instructorOnly, validateRequest({ params: submissionIdParamSchema }), assistedEvaluationController.saveAutomatedResults);
router.post('/evaluation-jobs/:jobId/retry', authenticate, instructorOnly, assistedEvaluationController.retryJob);
router.post('/evaluation-jobs/:jobId/cancel', authenticate, instructorOnly, assistedEvaluationController.cancelJob);
router.get('/code-execution/status', authenticate, instructorOnly, codeAssessmentController.executionStatus);
router.get('/tasks/:taskId/code-assessment', authenticate, instructorOnly, validateRequest({ params: taskIdParamSchema }), codeAssessmentController.getTaskConfig);
router.put('/tasks/:taskId/code-assessment', authenticate, instructorOnly, validateRequest({ params: taskIdParamSchema }), codeAssessmentController.saveTaskConfig);
router.get('/submissions/:submissionId/code-assessment', authenticate, instructorOnly, validateRequest({ params: submissionIdParamSchema }), codeAssessmentController.getSubmissionAssessment);
router.post('/submissions/:submissionId/code-assessment/verify', authenticate, instructorOnly, validateRequest({ params: submissionIdParamSchema }), codeAssessmentController.verifyRevision);
router.post('/submissions/:submissionId/code-assessment/execute', authenticate, instructorOnly, validateRequest({ params: submissionIdParamSchema }), codeAssessmentController.requestExecution);

router.get('/skills', authenticate, instructorOnly, competencyController.listSkills);
router.get('/skills/rules', authenticate, instructorOnly, competencyController.getRules);
router.get('/tasks/:taskId/skill-mappings', authenticate, instructorOnly, validateRequest({ params: taskIdParamSchema }), competencyController.getTaskMappings);
router.put('/tasks/:taskId/skill-mappings', authenticate, instructorOnly, validateRequest({ params: taskIdParamSchema }), competencyController.saveTaskMapping);
router.post('/tasks/:taskId/skill-mappings/:mappingId/revoke', authenticate, instructorOnly, validateRequest({ params: taskIdParamSchema }), competencyController.revokeTaskMapping);
router.get('/competencies/report', authenticate, instructorOnly, competencyController.report);
router.get('/competencies/students/:studentId', authenticate, instructorOnly, competencyController.studentProfile);
router.get('/competencies/students/:studentId/skills/:skillId/evidence', authenticate, instructorOnly, competencyController.studentEvidence);
router.get('/competencies/students/:studentId/skills/:skillId/history', authenticate, instructorOnly, competencyController.studentHistory);

router.get('/task-analytics', authenticate, instructorOnly, analyticsController.getAnalytics);
router.get('/task-analytics/rules', authenticate, instructorOnly, analyticsController.getRules);
router.post('/task-analytics/warnings/evaluate', authenticate, instructorOnly, analyticsController.evaluateWarnings);
router.get('/task-analytics/warnings', authenticate, instructorOnly, analyticsController.listWarnings);
router.post('/task-analytics/warnings/notify', authenticate, instructorOnly, analyticsController.notifyWarnings);
router.post('/task-analytics/warnings/:warningId/acknowledge', authenticate, instructorOnly, analyticsController.acknowledge);
router.post('/task-analytics/warnings/:warningId/notes', authenticate, instructorOnly, analyticsController.addNote);
router.post('/task-analytics/warnings/:warningId/follow-up', authenticate, instructorOnly, analyticsController.assignFollowUp);
router.post('/task-analytics/warnings/:warningId/contact', authenticate, instructorOnly, analyticsController.contactStudent);
router.post('/task-analytics/warnings/:warningId/resolve', authenticate, instructorOnly, analyticsController.resolveWarning);
router.post('/task-analytics/warnings/:warningId/reopen', authenticate, instructorOnly, analyticsController.reopenWarning);
router.get('/team-projects/roles', authenticate, instructorOnly, teamProjectController.listRoles);
router.get('/team-projects', authenticate, instructorOnly, teamProjectController.listProjects);
router.post('/team-projects', authenticate, instructorOnly, teamProjectController.createProject);
router.post('/team-projects/:projectId/publish', authenticate, instructorOnly, teamProjectController.publishProject);
router.get('/team-projects/:projectId/workspace', authenticate, instructorOnly, teamProjectController.workspace);
router.post('/team-projects/:projectId/teams', authenticate, instructorOnly, teamProjectController.createTeam);
router.post('/team-projects/teams/:teamId/members', authenticate, instructorOnly, teamProjectController.addMember);
router.post('/team-projects/:projectId/membership', authenticate, instructorOnly, teamProjectController.moveMember);
router.post('/team-projects/:projectId/milestones', authenticate, instructorOnly, teamProjectController.addMilestone);
router.post('/team-projects/:projectId/tasks', authenticate, instructorOnly, teamProjectController.addTask);
router.patch('/team-projects/tasks/:taskId/kanban', authenticate, instructorOnly, teamProjectController.updateKanban);
router.post('/team-projects/:projectId/evaluations', authenticate, instructorOnly, teamProjectController.saveEvaluation);
router.post('/team-projects/evaluations/:evaluationId/publish', authenticate, instructorOnly, teamProjectController.publishEvaluation);
router.put('/integrity/tasks/:taskId/policy', authenticate, instructorOnly, integrityController.savePolicy);
router.get('/integrity/tasks/:taskId/policy', authenticate, instructorOnly, integrityController.getPolicy);
router.post('/integrity/submissions/:submissionId/analyze', authenticate, instructorOnly, integrityController.analyze);
router.get('/integrity/submissions/:submissionId', authenticate, instructorOnly, integrityController.staffBundle);
router.get('/integrity/cases', authenticate, instructorOnly, integrityController.listCases);
router.post('/integrity/cases', authenticate, instructorOnly, integrityController.openCase);
router.get('/integrity/cases/:caseId', authenticate, instructorOnly, integrityController.caseDetail);
router.post('/integrity/cases/:caseId/transition', authenticate, instructorOnly, integrityController.transition);
router.post('/integrity/cases/:caseId/clarification', authenticate, instructorOnly, integrityController.clarify);
router.post('/integrity/cases/:caseId/questions', authenticate, instructorOnly, integrityController.addQuestion);
router.post('/integrity/cases/:caseId/questions/generate', authenticate, instructorOnly, integrityController.generateQuestions);
router.post('/integrity/questions/:questionId/review', authenticate, instructorOnly, integrityController.reviewQuestion);
router.post('/integrity/cases/:caseId/oral', authenticate, instructorOnly, integrityController.recordOral);
const careerPortfolioController = require('./fieldTraining.careerPortfolio.controller');
router.get('/career-portfolio', authenticate, instructorOnly, careerPortfolioController.staffList);
router.get('/career-portfolio/rules', authenticate, instructorOnly, careerPortfolioController.listRules);
router.put('/career-portfolio/rules', authenticate, instructorOnly, careerPortfolioController.saveRule);
router.get('/career-portfolio/students/:studentId', authenticate, instructorOnly, careerPortfolioController.staffDetail);
router.post(
  '/:id/tasks/preview',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema }),
  assignmentController.preview
);

router.get(
  '/:id/tasks',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema }),
  adminFieldTrainingController.listTasks
);

router.post(
  '/:id/tasks',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema, body: taskBodySchema }),
  adminFieldTrainingController.createTask
);

router.get(
  '/:id/submissions',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema }),
  adminFieldTrainingController.listSubmissions
);

router.get(
  '/:id',
  authenticate,
  instructorOnly,
  validateRequest({ params: uuidParamSchema }),
  adminFieldTrainingController.getById
);

module.exports = router;
