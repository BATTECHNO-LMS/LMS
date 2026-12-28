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
const lettersController = require('./fieldTraining.lettersAndSupervisors.controller');
const {
  uuidParamSchema,
  applicationIdParamSchema,
  opportunityApplicationParamSchema,
  comprehensiveReportQuerySchema,
  submissionIdParamSchema,
  listAdminQuerySchema,
  listAdminStatsQuerySchema,
  listApplicationsQuerySchema,
  commandCenterQuerySchema,
  logbookEntryIdParamSchema,
  logbookAttachmentIdParamSchema,
  logbookListQuerySchema,
  logbookRevisionBodySchema,
  opportunityBodySchema,
  updateOpportunityBodySchema,
  reviewApplicationBodySchema,
  taskIdParamSchema,
  taskBodySchema,
  updateTaskBodySchema,
  sessionIdParamSchema,
  sessionBodySchema,
  updateSessionBodySchema,
  saveAttendanceBodySchema,
  openAttendanceWindowBodySchema,
  interventionOpenBodySchema,
  interventionFollowUpBodySchema,
  interventionAssignBodySchema,
  interventionResolveBodySchema,
  externalSupervisorAssignBodySchema,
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
  reviewSubmissionBodySchema,
  updateApplicationHoursBodySchema,
  listCompletionLettersQuerySchema,
  bulkIssueBodySchema,
  bulkStudentReportsExportBodySchema,
  jobIdParamSchema,
  applySupervisorImportBodySchema,
  resolveSupervisorImportBodySchema,
} = require('./fieldTraining.validation');

const router = express.Router();
router.use(authenticate);
router.use(requireOrganizationType('UNIVERSITY'));
/** Admin FT portal only — instructors use `/instructor/field-training`. */
const fieldTrainingStaff = authorizeRoles(
  ...env.FIELD_TRAINING_ADMIN_ROLE_CODES,
  ...env.FIELD_TRAINING_MANAGE_ROLE_CODES
);

router.use('/reports', require('./adminFieldTrainingReports.routes'));

const evaluationRoutes = require('./fieldTrainingEvaluation.routes');
evaluationRoutes.mountReadRoutes(router, fieldTrainingStaff);
evaluationRoutes.mountWriteRoutes(router, fieldTrainingStaff);

const recordedLectureRoutes = require('./fieldTraining.recordedLectures.routes');
recordedLectureRoutes.mountManageRoutes(router, fieldTrainingStaff);

/* -------- Static paths (must be before /:id) -------- */

router.get(
  '/eligibility-catalog',
  authenticate,
  fieldTrainingStaff,
  adminFieldTrainingController.eligibilityCatalog
);

router.get(
  '/instructors',
  authenticate,
  fieldTrainingStaff,
  workflowController.listInstructors
);

router.get('/task-templates', authenticate, fieldTrainingStaff, assignmentController.listTemplates);
router.post('/task-templates', authenticate, fieldTrainingStaff, assignmentController.createTemplate);
router.get('/task-templates/:templateId', authenticate, fieldTrainingStaff, assignmentController.getTemplate);
router.patch('/task-templates/:templateId', authenticate, fieldTrainingStaff, assignmentController.updateTemplate);
router.post('/task-templates/:templateId/duplicate', authenticate, fieldTrainingStaff, assignmentController.duplicateTemplate);
router.get('/task-library/categories', authenticate, fieldTrainingStaff, assignmentController.listCategories);
router.post('/task-library/categories', authenticate, fieldTrainingStaff, assignmentController.saveCategory);
router.get('/pathways', authenticate, fieldTrainingStaff, assignmentController.listPathways);
router.post('/pathways', authenticate, fieldTrainingStaff, assignmentController.createPathway);
router.patch('/pathways/:pathwayId', authenticate, fieldTrainingStaff, assignmentController.updatePathway);
router.get('/specialization-groups', authenticate, fieldTrainingStaff, assignmentController.listGroups);
router.post('/specialization-groups', authenticate, fieldTrainingStaff, assignmentController.saveGroup);
router.post('/specialization-groups/members', authenticate, fieldTrainingStaff, assignmentController.mapMember);

