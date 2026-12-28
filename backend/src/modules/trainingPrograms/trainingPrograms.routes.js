'use strict';

const express = require('express');
const { authenticate } = require('../../middlewares/auth.middleware');
const { authorizeRoles } = require('../../middlewares/authorization.middleware');
const { validateRequest } = require('../../middlewares/validate.middleware');
const c = require('./trainingPrograms.controller');
const v = require('./trainingPrograms.validation');

const trainerCtrl = require('./trainerAssignments.controller');
const tv = require('./trainerAssignments.validation');
const { requireTrainer } = require('./trainerScope');
const submissionFiles = require('./taskSubmissionFiles.controller');
const { handleTaskSubmissionUpload } = require('./taskSubmissionFiles.upload');
const { createRateLimiter, userOrIpKey } = require('../../middlewares/rateLimit.middleware');

const taskSubmissionUploadLimiter = createRateLimiter({
  name: 'task_submission_upload',
  routeGroup: 'training_tasks',
  keyType: 'user_or_ip',
  windowMs: 15 * 60 * 1000,
  max: 120,
  keyGenerator: userOrIpKey,
  message: {
    success: false,
    message: 'تجاوزت الحد المسموح لطلبات الرفع. حاول بعد قليل.',
    code: 'FILE_UPLOAD_RATE_LIMIT',
  },
});

const router = express.Router();
const anyRole = authorizeRoles(
  'super_admin',
  'admin',
  'instructor',
  'trainer',
  'trainee',
  'student',
  'reviewer'
);
const manage = authorizeRoles('super_admin', 'admin', 'instructor', 'trainer');
const orgAdmin = authorizeRoles('super_admin', 'admin');
const courseAdmin = authorizeRoles('super_admin', 'admin', 'reviewer');
const courseStaff = authorizeRoles('super_admin', 'admin', 'instructor', 'trainer', 'reviewer');
const learner = authorizeRoles('super_admin', 'admin', 'trainee', 'student');

router.get('/student/my-programs', authenticate, learner, c.listStudentPrograms);
router.get('/trainee/my-programs', authenticate, learner, c.listStudentPrograms);
router.get('/trainee/certificates', authenticate, learner, c.listMyCertificates);
router.get(
  '/trainee/programs/:programId',
  authenticate,
  learner,
  validateRequest({ params: v.programIdParam, query: v.traineeProgramDetailQuery }),
  c.getTraineeProgramDetail
);

/** Institution trainer portal APIs (assignment-scoped). */
router.get('/trainer/dashboard', authenticate, requireTrainer(), trainerCtrl.dashboard);
router.get('/trainer/courses', authenticate, requireTrainer(), trainerCtrl.listMyCourses);
router.get(
  '/trainer/courses/:programId',
  authenticate,
  requireTrainer(),
  validateRequest({ params: tv.programIdParam, query: tv.trainerCourseDetailQuery }),
  trainerCtrl.getCourse
);
router.post(
  '/organizations/:organizationId/trainers',
  authenticate,
  orgAdmin,
  validateRequest({ params: tv.organizationIdParam, body: tv.createTrainerBody }),
  trainerCtrl.createTrainer
);
router.get(
  '/organizations/:organizationId/trainer-assignments',
  authenticate,
  courseAdmin,
  validateRequest({ params: tv.organizationIdParam }),
  trainerCtrl.listOrgAssignments
);
router.post(
  '/organizations/:organizationId/trainer-assignments',
  authenticate,
  orgAdmin,
  validateRequest({ params: tv.organizationIdParam, body: tv.assignTrainerBody }),
  trainerCtrl.assignToCourse
);
router.post(
  '/organizations/:organizationId/trainer-assignments/:assignmentId/revoke',
  authenticate,
  orgAdmin,
  validateRequest({ params: tv.assignmentIdParam }),
  trainerCtrl.revokeAssignment
);
router.get('/certificates/verify/:code', c.verifyCertificate);