router.get('/:id/learning-path', authenticate, fieldTrainingStaff, validateRequest({ params: uuidParamSchema }), learningPathController.getPath);
router.put('/:id/learning-path', authenticate, fieldTrainingStaff, validateRequest({ params: uuidParamSchema }), learningPathController.savePath);
router.post('/:id/learning-path/validate', authenticate, fieldTrainingStaff, validateRequest({ params: uuidParamSchema }), learningPathController.validatePath);
router.post('/:id/learning-path/publish', authenticate, fieldTrainingStaff, validateRequest({ params: uuidParamSchema }), learningPathController.publishPath);
router.post('/:id/learning-path/unpublish', authenticate, fieldTrainingStaff, validateRequest({ params: uuidParamSchema }), learningPathController.unpublishPath);
router.post('/:id/learning-path/release', authenticate, fieldTrainingStaff, validateRequest({ params: uuidParamSchema }), learningPathController.releaseItem);
router.post('/:id/learning-path/overrides', authenticate, fieldTrainingStaff, validateRequest({ params: uuidParamSchema }), learningPathController.createOverride);
router.get('/:id/learning-path/report', authenticate, fieldTrainingStaff, validateRequest({ params: uuidParamSchema }), learningPathController.report);

router.get('/rubrics', authenticate, fieldTrainingStaff, rubricController.listRubrics);
router.post('/rubrics', authenticate, fieldTrainingStaff, rubricController.saveRubric);
router.get('/tasks/:taskId/evaluation', authenticate, fieldTrainingStaff, validateRequest({ params: taskIdParamSchema }), rubricController.getTaskEvaluation);
router.put('/tasks/:taskId/evaluation/rubric', authenticate, fieldTrainingStaff, validateRequest({ params: taskIdParamSchema }), rubricController.attachRubric);
router.post('/tasks/:taskId/reference-materials', authenticate, fieldTrainingStaff, validateRequest({ params: taskIdParamSchema }), rubricController.saveReference);
router.delete('/tasks/:taskId/reference-materials/:materialId', authenticate, fieldTrainingStaff, validateRequest({ params: taskIdParamSchema }), rubricController.deleteReference);
router.get('/submissions/:submissionId/grading-workspace', authenticate, fieldTrainingStaff, validateRequest({ params: submissionIdParamSchema }), rubricController.gradingWorkspace);
router.put('/submissions/:submissionId/grading-draft', authenticate, fieldTrainingStaff, validateRequest({ params: submissionIdParamSchema }), rubricController.saveDraft);
router.post('/submissions/:submissionId/grading-publish', authenticate, fieldTrainingStaff, validateRequest({ params: submissionIdParamSchema }), rubricController.publishGrade);
router.get('/grading-modes/availability', authenticate, fieldTrainingStaff, assistedEvaluationController.getGradingAvailability);
router.get('/evaluation-usage/summary', authenticate, authorizeRoles(env.SUPER_ADMIN_ROLE_CODE), assistedEvaluationController.getUsageSummary);
router.get('/submissions/:submissionId/assisted-evaluation', authenticate, fieldTrainingStaff, validateRequest({ params: submissionIdParamSchema }), assistedEvaluationController.getAdminEvaluation);
router.post('/submissions/:submissionId/assisted-evaluation', authenticate, fieldTrainingStaff, validateRequest({ params: submissionIdParamSchema }), assistedEvaluationController.requestEvaluation);
router.post('/submissions/:submissionId/automated-results', authenticate, fieldTrainingStaff, validateRequest({ params: submissionIdParamSchema }), assistedEvaluationController.saveAutomatedResults);
router.post('/evaluation-jobs/:jobId/retry', authenticate, fieldTrainingStaff, assistedEvaluationController.retryJob);
router.post('/evaluation-jobs/:jobId/cancel', authenticate, fieldTrainingStaff, assistedEvaluationController.cancelJob);
router.get('/code-execution/status', authenticate, fieldTrainingStaff, codeAssessmentController.executionStatus);
router.get('/tasks/:taskId/code-assessment', authenticate, fieldTrainingStaff, validateRequest({ params: taskIdParamSchema }), codeAssessmentController.getTaskConfig);
router.put('/tasks/:taskId/code-assessment', authenticate, fieldTrainingStaff, validateRequest({ params: taskIdParamSchema }), codeAssessmentController.saveTaskConfig);
router.get('/submissions/:submissionId/code-assessment', authenticate, fieldTrainingStaff, validateRequest({ params: submissionIdParamSchema }), codeAssessmentController.getSubmissionAssessment);
router.post('/submissions/:submissionId/code-assessment/verify', authenticate, fieldTrainingStaff, validateRequest({ params: submissionIdParamSchema }), codeAssessmentController.verifyRevision);
router.post('/submissions/:submissionId/code-assessment/execute', authenticate, fieldTrainingStaff, validateRequest({ params: submissionIdParamSchema }), codeAssessmentController.requestExecution);