router.get(
  '/courses',
  authenticate,
  courseAdmin,
  validateRequest({ query: v.listCoursesQuery }),
  c.listTrainingCourses
);
router.get(
  '/organizations/:organizationId/programs',
  authenticate,
  anyRole,
  validateRequest({ params: v.orgIdParam }),
  c.listPrograms
);
router.post(
  '/organizations/:organizationId/programs',
  authenticate,
  orgAdmin,
  validateRequest({ params: v.orgIdParam, body: v.createProgramBody }),
  c.createProgram
);
router.get(
  '/programs/:programId',
  authenticate,
  anyRole,
  validateRequest({ params: v.programIdParam }),
  c.getProgram
);
router.get(
  '/programs/:programId/management-overview',
  authenticate,
  courseStaff,
  validateRequest({ params: v.programIdParam }),
  c.getCourseOverview
);
router.get(
  '/programs/:programId/search',
  authenticate,
  courseStaff,
  validateRequest({ params: v.programIdParam, query: v.courseSearchQuery }),
  c.searchCourse
);
router.get(
  '/programs/:programId/activity',
  authenticate,
  courseAdmin,
  validateRequest({ params: v.programIdParam, query: v.courseActivityQuery }),
  c.listCourseActivity
);
router.get(
  '/programs/:programId/roster',
  authenticate,
  courseStaff,
  validateRequest({ params: v.programIdParam, query: v.courseRosterQuery }),
  c.listProgramRoster
);
router.get(
  '/programs/:programId/sessions',
  authenticate,
  courseStaff,
  validateRequest({ params: v.programIdParam, query: v.courseSessionsQuery }),
  c.listProgramSessions
);
router.get(
  '/programs/:programId/trainees/:enrollmentId',
  authenticate,
  courseStaff,
  validateRequest({ params: v.traineeProfileParam }),
  c.getTraineeProfile
);
router.patch(
  '/cohorts/:cohortId',
  authenticate,
  orgAdmin,
  validateRequest({ params: v.cohortIdParam, body: v.updateCohortBody }),
  c.updateCohort
);
router.post(
  '/cohorts/:cohortId/enrollments/bulk',
  authenticate,
  orgAdmin,
  validateRequest({ params: v.cohortIdParam, body: v.bulkEnrollBody }),
  c.bulkEnroll
);
router.post(
  '/enrollments/:enrollmentId/transfer',
  authenticate,
  orgAdmin,
  validateRequest({ params: v.enrollmentIdParam, body: v.transferEnrollmentBody }),
  c.transferEnrollment
);
router.post(
  '/enrollments/:enrollmentId/cancel',
  authenticate,
  orgAdmin,
  validateRequest({ params: v.enrollmentIdParam, body: v.cancelEnrollmentBody }),
  c.cancelEnrollment
);
router.post(
  '/enrollments/:enrollmentId/restore',
  authenticate,
  orgAdmin,
  validateRequest({ params: v.enrollmentIdParam, body: v.cancelEnrollmentBody }),
  c.restoreEnrollment
);
router.patch(
  '/programs/:programId',
  authenticate,
  manage,
  validateRequest({ params: v.programIdParam, body: v.updateProgramBody }),
  c.updateProgram
);
router.post(
  '/programs/:programId/publish',
  authenticate,
  orgAdmin,
  validateRequest({ params: v.programIdParam }),
  c.publishProgram
);
router.get(
  '/programs/:programId/cohorts',
  authenticate,
  anyRole,
  validateRequest({ params: v.programIdParam }),
  c.listCohorts
);
router.post(
  '/programs/:programId/cohorts',
  authenticate,
  manage,
  validateRequest({ params: v.programIdParam, body: v.createCohortBody }),
  c.createCohort
);
router.get(
  '/cohorts/:cohortId/enrollments',
  authenticate,
  courseStaff,
  validateRequest({ params: v.cohortIdParam }),
  c.listEnrollments
);
router.post(
  '/cohorts/:cohortId/enrollments',
  authenticate,
  manage,
  validateRequest({ params: v.cohortIdParam, body: v.enrollBody }),
  c.enrollUser
);
router.post(
  '/cohorts/:cohortId/enrollments/import/preview',
  authenticate,
  manage,
  validateRequest({ params: v.cohortIdParam, body: v.importBody }),
  c.importPreview
);
router.post(
  '/cohorts/:cohortId/enrollments/import/commit',
  authenticate,
  manage,
  validateRequest({ params: v.cohortIdParam, body: v.importBody }),
  c.importCommit
);
router.get(
  '/cohorts/:cohortId/sessions',
  authenticate,
  anyRole,
  validateRequest({ params: v.cohortIdParam }),
  c.listCohortSessions
);
router.post(
  '/cohorts/:cohortId/sessions',
  authenticate,
  manage,
  validateRequest({ params: v.cohortIdParam, body: v.sessionBody }),
  c.createSession
);
router.patch(
  '/sessions/:sessionId',
  authenticate,
  manage,
  validateRequest({ params: v.sessionIdParam, body: v.updateSessionBody }),
  c.updateSession
);
router.post(
  '/sessions/:sessionId/attendance-window',
  authenticate,
  manage,
  validateRequest({ params: v.sessionIdParam }),
  c.openAttendanceWindow
);
router.get(
  '/sessions/:sessionId/attendance',
  authenticate,
  courseStaff,
  validateRequest({ params: v.sessionIdParam }),
  c.listSessionAttendance
);
router.post(
  '/sessions/:sessionId/attendance/confirm',
  authenticate,
  anyRole,
  validateRequest({ params: v.sessionIdParam }),
  c.confirmAttendance
);
router.post(
  '/sessions/:sessionId/attendance/status',
  authenticate,
  manage,
  validateRequest({ params: v.sessionIdParam, body: v.setAttendanceStatusBody }),
  c.setAttendanceStatus
);
router.post(
  '/sessions/:sessionId/attendance/mark-all-present',
  authenticate,
  manage,
  validateRequest({ params: v.sessionIdParam }),
  c.markAllPresent
);
router.get(
  '/programs/:programId/materials',
  authenticate,
  anyRole,
  validateRequest({ params: v.programIdParam }),
  c.listProgramMaterials
);
router.post(
  '/programs/:programId/materials',
  authenticate,
  manage,
  validateRequest({ params: v.programIdParam, body: v.createMaterialBody }),
  c.createProgramMaterial
);
router.patch(
  '/materials/:materialId',
  authenticate,
  manage,
  validateRequest({ params: v.materialIdParam, body: v.materialBody }),
  c.updateProgramMaterial
);
router.delete(
  '/materials/:materialId',
  authenticate,
  manage,
  validateRequest({ params: v.materialIdParam }),
  c.deleteProgramMaterial
);
router.get(
  '/materials/:materialId/playback-url',
  authenticate,
  anyRole,
  validateRequest({ params: v.materialIdParam }),
  c.getMaterialPlaybackUrl
);
const {
  recordedLectureHeartbeatLimiter,
} = require('../fieldTraining/fieldTraining.recordedLectures.heartbeatRateLimit.middleware');