router.get('/skills', authenticate, fieldTrainingStaff, competencyController.listSkills);
router.get('/skills/options', authenticate, fieldTrainingStaff, competencyController.catalogOptions);
router.post('/skills', authenticate, fieldTrainingStaff, competencyController.createSkill);
router.get('/skills/rules', authenticate, fieldTrainingStaff, competencyController.getRules);
router.put('/skills/rules', authenticate, fieldTrainingStaff, competencyController.saveRules);
router.patch('/skills/:skillId', authenticate, fieldTrainingStaff, competencyController.updateSkill);
router.post('/skills/:skillId/archive', authenticate, fieldTrainingStaff, competencyController.archiveSkill);
router.get('/tasks/:taskId/skill-mappings', authenticate, fieldTrainingStaff, validateRequest({ params: taskIdParamSchema }), competencyController.getTaskMappings);
router.put('/tasks/:taskId/skill-mappings', authenticate, fieldTrainingStaff, validateRequest({ params: taskIdParamSchema }), competencyController.saveTaskMapping);
router.post('/tasks/:taskId/skill-mappings/:mappingId/revoke', authenticate, fieldTrainingStaff, validateRequest({ params: taskIdParamSchema }), competencyController.revokeTaskMapping);
router.get('/competencies/report', authenticate, fieldTrainingStaff, competencyController.report);
router.get('/competencies/students/:studentId', authenticate, fieldTrainingStaff, competencyController.studentProfile);
router.get('/competencies/students/:studentId/skills/:skillId/evidence', authenticate, fieldTrainingStaff, competencyController.studentEvidence);
router.get('/competencies/students/:studentId/skills/:skillId/history', authenticate, fieldTrainingStaff, competencyController.studentHistory);

router.get('/task-analytics', authenticate, fieldTrainingStaff, analyticsController.getAnalytics);
router.get('/task-analytics/rules', authenticate, fieldTrainingStaff, analyticsController.getRules);
router.put('/task-analytics/rules', authenticate, fieldTrainingStaff, analyticsController.saveWarningRules);
router.put('/task-analytics/notification-rules', authenticate, fieldTrainingStaff, analyticsController.saveNotificationRules);
router.post('/task-analytics/warnings/evaluate', authenticate, fieldTrainingStaff, analyticsController.evaluateWarnings);
router.get('/task-analytics/warnings', authenticate, fieldTrainingStaff, analyticsController.listWarnings);
router.post('/task-analytics/warnings/notify', authenticate, fieldTrainingStaff, analyticsController.notifyWarnings);
router.post('/task-analytics/warnings/:warningId/acknowledge', authenticate, fieldTrainingStaff, analyticsController.acknowledge);
router.post('/task-analytics/warnings/:warningId/notes', authenticate, fieldTrainingStaff, analyticsController.addNote);
router.post('/task-analytics/warnings/:warningId/follow-up', authenticate, fieldTrainingStaff, analyticsController.assignFollowUp);
router.post('/task-analytics/warnings/:warningId/contact', authenticate, fieldTrainingStaff, analyticsController.contactStudent);
router.post('/task-analytics/warnings/:warningId/resolve', authenticate, fieldTrainingStaff, analyticsController.resolveWarning);
router.post('/task-analytics/warnings/:warningId/reopen', authenticate, fieldTrainingStaff, analyticsController.reopenWarning);