router.post(
  '/programs/:programId/recorded-lectures/youtube/preview',
  authenticate,
  manage,
  validateRequest({ params: v.programIdParam, body: v.youtubeUrlBody }),
  c.previewYoutubeRecordedLecture
);
router.post(
  '/programs/:programId/recorded-lectures/youtube/import',
  authenticate,
  manage,
  validateRequest({ params: v.programIdParam, body: v.youtubeUrlBody }),
  c.importYoutubeRecordedLecture
);
router.post(
  '/programs/:programId/recorded-lectures/youtube/playlist/preview',
  authenticate,
  manage,
  validateRequest({ params: v.programIdParam, body: v.youtubeUrlBody }),
  c.previewYoutubeRecordedLecturePlaylist
);
router.post(
  '/programs/:programId/recorded-lectures/youtube/playlist/import',
  authenticate,
  manage,
  validateRequest({ params: v.programIdParam, body: v.youtubePlaylistImportBody }),
  c.importYoutubeRecordedLecturePlaylist
);
router.post(
  '/programs/:programId/recorded-lectures/youtube/playlist/sync/preview',
  authenticate,
  manage,
  validateRequest({ params: v.programIdParam, body: v.youtubePlaylistSyncBody }),
  c.previewYoutubeRecordedLecturePlaylistSync
);
router.post(
  '/programs/:programId/recorded-lectures/youtube/playlist/sync',
  authenticate,
  manage,
  validateRequest({ params: v.programIdParam, body: v.youtubePlaylistSyncBody }),
  c.applyYoutubeRecordedLecturePlaylistSync
);
router.patch(
  '/programs/:programId/recorded-lectures/reorder',
  authenticate,
  manage,
  validateRequest({ params: v.programIdParam, body: v.reorderLecturesBody }),
  c.reorderRecordedLectures
);
router.get(
  '/programs/:programId/recorded-lectures/progress-summary',
  authenticate,
  anyRole,
  validateRequest({ params: v.programIdParam, query: v.progressRosterQuery }),
  c.getRecordedLectureProgramSummary
);
router.get(
  '/programs/:programId/recorded-lectures/:lectureId/progress',
  authenticate,
  anyRole,
  validateRequest({ params: v.programLectureParam }),
  c.getRecordedLectureWatchProgress
);
router.post(
  '/programs/:programId/recorded-lectures/:lectureId/watch-session',
  authenticate,
  anyRole,
  validateRequest({ params: v.programLectureParam, body: v.watchSessionBody }),
  c.startRecordedLectureWatchSession
);
router.post(
  '/programs/:programId/recorded-lectures/:lectureId/heartbeat',
  authenticate,
  anyRole,
  recordedLectureHeartbeatLimiter,
  validateRequest({ params: v.programLectureParam, body: v.heartbeatBody }),
  c.heartbeatRecordedLecture
);
router.post(
  '/programs/:programId/recorded-lectures/:lectureId/player-event',
  authenticate,
  anyRole,
  recordedLectureHeartbeatLimiter,
  validateRequest({ params: v.programLectureParam, body: v.heartbeatBody }),
  c.playerEventRecordedLecture
);
router.get(
  '/programs/:programId/recorded-lectures/:lectureId',
  authenticate,
  anyRole,
  validateRequest({ params: v.programLectureParam }),
  c.getLearnerLecture
);
router.get(
  '/programs/:programId/recorded-lectures',
  authenticate,
  anyRole,
  validateRequest({ params: v.programIdParam }),
  c.listRecordedLectures
);
router.post(
  '/programs/:programId/recorded-lectures',
  authenticate,
  manage,
  validateRequest({ params: v.programIdParam, body: v.createRecordedLectureBody }),
  c.createRecordedLecture
);
router.get(
  '/recorded-lectures/:lectureId/students',
  authenticate,
  anyRole,
  validateRequest({ params: v.lectureIdParam, query: v.progressRosterQuery }),
  c.listRecordedLectureStudentProgress
);
router.patch(
  '/recorded-lectures/:lectureId',
  authenticate,
  manage,
  validateRequest({ params: v.lectureIdParam, body: v.recordedLectureBody }),
  c.updateRecordedLecture
);
router.patch(
  '/recorded-lectures/:lectureId/status',
  authenticate,
  manage,
  validateRequest({ params: v.lectureIdParam, body: v.lectureStatusBody }),
  c.changeRecordedLectureStatus
);
router.post(
  '/recorded-lectures/:lectureId/publish',
  authenticate,
  manage,
  validateRequest({ params: v.lectureIdParam, body: v.publishLectureBody }),
  c.publishRecordedLecture
);
router.post(
  '/recorded-lectures/:lectureId/hide',
  authenticate,
  manage,
  validateRequest({ params: v.lectureIdParam }),
  c.hideRecordedLecture
);
router.delete(
  '/recorded-lectures/:lectureId',
  authenticate,
  manage,
  validateRequest({ params: v.lectureIdParam }),
  c.deleteRecordedLecture
);
router.get(
  '/programs/:programId/tasks',
  authenticate,
  anyRole,
  validateRequest({ params: v.programIdParam }),
  c.listProgramTasks
);
router.get(
  '/programs/:programId/tasks/detailed',
  authenticate,
  manage,
  validateRequest({ params: v.programIdParam }),
  c.listProgramTasksDetailed
);
router.post(
  '/programs/:programId/tasks',
  authenticate,
  manage,
  validateRequest({ params: v.programIdParam, body: v.createTaskBody }),
  c.createTask
);
router.patch(
  '/tasks/:taskId',
  authenticate,
  manage,
  validateRequest({ params: v.taskIdParam, body: v.updateTaskBody }),
  c.updateTask
);
router.get(
  '/tasks/:taskId',
  authenticate,
  anyRole,
  validateRequest({ params: v.taskIdParam }),
  c.getTask
);
router.get(
  '/tasks/:taskId/instruction-file',
  authenticate,
  anyRole,
  validateRequest({ params: v.taskIdParam }),
  c.getTaskInstructionFile
);
router.get(
  '/tasks/:taskId/instruction-file/download',
  authenticate,
  anyRole,
  validateRequest({ params: v.taskIdParam }),
  c.downloadTaskInstructionFile
);
router.get(
  '/tasks/:taskId/submissions',
  authenticate,
  manage,
  validateRequest({ params: v.taskIdParam }),
  c.listTaskSubmissions
);
router.post(
  '/tasks/:taskId/submission-files',
  authenticate,
  anyRole,
  taskSubmissionUploadLimiter,
  validateRequest({ params: v.taskIdParam }),
  handleTaskSubmissionUpload,
  submissionFiles.uploadDraft
);
router.get(
  '/tasks/:taskId/submission-files',
  authenticate,
  anyRole,
  validateRequest({ params: v.taskIdParam }),
  submissionFiles.listDrafts
);
router.delete(
  '/tasks/:taskId/submission-files/:fileId',
  authenticate,
  anyRole,
  validateRequest({ params: v.taskDraftFileParam }),
  submissionFiles.deleteDraft
);
router.get(
  '/task-submissions/:submissionId/files/:fileId/download',
  authenticate,
  anyRole,
  validateRequest({ params: v.submissionFileParam }),
  submissionFiles.downloadAttachment
);
router.get(
  '/task-submissions/:submissionId/legacy-file/download',
  authenticate,
  anyRole,
  validateRequest({ params: v.submissionIdParam }),
  submissionFiles.downloadLegacyFile
);
router.post(
  '/tasks/:taskId/submissions/:submissionId/resubmit',
  authenticate,
  anyRole,
  validateRequest({ params: v.taskResubmitParam }),
  c.resubmitTask
);
router.get(
  '/programs/:programId/assessments',
  authenticate,
  anyRole,
  validateRequest({ params: v.programIdParam }),
  c.listProgramAssessments
);
router.get(
  '/programs/:programId/pre-post-comparison',
  authenticate,
  anyRole,
  validateRequest({ params: v.programIdParam }),
  c.getPrePostComparison
);
router.get(
  '/programs/:programId/assessment-status',
  authenticate,
  anyRole,
  validateRequest({ params: v.programIdParam }),
  c.getTraineeAssessmentStatus
);
router.post(
  '/tasks/:taskId/submissions',
  authenticate,
  anyRole,
  validateRequest({ params: v.taskIdParam }),
  c.submitTask
);
router.post(
  '/submissions/:submissionId/grade',
  authenticate,
  manage,
  validateRequest({ params: v.submissionIdParam }),
  c.gradeTask
);
router.post(
  '/submissions/:submissionId/revision',
  authenticate,
  manage,
  validateRequest({ params: v.submissionIdParam }),
  c.requestTaskRevision
);
router.post(
  '/submissions/:submissionId/reopen',
  authenticate,
  manage,
  validateRequest({ params: v.submissionIdParam }),
  c.reopenTaskSubmission
);
router.put(
  '/programs/:programId/assessments/:kind',
  authenticate,
  manage,
  validateRequest({ params: v.assessmentKindParam }),
  c.upsertAssessment
);
router.get(
  '/assessments/:assessmentId',
  authenticate,
  anyRole,
  validateRequest({ params: v.assessmentIdParam }),
  c.getAssessment
);
router.post(
  '/assessments/:assessmentId/publish',
  authenticate,
  manage,
  validateRequest({ params: v.assessmentIdParam }),
  c.publishAssessment
);
router.get(
  '/assessments/:assessmentId/results',
  authenticate,
  manage,
  validateRequest({ params: v.assessmentIdParam }),
  c.listAssessmentResults
);
/** Start / resume attempt (preferred) */
router.post(
  '/assessments/:assessmentId/attempts/start',
  authenticate,
  anyRole,
  validateRequest({ params: v.assessmentIdParam }),
  c.startAssessmentAttempt
);
/** Legacy one-shot submit — still supported */
router.post(
  '/assessments/:assessmentId/attempts',
  authenticate,
  anyRole,
  validateRequest({ params: v.assessmentIdParam }),
  c.submitAssessment
);
router.patch(
  '/assessment-attempts/:attemptId/answers',
  authenticate,
  anyRole,
  validateRequest({ params: v.attemptIdParam }),
  c.saveAssessmentAttemptAnswers
);
router.post(
  '/assessment-attempts/:attemptId/submit',
  authenticate,
  anyRole,
  validateRequest({ params: v.attemptIdParam }),
  c.submitAssessmentAttempt
);
router.patch(
  '/assessment-attempts/:attemptId/grade',
  authenticate,
  manage,
  validateRequest({ params: v.attemptIdParam }),
  c.gradeAssessmentAttempt
);
router.get(
  '/enrollments/:enrollmentId/progress',
  authenticate,
  anyRole,
  validateRequest({ params: v.enrollmentIdParam }),
  c.getEnrollmentProgress
);
router.post(
  '/enrollments/:enrollmentId/progress/recompute',
  authenticate,
  manage,
  validateRequest({ params: v.enrollmentIdParam }),
  c.recomputeProgress
);
router.post(
  '/enrollments/:enrollmentId/complete',
  authenticate,
  orgAdmin,
  validateRequest({ params: v.enrollmentIdParam }),
  c.approveCompletion
);
router.post(
  '/enrollments/:enrollmentId/certificate',
  authenticate,
  orgAdmin,
  validateRequest({ params: v.enrollmentIdParam }),
  c.issueCertificate
);
router.get(
  '/enrollments/:enrollmentId/certificate',
  authenticate,
  anyRole,
  validateRequest({ params: v.enrollmentIdParam }),
  c.getEnrollmentCertificate
);