router.get('/team-projects/roles', authenticate, fieldTrainingStaff, teamProjectController.listRoles);
router.post('/team-projects/roles', authenticate, fieldTrainingStaff, teamProjectController.saveRole);
router.get('/team-projects', authenticate, fieldTrainingStaff, teamProjectController.listProjects);
router.post('/team-projects', authenticate, fieldTrainingStaff, teamProjectController.createProject);
router.post('/team-projects/:projectId/publish', authenticate, fieldTrainingStaff, teamProjectController.publishProject);
router.get('/team-projects/:projectId/workspace', authenticate, fieldTrainingStaff, teamProjectController.workspace);
router.post('/team-projects/:projectId/teams', authenticate, fieldTrainingStaff, teamProjectController.createTeam);
router.post('/team-projects/teams/:teamId/members', authenticate, fieldTrainingStaff, teamProjectController.addMember);
router.post('/team-projects/:projectId/membership', authenticate, fieldTrainingStaff, teamProjectController.moveMember);
router.post('/team-projects/:projectId/milestones', authenticate, fieldTrainingStaff, teamProjectController.addMilestone);
router.post('/team-projects/:projectId/tasks', authenticate, fieldTrainingStaff, teamProjectController.addTask);
router.patch('/team-projects/tasks/:taskId/kanban', authenticate, fieldTrainingStaff, teamProjectController.updateKanban);
router.post('/team-projects/:projectId/evaluations', authenticate, fieldTrainingStaff, teamProjectController.saveEvaluation);
router.post('/team-projects/evaluations/:evaluationId/publish', authenticate, fieldTrainingStaff, teamProjectController.publishEvaluation);

router.put('/integrity/tasks/:taskId/policy', authenticate, fieldTrainingStaff, integrityController.savePolicy);
router.get('/integrity/tasks/:taskId/policy', authenticate, fieldTrainingStaff, integrityController.getPolicy);
router.post('/integrity/submissions/:submissionId/analyze', authenticate, fieldTrainingStaff, integrityController.analyze);
router.get('/integrity/submissions/:submissionId', authenticate, fieldTrainingStaff, integrityController.staffBundle);
router.get('/integrity/cases', authenticate, fieldTrainingStaff, integrityController.listCases);
router.post('/integrity/cases', authenticate, fieldTrainingStaff, integrityController.openCase);
router.get('/integrity/cases/:caseId', authenticate, fieldTrainingStaff, integrityController.caseDetail);
const careerPortfolioController = require('./fieldTraining.careerPortfolio.controller');
router.get('/career-portfolio', authenticate, fieldTrainingStaff, careerPortfolioController.staffList);
router.get('/career-portfolio/rules', authenticate, fieldTrainingStaff, careerPortfolioController.listRules);
router.put('/career-portfolio/rules', authenticate, fieldTrainingStaff, careerPortfolioController.saveRule);
router.get('/career-portfolio/students/:studentId', authenticate, fieldTrainingStaff, careerPortfolioController.staffDetail);
router.post('/integrity/cases/:caseId/transition', authenticate, fieldTrainingStaff, integrityController.transition);
router.post('/integrity/cases/:caseId/clarification', authenticate, fieldTrainingStaff, integrityController.clarify);
router.post('/integrity/cases/:caseId/questions', authenticate, fieldTrainingStaff, integrityController.addQuestion);
router.post('/integrity/cases/:caseId/questions/generate', authenticate, fieldTrainingStaff, integrityController.generateQuestions);
router.post('/integrity/questions/:questionId/review', authenticate, fieldTrainingStaff, integrityController.reviewQuestion);
router.post('/integrity/cases/:caseId/oral', authenticate, fieldTrainingStaff, integrityController.recordOral);

router.get(
  '/:id/assignment-directory',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  assignmentController.directory
);
router.post(
  '/:id/tasks/preview',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  assignmentController.preview
);
router.post(
  '/:id/task-templates/:templateId/apply',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  assignmentController.applyTemplate
);
router.get(
  '/:id/pathways/:pathwayId/preview',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  assignmentController.previewPathway
);
router.post(
  '/:id/pathways/:pathwayId/apply',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  assignmentController.applyPathway
);
router.post(
  '/:id/task-templates/bulk-preview',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  assignmentController.previewBulk
);
router.post(
  '/:id/task-templates/bulk-apply',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  assignmentController.applyBulk
);
router.post(
  '/:id/tasks/publish-drafts',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  assignmentController.publishDrafts
);
router.get(
  '/:id/tasks/:taskId/template-version',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  assignmentController.previewAdopt
);
router.post(
  '/:id/tasks/:taskId/adopt-template-version',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  assignmentController.adoptVersion
);