const reportRoles = authorizeRoles('super_admin', 'admin', 'trainer', 'reviewer');

/** Final evaluation (end-of-course survey). */
router.get(
  '/programs/:programId/evaluation',
  authenticate,
  anyRole,
  validateRequest({ params: v.programIdParam }),
  c.getProgramEvaluation
);
router.get(
  '/programs/:programId/evaluation/templates',
  authenticate,
  orgAdmin,
  validateRequest({ params: v.programIdParam }),
  c.listEvaluationTemplates
);
router.put(
  '/programs/:programId/evaluation',
  authenticate,
  orgAdmin,
  validateRequest({ params: v.programIdParam, body: v.configureEvaluationBody }),
  c.configureProgramEvaluation
);
router.get(
  '/enrollments/:enrollmentId/evaluation',
  authenticate,
  anyRole,
  validateRequest({ params: v.enrollmentIdParam }),
  c.getEnrollmentEvaluation
);
router.patch(
  '/evaluation-responses/:responseId',
  authenticate,
  anyRole,
  validateRequest({ params: v.responseIdParam, body: v.evaluationAnswersBody }),
  c.saveEvaluationDraft
);
router.post(
  '/evaluation-responses/:responseId/submit',
  authenticate,
  anyRole,
  validateRequest({ params: v.responseIdParam, body: v.evaluationAnswersBody }),
  c.submitEvaluation
);
router.post(
  '/evaluation-assignments/:assignmentId/reopen',
  authenticate,
  orgAdmin,
  validateRequest({ params: v.evaluationAssignmentIdParam, body: v.reopenEvaluationBody }),
  c.reopenEvaluation
);