router.get(
  '/:id/completion-letters',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, query: listCompletionLettersQuerySchema }),
  lettersController.listCompletionLetters
);

router.post(
  '/:id/completion-letters/preview-bulk-issue',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, body: bulkIssueBodySchema }),
  lettersController.previewBulkIssue
);

router.post(
  '/:id/completion-letters/bulk-issue',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, body: bulkIssueBodySchema }),
  lettersController.startBulkIssue
);

router.get(
  '/:id/completion-letters/jobs/:jobId',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: jobIdParamSchema }),
  lettersController.getBulkIssueJob
);

router.post(
  '/:id/completion-letters/jobs/:jobId/retry',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: jobIdParamSchema }),
  lettersController.retryBulkIssueJob
);

router.get(
  '/:id/completion-letters/zip',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  lettersController.downloadIssuedZip
);

router.get(
  '/:id/academic-supervisors',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  lettersController.listAcademicSupervisors
);

router.get(
  '/:id/supervisor-assignments/template',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  lettersController.downloadSupervisorTemplate
);

router.post(
  '/:id/supervisor-assignments/preview',
  authenticate,
  fieldTrainingStaff,
  lettersController.handleExcelMulter,
  validateRequest({ params: uuidParamSchema }),
  lettersController.previewSupervisorImport
);

router.post(
  '/:id/supervisor-assignments/resolve',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, body: resolveSupervisorImportBodySchema }),
  lettersController.resolveSupervisorImport
);

router.post(
  '/:id/supervisor-assignments/apply',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, body: applySupervisorImportBodySchema }),
  lettersController.applySupervisorImport
);

router.get(
  '/stats',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ query: listAdminStatsQuerySchema }),
  adminFieldTrainingController.stats
);

router.get(
  '/',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ query: listAdminQuerySchema }),
  adminFieldTrainingController.list
);

router.post(
  '/',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ body: opportunityBodySchema }),
  adminFieldTrainingController.create
);

router.patch(
  '/applications/:applicationId/status',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: applicationIdParamSchema, body: reviewApplicationBodySchema }),
  adminFieldTrainingController.reviewApplication
);

router.post(
  '/applications/:applicationId/expel',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: applicationIdParamSchema, body: expelBodySchema }),
  workflowController.expelParticipant
);

router.post(
  '/applications/:applicationId/issue-completion-letter',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: applicationIdParamSchema }),
  workflowController.issueCompletionLetter
);

router.get(
  '/applications/:applicationId/completion-letter/preview',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: applicationIdParamSchema }),
  workflowController.previewCompletionLetterAsManager
);

router.get(
  '/applications/:applicationId/completion-letter/download',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: applicationIdParamSchema }),
  workflowController.downloadCompletionLetterAsManager
);

router.get(
  '/applications/:applicationId/progress',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: applicationIdParamSchema }),
  workflowController.getApplicationProgress
);

router.get(
  '/applications/:applicationId/progress-snapshot',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: applicationIdParamSchema }),
  workflowController.getApplicationProgressSnapshot
);

router.get(
  '/applications/:applicationId/hours',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: applicationIdParamSchema }),
  workflowController.getApplicationHours
);

router.patch(
  '/applications/:applicationId/hours',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: applicationIdParamSchema, body: updateApplicationHoursBodySchema }),
  workflowController.updateApplicationHours
);

router.post(
  '/applications/:applicationId/recalculate-eligibility',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: applicationIdParamSchema }),
  workflowController.recalculateEligibility
);

router.get(
  '/submissions/:submissionId/download-url',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: submissionIdParamSchema }),
  adminFieldTrainingController.getSubmissionDownloadUrl
);

router.get(
  '/submissions/:submissionId/download',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: submissionIdParamSchema }),
  adminFieldTrainingController.downloadSubmission
);

router.patch(
  '/submissions/:submissionId/review',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: submissionIdParamSchema, body: reviewSubmissionBodySchema }),
  adminFieldTrainingController.reviewSubmission
);