/** Completion readiness, finalization, and reporting. */
router.get(
  '/programs/:programId/completion-readiness',
  authenticate,
  reportRoles,
  validateRequest({ params: v.programIdParam, query: v.cohortIdQuery }),
  c.getProgramCompletionReadiness
);
router.post(
  '/programs/:programId/finalize',
  authenticate,
  manage,
  validateRequest({ params: v.programIdParam, body: v.finalizeTrainingBody }),
  c.finalizeTraining
);
router.post(
  '/programs/:programId/reopen',
  authenticate,
  orgAdmin,
  validateRequest({ params: v.programIdParam, body: v.reopenTrainingBody }),
  c.reopenTraining
);
router.get(
  '/enrollments/:enrollmentId/individual-report',
  authenticate,
  anyRole,
  validateRequest({ params: v.enrollmentIdParam }),
  c.getIndividualReport
);
router.post(
  '/enrollments/:enrollmentId/individual-report/generate',
  authenticate,
  manage,
  validateRequest({ params: v.enrollmentIdParam }),
  c.generateIndividualReport
);
router.get(
  '/programs/:programId/course-report',
  authenticate,
  reportRoles,
  validateRequest({ params: v.programIdParam, query: v.cohortIdQuery }),
  c.getCourseReport
);
router.post(
  '/programs/:programId/course-report/generate',
  authenticate,
  manage,
  validateRequest({ params: v.programIdParam, query: v.cohortIdQuery }),
  c.generateCourseReport
);