router.get(
  '/tasks/:taskId/instruction-file/download-url',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: taskIdParamSchema }),
  adminFieldTrainingController.getTaskInstructionDownloadUrl
);

router.get(
  '/tasks/:taskId/instruction-file/download',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: taskIdParamSchema }),
  adminFieldTrainingController.downloadTaskInstruction
);

router.patch(
  '/tasks/:taskId',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: taskIdParamSchema, body: updateTaskBodySchema }),
  adminFieldTrainingController.updateTask
);

router.delete(
  '/tasks/:taskId',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: taskIdParamSchema }),
  adminFieldTrainingController.deleteTask
);

router.get(
  '/sessions/:sessionId/participants',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: sessionIdParamSchema }),
  workflowController.listSessionParticipants
);

router.get(
  '/sessions/:sessionId/attendance',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: sessionIdParamSchema }),
  workflowController.getSessionAttendance
);

router.post(
  '/sessions/:sessionId/attendance',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: sessionIdParamSchema, body: saveAttendanceBodySchema }),
  workflowController.saveAttendance
);

router.get(
  '/sessions/:sessionId/attendance-window',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: sessionIdParamSchema }),
  workflowController.getAttendanceWindow
);

router.post(
  '/sessions/:sessionId/attendance-window/open',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: sessionIdParamSchema, body: openAttendanceWindowBodySchema }),
  workflowController.openAttendanceWindow
);

router.get(
  '/sessions/:sessionId/attendance-qr/live',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: sessionIdParamSchema }),
  workflowController.getLiveQrAttendance
);

router.post(
  '/sessions/:sessionId/attendance-window/close',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: sessionIdParamSchema }),
  workflowController.closeAttendanceWindow
);

router.post(
  '/sessions/:sessionId/attendance/finalize-absences',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: sessionIdParamSchema }),
  workflowController.finalizeAttendanceAbsences
);

router.post(
  '/sessions/:sessionId/attendance/mark-all-present',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: sessionIdParamSchema, body: markAllPresentBodySchema }),
  workflowController.markAllPresent
);

router.patch(
  '/sessions/:sessionId/attendance/:studentId',
  authenticate,
  fieldTrainingStaff,
  validateRequest({
    params: sessionIdParamSchema.merge(studentIdParamSchema),
    body: manualAttendanceBodySchema,
  }),
  workflowController.patchStudentAttendance
);

router.patch(
  '/sessions/:sessionId',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: sessionIdParamSchema, body: updateSessionBodySchema }),
  workflowController.updateSession
);

router.delete(
  '/sessions/:sessionId',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: sessionIdParamSchema }),
  workflowController.deleteSession
);

router.patch(
  '/assessments/:assessmentId',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: assessmentIdParamSchema, body: updateAssessmentBodySchema }),
  workflowController.updateAssessment
);

router.post(
  '/assessments/:assessmentId/publish',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: assessmentIdParamSchema }),
  workflowController.publishAssessmentById
);

router.post(
  '/assessment-attempts/:attemptId/grade',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: attemptIdParamSchema, body: gradeAttemptBodySchema }),
  workflowController.gradeAssessmentAttempt
);

/* -------- Dynamic opportunity id routes -------- */

router.get(
  '/:id/eligibility',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  adminFieldTrainingController.listEligibility
);

router.post(
  '/:id/reports/students/bulk-export/preview',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, body: bulkStudentReportsExportBodySchema }),
  workflowController.previewBulkStudentReports
);

router.post(
  '/:id/reports/students/bulk-export',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, body: bulkStudentReportsExportBodySchema }),
  workflowController.startBulkStudentReports
);

router.get(
  '/:id/reports/students/bulk-export/jobs/:jobId',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: jobIdParamSchema }),
  workflowController.getBulkStudentReportsJob
);

router.get(
  '/:id/reports/students/bulk-export/jobs/:jobId/download',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: jobIdParamSchema }),
  workflowController.downloadBulkStudentReportsZip
);

router.get(
  '/:id/applications/:applicationId/comprehensive-report',
  authenticate,
  fieldTrainingStaff,
  validateRequest({
    params: opportunityApplicationParamSchema,
    query: comprehensiveReportQuerySchema,
  }),
  workflowController.getComprehensiveStudentReport
);

router.get(
  '/:id/applications/:applicationId/comprehensive-report/pdf',
  authenticate,
  fieldTrainingStaff,
  validateRequest({
    params: opportunityApplicationParamSchema,
    query: comprehensiveReportQuerySchema,
  }),
  workflowController.downloadComprehensiveStudentReportPdf
);

router.get(
  '/:id/reports/final',
  authenticate,
  fieldTrainingStaff,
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
  fieldTrainingStaff,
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
  fieldTrainingStaff,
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

function sendBinaryExport(res, result) {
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
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  async (req, res, next) => {
    try {
      const result = await require('./fieldTraining.cohortReports.service').exportOpportunityFinalReportPdf(
        req.user,
        req.params.id,
        req.query || {}
      );
      return sendBinaryExport(res, result);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id/reports/comprehensive/pdf',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  async (req, res, next) => {
    try {
      const result = await require('./fieldTraining.cohortReports.service').exportOpportunityComprehensiveReportPdf(
        req.user,
        req.params.id,
        req.query || {}
      );
      return sendBinaryExport(res, result);
    } catch (err) {
      next(err);
    }
  }
);

router.get(
  '/:id/reports/export/excel',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  async (req, res, next) => {
    try {
      const result = await require('./fieldTraining.cohortReports.service').exportOpportunityOfficialExcel(
        req.user,
        req.params.id,
        req.query || {}
      );
      return sendBinaryExport(res, result);
    } catch (err) {
      next(err);
    }
  }
);

router.post(
  '/:id/start-training',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  workflowController.startTraining
);

router.get(
  '/:id/sessions',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  workflowController.listSessions
);

router.post(
  '/:id/sessions',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, body: sessionBodySchema }),
  workflowController.createSession
);

router.put(
  '/:id/assessments/:type',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: assessmentTypeParamSchema, body: assessmentBodySchema }),
  workflowController.upsertAssessment
);

router.get(
  '/:id/assessments',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  workflowController.listOpportunityAssessments
);

router.post(
  '/:id/assessments',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, body: createAssessmentBodySchema }),
  workflowController.createOpportunityAssessment
);

router.post(
  '/:id/assessments/:type/publish',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: assessmentTypeParamSchema }),
  workflowController.publishAssessment
);

router.get(
  '/:id/overview-summary',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  adminFieldTrainingController.overviewSummary
);

router.get(
  '/:id/command-center',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, query: commandCenterQuerySchema }),
  workflowController.getOpportunityCommandCenter
);

const interventionService = require('./fieldTraining.intervention.service');
const externalSupervisorService = require('./fieldTraining.externalSupervisor.service');
const { success } = require('../../utils/apiResponse');
const { z } = require('zod');

const caseIdParamSchema = z.object({ caseId: z.string().uuid() });
const assignmentIdParamSchema = z.object({ assignmentId: z.string().uuid() });

router.get(
  '/:id/interventions/kpis',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  async (req, res, next) => {
    try {
      const data = await interventionService.getKpis(req.validated.params.id, req.user);
      return success(res, data);
    } catch (e) {
      return next(e);
    }
  }
);

router.get(
  '/:id/interventions',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  async (req, res, next) => {
    try {
      const data = await interventionService.listCases(req.validated.params.id, req.query, req.user);
      return success(res, data);
    } catch (e) {
      return next(e);
    }
  }
);

router.post(
  '/:id/interventions',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, body: interventionOpenBodySchema }),
  async (req, res, next) => {
    try {
      const data = await interventionService.openCase(req.validated.body, req.user);
      return success(res, data, { message: data.duplicate ? 'Existing case' : 'Case opened' });
    } catch (e) {
      return next(e);
    }
  }
);

router.get(
  '/interventions/:caseId',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: caseIdParamSchema }),
  async (req, res, next) => {
    try {
      const data = await interventionService.getCase(req.validated.params.caseId, req.user);
      return success(res, data);
    } catch (e) {
      return next(e);
    }
  }
);

router.post(
  '/interventions/:caseId/follow-up',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: caseIdParamSchema, body: interventionFollowUpBodySchema }),
  async (req, res, next) => {
    try {
      const data = await interventionService.addFollowUp(
        req.validated.params.caseId,
        req.validated.body,
        req.user
      );
      return success(res, data);
    } catch (e) {
      return next(e);
    }
  }
);