/** Official branded reports registry (PDF / Excel / printable HTML). */
const reportsCtrl = require('./trainingReports.controller');

router.get(
  '/programs/:programId/reports',
  authenticate,
  reportRoles,
  validateRequest({ params: v.programIdParam, query: v.listOfficialReportsQuery }),
  reportsCtrl.listProgramReports
);
router.get(
  '/programs/:programId/reports/latest',
  authenticate,
  reportRoles,
  validateRequest({ params: v.programIdParam, query: v.listOfficialReportsQuery }),
  reportsCtrl.getProgramReportLatest
);
router.post(
  '/programs/:programId/reports/generate',
  authenticate,
  manage,
  validateRequest({ params: v.programIdParam, body: v.generateOfficialReportBody }),
  reportsCtrl.generateProgramReport
);
router.get(
  '/reports/:reportId',
  authenticate,
  anyRole,
  validateRequest({ params: v.reportIdParam }),
  reportsCtrl.getReportById
);
router.get(
  '/reports/:reportId/status',
  authenticate,
  anyRole,
  validateRequest({ params: v.reportIdParam }),
  reportsCtrl.getReportStatus
);
router.get(
  '/reports/:reportId/pdf',
  authenticate,
  anyRole,
  validateRequest({ params: v.reportIdParam }),
  reportsCtrl.downloadReportPdf
);
router.get(
  '/reports/:reportId/excel',
  authenticate,
  anyRole,
  validateRequest({ params: v.reportIdParam }),
  reportsCtrl.downloadReportExcel
);
router.get(
  '/reports/:reportId/html',
  authenticate,
  anyRole,
  validateRequest({ params: v.reportIdParam }),
  reportsCtrl.getReportHtml
);
router.get(
  '/cohorts/:cohortId/reports',
  authenticate,
  reportRoles,
  validateRequest({ params: v.cohortIdParam, query: v.listOfficialReportsQuery }),
  reportsCtrl.listCohortReports
);
router.post(
  '/cohorts/:cohortId/reports/generate',
  authenticate,
  manage,
  validateRequest({ params: v.cohortIdParam, body: v.generateCohortReportBody }),
  reportsCtrl.generateCohortReport
);
router.get(
  '/enrollments/:enrollmentId/report',
  authenticate,
  anyRole,
  validateRequest({ params: v.enrollmentIdParam }),
  reportsCtrl.getEnrollmentReport
);
router.post(
  '/enrollments/:enrollmentId/report/generate',
  authenticate,
  manage,
  validateRequest({ params: v.enrollmentIdParam }),
  reportsCtrl.generateEnrollmentReport
);
router.get(
  '/enrollments/:enrollmentId/report/pdf',
  authenticate,
  anyRole,
  validateRequest({ params: v.enrollmentIdParam }),
  reportsCtrl.downloadEnrollmentReportPdf
);

module.exports = router;