router.post(
  '/interventions/:caseId/assign',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: caseIdParamSchema, body: interventionAssignBodySchema }),
  async (req, res, next) => {
    try {
      const data = await interventionService.assignCase(
        req.validated.params.caseId,
        req.validated.body,
        req.user
      );
      return success(res, data);
    } catch (e) {
      return next(e);
    }
  }
);

router.post(
  '/interventions/:caseId/resolve',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: caseIdParamSchema, body: interventionResolveBodySchema }),
  async (req, res, next) => {
    try {
      const data = await interventionService.resolveCase(
        req.validated.params.caseId,
        req.validated.body,
        req.user
      );
      return success(res, data);
    } catch (e) {
      return next(e);
    }
  }
);

router.post(
  '/interventions/:caseId/reopen',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: caseIdParamSchema }),
  async (req, res, next) => {
    try {
      const data = await interventionService.reopenCase(
        req.validated.params.caseId,
        req.body || {},
        req.user
      );
      return success(res, data);
    } catch (e) {
      return next(e);
    }
  }
);

router.get(
  '/:id/external-supervisors',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  async (req, res, next) => {
    try {
      const data = await externalSupervisorService.listAdminAssignments(
        req.validated.params.id,
        req.user
      );
      return success(res, data);
    } catch (e) {
      return next(e);
    }
  }
);

router.post(
  '/:id/external-supervisors',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, body: externalSupervisorAssignBodySchema }),
  async (req, res, next) => {
    try {
      const data = await externalSupervisorService.assignExternalSupervisor(
        { ...req.validated.body, opportunity_id: req.validated.params.id },
        req.user
      );
      return success(res, data, { message: 'External supervisor assigned' });
    } catch (e) {
      return next(e);
    }
  }
);

router.post(
  '/external-supervisors/:assignmentId/revoke',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: assignmentIdParamSchema }),
  async (req, res, next) => {
    try {
      const data = await externalSupervisorService.revokeAssignment(
        req.validated.params.assignmentId,
        req.user
      );
      return success(res, data);
    } catch (e) {
      return next(e);
    }
  }
);

const logbookController = require('./fieldTraining.logbook.controller');

router.get(
  '/:id/logbook',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, query: logbookListQuerySchema }),
  logbookController.staffList
);

router.post(
  '/logbook/:entryId/approve',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: logbookEntryIdParamSchema }),
  logbookController.staffApprove
);

router.post(
  '/logbook/:entryId/request-revision',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: logbookEntryIdParamSchema, body: logbookRevisionBodySchema }),
  logbookController.staffRequestRevision
);

router.get(
  '/logbook/attachments/:attachmentId/download',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: logbookAttachmentIdParamSchema }),
  logbookController.downloadAttachment
);

router.get(
  '/applications/:applicationId/portfolio',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: applicationIdParamSchema }),
  logbookController.getPortfolio
);

router.get(
  '/applications/:applicationId/portfolio/pdf',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: applicationIdParamSchema }),
  logbookController.downloadPortfolioPdf
);

router.post(
  '/:id/smart-notifications/evaluate',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  logbookController.runSmartNotifications
);

router.get(
  '/:id/applications/export/excel',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, query: listApplicationsQuerySchema }),
  adminFieldTrainingController.exportApplicationsExcel
);

router.get(
  '/:id/applications',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, query: listApplicationsQuerySchema }),
  adminFieldTrainingController.listApplications
);

router.get(
  '/:id/tasks',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  adminFieldTrainingController.listTasks
);

router.post(
  '/:id/tasks',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, body: taskBodySchema }),
  adminFieldTrainingController.createTask
);

router.get(
  '/:id/submissions',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  adminFieldTrainingController.listSubmissions
);

router.get(
  '/:id',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  adminFieldTrainingController.getById
);

router.patch(
  '/:id',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema, body: updateOpportunityBodySchema }),
  adminFieldTrainingController.update
);

router.post(
  '/:id/publish',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  adminFieldTrainingController.publish
);

router.post(
  '/:id/archive',
  authenticate,
  fieldTrainingStaff,
  validateRequest({ params: uuidParamSchema }),
  adminFieldTrainingController.archive
);

module.exports = router;
