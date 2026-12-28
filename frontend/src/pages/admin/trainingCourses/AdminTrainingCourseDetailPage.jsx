import { useCallback, useEffect, useMemo, useState, Suspense } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import '../../../features/training/courseManagement/courseManagement.css';
import { Button } from '../../../components/common/Button.jsx';
import { LoadingSpinner } from '../../../components/common/LoadingSpinner.jsx';
import { FormInput } from '../../../components/forms/FormInput.jsx';
import { FormSelect } from '../../../components/forms/FormSelect.jsx';
import { ConfirmationModal } from '../../../components/designSystem/ConfirmationModal.jsx';
import { AppModal } from '../../../components/designSystem/AppModal.jsx';
import { RouteFallback } from '../../../components/common/RouteFallback.jsx';
import { getApiErrorMessage } from '../../../services/apiHelpers.js';
import { useAuth } from '../../../features/auth/index.js';
import { isAdminRole } from '../../../utils/helpers.js';
import {
  approveCompletion,
  createCohort,
  createSession,
  getCompletionReadiness,
  getPrePostComparison,
  getProgram,
  getProgramEvaluation,
  issueCertificate,
  listCohorts,
  listProgramAssessments,
  listSessionAttendance,
  openAttendanceWindow,
  publishProgram,
  recomputeProgress,
  setAttendanceStatus,
  updateProgram,
  updateSession,
  markAllPresent,
} from '../../../features/training/training.service.js';
import {
  assignTrainerToCourse,
  listTrainerAssignments,
  revokeTrainerAssignment,
} from '../../../features/training/trainer.service.js';
import { listMembers } from '../../../features/organizations/organizations.service.js';
import {
  TrainingAssessmentEditor,
  TrainingFinalizationModal,
  CourseReportDashboard,
  IndividualReportView,
  CourseMaterialsManager,
  RecordedLecturesManager,
  CourseTasksManager,
  EvaluationAnalyticsPanel,
} from '../../../features/training/components/lazyTrainingUi.js';
import { TrainingReadinessCard } from '../../../features/training/components/completion/TrainingReadinessCard.jsx';
import { CompletionStatusBadge } from '../../../features/training/components/completion/CompletionStatusBadge.jsx';
import { formatTrainingDateAr, parseCourseDomains, MultilineBlock } from './trainingCourseDetailUi.jsx';
import {
  ALL_COURSE_TABS,
  COURSE_ACTION_TYPES,
  COURSE_NAV_GROUPS,
  courseActionLabel,
  courseLabel,
  courseSearchTypeLabel,
  normalizeCourseLocale,
} from '../../../features/training/courseManagement/courseManagementLabels.js';
import { courseCopy, courseDefinition, courseHealthLabel } from '../../../features/training/courseManagement/courseCopy.js';
import { CourseDrawer } from '../../../features/training/courseManagement/CourseDrawer.jsx';
import {
  bulkEnroll,
  cancelEnrollment,
  configureProgramEvaluation,
  getCourseOverview,
  getTraineeProfile,
  listCourseActivity,
  listEvaluationTemplates,
  listFullProgramRoster,
  listProgramRoster,
  listProgramSessions,
  reopenEvaluation,
  restoreEnrollment,
  searchCourse,
  transferEnrollment,
  updateCohort,
} from '../../../features/training/courseManagement/courseManagementApi.js';

function formatWhen(value, locale = 'ar') {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString(locale === 'en' ? 'en-GB' : 'ar', { timeZone: 'Asia/Amman' });
  } catch {
    return '—';
  }
}

function t(key, locale) {
  return courseCopy(key, locale);
}

function toLocalInput(value) {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Date(date.getTime() - date.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function fromLocalInput(value) {
  return value ? new Date(value).toISOString() : value;
}

const TRAINER_PERMISSIONS = [
  'can_manage_sessions',
  'can_manage_attendance',
  'can_manage_materials',
  'can_manage_tasks',
  'can_grade_tasks',
  'can_manage_assessments',
  'can_grade_assessments',
  'can_view_trainees',
  'can_view_progress',
  'can_view_reports',
  'can_finalize_training',
  'can_send_course_announcements',
];

function camel(key) {
  return key.replace(/_([a-z])/g, (_, c) => c.toUpperCase());
}

function defaultPermissions(source) {
  return Object.fromEntries(TRAINER_PERMISSIONS.map((key) => [key, source ? Boolean(source[camel(key)]) : true]));
}

function emptyTrainerForm() {
  return { trainer_user_id: '', training_cohort_id: '', is_lead_trainer: false, permissions: defaultPermissions() };
}

const EMPTY_SESSION = { cohort_id: '', title: '', starts_at: '', ends_at: '', hours: '2', location: '', meeting_url: '' };

const ACTIVITY_RECORD_TYPES = [
  'training_program',
  'training_cohort',
  'training_enrollment',
  'training_trainer_assignment',
  'training_session',
  'training_attendance_record',
  'training_material',
  'training_recorded_lecture',
  'training_task',
  'training_task_submission',
  'training_assessment',
  'training_assessment_attempt',
  'training_evaluation_assignment',
  'training_certificate',
];

function auditEntries(values) {
  if (!values || typeof values !== 'object') return [];
  return Object.entries(values).filter(([key, value]) => value != null && value !== '' && !/(^id$|_ids?$|Ids?$)/.test(key));
}

function auditValue(value, locale) {
  if (typeof value === 'boolean') return t(value ? 'yes' : 'no', locale);
  if (typeof value === 'object') return JSON.stringify(value);
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(value)) return formatWhen(value, locale);
  return courseLabel(value, locale);
}

export function AdminTrainingCourseDetailPage() {
  const { programId } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const { i18n } = useTranslation();
  const locale = normalizeCourseLocale(i18n.language);
  const isEn = locale === 'en';
  const [searchParams, setSearchParams] = useSearchParams();
  const requestedTab = searchParams.get('tab') || 'overview';
  const tab = ALL_COURSE_TABS.includes(requestedTab) ? requestedTab : 'overview';
  const readOnly = user?.role === 'reviewer';
  const isAdmin = isAdminRole(user?.role);
  const [lectureSessions, setLectureSessions] = useState([]);

  useEffect(() => {
    if (!programId) return;
    listProgramSessions(programId)
      .then((rows) => setLectureSessions(Array.isArray(rows) ? rows : []))
      .catch(() => setLectureSessions([]));
  }, [programId, tab]);

  const [course, setCourse] = useState(null);
  const [cohorts, setCohorts] = useState([]);
  const [overview, setOverview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');
  const [searchQ, setSearchQ] = useState('');
  const [searchResults, setSearchResults] = useState(null);
  const [drawer, setDrawer] = useState(null);
  const [confirm, setConfirm] = useState(null);
  const [preview, setPreview] = useState(null);
  const [attendanceSession, setAttendanceSession] = useState('');

  const openDrawer = useCallback((next) => {
    setError('');
    setDrawer(next);
  }, []);

  const setTab = (next) => {
    setError('');
    setMessage('');
    setDrawer(null);
    const params = new URLSearchParams(searchParams);
    if (next === 'overview') params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: false });
  };

  const refresh = useCallback(async () => {
    if (!programId) return;
    setError('');
    try {
      const [program, cohortRows, overviewData] = await Promise.all([
        getProgram(programId),
        listCohorts(programId),
        getCourseOverview(programId).catch(() => null),
      ]);
      setCourse(program);
      setCohorts(Array.isArray(cohortRows) ? cohortRows : []);
      setOverview(overviewData);
    } catch (err) {
      setCourse(null);
      setError(getApiErrorMessage(err, t('loadFailed', locale)));
    } finally {
      setLoading(false);
    }
  }, [programId]);

  useEffect(() => {
    refresh();
  }, [refresh]);

  async function run(action, successText) {
    setBusy(true);
    setError('');
    setMessage('');
    try {
      await action();
      if (successText) setMessage(successText);
      await refresh();
    } catch (err) {
      setError(getApiErrorMessage(err, t('actionFailed', locale)));
    } finally {
      setBusy(false);
    }
  }

  if (loading) {
    return (
      <div className="page page--dashboard page--admin ccm" dir={isEn ? 'ltr' : 'rtl'}>
        <LoadingSpinner />
      </div>
    );
  }

  if (!course) {
    return (
      <div className="page page--dashboard page--admin ccm" dir={isEn ? 'ltr' : 'rtl'}>
        <p className="ccm-error" role="alert">{error || t('notFound', locale)}</p>
        <Link className="link" to="/admin/training-courses">{t('back', locale)}</Link>
      </div>
    );
  }

  return (
    <div className="page page--dashboard page--admin ccm" dir={isEn ? 'ltr' : 'rtl'}>
      <header className="ccm-header">
        <div className="ccm-toolbar" style={{ justifyContent: 'space-between' }}>
          <div>
            <p className="ccm-help" style={{ margin: 0 }}>
              <Link className="link" to="/admin/training-courses">{t('courses', locale)}</Link>
              {' · '}
              <Link className="link" to={`/admin/institutions/${course.organizationId}`}>{t('institution', locale)}</Link>
            </p>
            <h1 className="ccm-header__title">{course.title}</h1>
          </div>
          <span className="ccm-chip">{courseLabel(course.status, locale)}</span>
        </div>
        <div className="ccm-meta">
          <span>{course.organizationName || course.organization?.name || t('institution', locale)}</span>
          {course.code ? <span dir="ltr">{course.code}</span> : null}
          <span>{formatTrainingDateAr(course.startDate, locale) || '—'} — {formatTrainingDateAr(course.endDate, locale) || '—'}</span>
          <span>{courseLabel(course.deliveryMode, locale)}</span>
          <span>{t('leadTrainer', locale)}: {course.leadTrainer?.fullName || t('unassigned', locale)}</span>
          <span>{t('cohorts', locale)}: {cohorts.length}</span>
        </div>
        <div className="ccm-actions">
          {!readOnly ? (
            <Button type="button" variant="primary" onClick={() => navigate(`/admin/training-courses/${programId}/edit`)}>
              {t('editCourse', locale)}
            </Button>
          ) : null}
          <Button
            type="button"
            variant="outline"
            onClick={() =>
              setPreview({
                title: course.title,
                status: course.status,
                deliveryMode: course.deliveryMode,
                sessions: lectureSessions,
                cohorts,
              })
            }
          >
            {t('previewTrainee', locale)}
          </Button>
          <Button type="button" variant="outline" onClick={() => setTab('finalization')}>{t('reports', locale)}</Button>
          <Button type="button" variant="outline" onClick={() => setTab('settings')}>{t('settings', locale)}</Button>
          {!readOnly && course.status === 'DRAFT' ? (
            <Button type="button" variant="outline" disabled={busy} onClick={() => run(() => publishProgram(programId), t('published', locale))}>
              {t('publishCourse', locale)}
            </Button>
          ) : null}
          {!readOnly && ['PUBLISHED', 'REGISTRATION_OPEN', 'REGISTRATION_CLOSED'].includes(course.status) ? (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() =>
                setConfirm({
                  title: t('unpublishTitle', locale),
                  body: t('unpublishBody', locale),
                  onConfirm: () => run(() => updateProgram(programId, { status: 'DRAFT' }), t('unpublished', locale)),
                })
              }
            >
              {t('unpublish', locale)}
            </Button>
          ) : null}
          {!readOnly && course.status === 'ARCHIVED' ? (
            <Button type="button" variant="outline" disabled={busy} onClick={() => run(() => updateProgram(programId, { status: 'PUBLISHED' }), t('restored', locale))}>
              {t('restoreCourse', locale)}
            </Button>
          ) : null}
          {!readOnly && course.status !== 'ARCHIVED' ? (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() =>
                setConfirm({
                  title: t('archiveCourse', locale),
                  body: t('archiveCourseBody', locale),
                  onConfirm: () => run(() => updateProgram(programId, { status: 'ARCHIVED' }), t('archived', locale)),
                })
              }
            >
              {t('archive', locale)}
            </Button>
          ) : null}
        </div>
        <form
          className="ccm-toolbar"
          onSubmit={async (event) => {
            event.preventDefault();
            if (searchQ.trim().length < 2) return;
            try {
              setSearchResults(await searchCourse(programId, searchQ.trim()));
            } catch (err) {
              setError(getApiErrorMessage(err, t('searchFailed', locale)));
            }
          }}
        >
          <FormInput id="course-search" label={t('searchCourse', locale)} value={searchQ} onChange={(e) => setSearchQ(e.target.value)} />
          <Button type="submit" variant="outline">{t('search', locale)}</Button>
        </form>
        {searchResults && !searchResults.groups?.length ? <p className="ccm-empty">{t('noResults', locale)}</p> : null}
        {searchResults?.groups?.length ? (
          <div className="ccm-search-results">
            {searchResults.groups.map((group) => (
              <div key={group.type}>
                <strong>{courseSearchTypeLabel(group.type, locale)}</strong>
                <ul>
                  {group.items.map((item) => (
                    <li key={`${group.type}-${item.id}`}>
                      <button type="button" className="link" onClick={() => setTab(item.section || 'overview')}>
                        {item.title}
                      </button>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        ) : null}
        {!readOnly ? (
          <div className="ccm-quick">
            <Button type="button" variant="outline" className="btn--sm" onClick={() => { setTab('cohorts'); setDrawer('cohort'); }}>{t('addCohort', locale)}</Button>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => { setTab('trainers'); setDrawer('trainer'); }}>{t('assignTrainer', locale)}</Button>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => { setTab('trainees'); setDrawer('enroll'); }}>{t('enrollTrainees', locale)}</Button>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => { setTab('sessions'); setDrawer('session'); }}>{t('createSession', locale)}</Button>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => setTab('attendance')}>{t('recordAttendance', locale)}</Button>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => setTab('lectures')}>{t('lectures', locale)}</Button>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => setTab('materials')}>{t('materials', locale)}</Button>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => setTab('tasks')}>{t('tasks', locale)}</Button>
          </div>
        ) : null}
      </header>

      <nav className="ccm-nav" aria-label={t('sections', locale)}>
        <label className="ccm-nav__mobile">
          <span>{t('section', locale)}</span>
          <select value={tab} onChange={(event) => setTab(event.target.value)}>
            {COURSE_NAV_GROUPS.flatMap((group) =>
              group.tabs.map((item) => (
                <option key={item.id} value={item.id}>
                  {(isEn ? group.en : group.ar) + ' · ' + (isEn ? item.en : item.ar)}
                </option>
              ))
            )}
          </select>
        </label>
        <div className="ccm-nav__desktop">
          {COURSE_NAV_GROUPS.map((group) => (
            <div className="ccm-nav__group" key={group.id}>
              <p className="ccm-nav__label">{isEn ? group.en : group.ar}</p>
              <div className="ccm-nav__tabs">
                {group.tabs.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    className="ccm-nav__tab"
                    aria-current={tab === item.id ? 'page' : undefined}
                    onClick={() => setTab(item.id)}
                  >
                    {isEn ? item.en : item.ar}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </nav>

      {error ? <p className="ccm-error" role="alert">{error}</p> : null}
      {message ? <p className="ccm-success" role="status">{message}</p> : null}

      <Suspense fallback={<RouteFallback />}>
        {tab === 'overview' ? <OverviewPanel course={course} overview={overview} cohorts={cohorts} onOpen={setTab} locale={locale} /> : null}
        {tab === 'cohorts' ? (
          <CohortsPanel
            programId={programId}
            cohorts={cohorts}
            readOnly={readOnly}
            drawer={drawer}
            setDrawer={openDrawer}
            error={error}
            onChanged={refresh}
            setError={setError}
            setMessage={setMessage}
            setConfirm={setConfirm}
            locale={locale}
          />
        ) : null}
        {tab === 'trainers' ? (
          <TrainersPanel
            course={course}
            cohorts={cohorts}
            programId={programId}
            readOnly={readOnly}
            drawer={drawer}
            setDrawer={openDrawer}
            error={error}
            onChanged={refresh}
            setError={setError}
            setMessage={setMessage}
            setConfirm={setConfirm}
            locale={locale}
          />
        ) : null}
        {tab === 'trainees' ? (
          <TraineesPanel
            programId={programId}
            organizationId={course.organizationId}
            cohorts={cohorts}
            readOnly={readOnly}
            drawer={drawer}
            setDrawer={openDrawer}
            error={error}
            setError={setError}
            setMessage={setMessage}
            setConfirm={setConfirm}
            locale={locale}
          />
        ) : null}
        {tab === 'sessions' ? (
          <SessionsPanel
            programId={programId}
            cohorts={cohorts}
            readOnly={readOnly}
            drawer={drawer}
            setDrawer={openDrawer}
            error={error}
            setError={setError}
            setMessage={setMessage}
            setConfirm={setConfirm}
            onOpenAttendance={(sessionId) => { setAttendanceSession(sessionId); setTab('attendance'); }}
            locale={locale}
          />
        ) : null}
        {tab === 'attendance' ? (
          <AttendancePanel programId={programId} initialSessionId={attendanceSession} readOnly={readOnly} setError={setError} setMessage={setMessage} setConfirm={setConfirm} locale={locale} />
        ) : null}
        {tab === 'lectures' ? (
          <section className="ccm-panel">
            <h2>{t('recordedLectures', locale)}</h2>
            <RecordedLecturesManager
              programId={programId}
              canManage={!readOnly}
              sessions={lectureSessions}
              viewBasePath={`/admin/training-courses/${programId}/lectures`}
            />
          </section>
        ) : null}
        {tab === 'materials' ? (
          <section className="ccm-panel">
            <h2>{t('learningMaterials', locale)}</h2>
            <CourseMaterialsManager programId={programId} canManage={!readOnly} />
          </section>
        ) : null}
        {tab === 'tasks' ? (
          <section className="ccm-panel">
            <h2>{t('courseTasks', locale)}</h2>
            <CourseTasksManager programId={programId} canManage={!readOnly} canGrade={!readOnly} />
          </section>
        ) : null}
        {tab === 'pretest' || tab === 'posttest' ? (
          <AssessmentPanel programId={programId} kind={tab === 'pretest' ? 'pre' : 'post'} readOnly={readOnly} setError={setError} setMessage={setMessage} locale={locale} />
        ) : null}
        {tab === 'evaluation' ? <EvaluationPanel programId={programId} readOnly={readOnly} setError={setError} setMessage={setMessage} onChanged={refresh} locale={locale} /> : null}
        {tab === 'progress' ? <ProgressPanel programId={programId} cohorts={cohorts} readOnly={readOnly} setError={setError} setMessage={setMessage} setConfirm={setConfirm} locale={locale} /> : null}
        {tab === 'finalization' ? (
          <FinalizationPanel programId={programId} cohorts={cohorts} readOnly={readOnly} isAdmin={isAdmin} setMessage={setMessage} locale={locale} />
        ) : null}
        {tab === 'activity' ? <ActivityPanel programId={programId} setError={setError} locale={locale} /> : null}
        {tab === 'settings' ? (
          <SettingsPanel
            course={course}
            programId={programId}
            readOnly={readOnly}
            busy={busy}
            locale={locale}
            onEdit={() => navigate(`/admin/training-courses/${programId}/edit`)}
            onPublish={() => run(() => publishProgram(programId), t('published', locale))}
            onUnpublish={() =>
              setConfirm({
                title: t('unpublishTitle', locale),
                body: t('unpublishBody', locale),
                onConfirm: () => run(() => updateProgram(programId, { status: 'DRAFT' }), t('unpublished', locale)),
              })
            }
            onToggleEnrollment={(open) =>
              run(
                () => updateProgram(programId, { enrollment_open: open }),
                open ? t('enrollmentOpened', locale) : t('enrollmentClosed', locale)
              )
            }
            onArchive={() =>
              setConfirm({
                title: t('archiveCourse', locale),
                body: t('archiveCourseBody', locale),
                onConfirm: () => run(() => updateProgram(programId, { status: 'ARCHIVED' }), t('archived', locale)),
              })
            }
            onRestore={() => run(() => updateProgram(programId, { status: 'PUBLISHED' }), t('restored', locale))}
          />
        ) : null}
      </Suspense>

      <ConfirmationModal
        open={Boolean(confirm)}
        title={confirm?.title || ''}
        message={confirm?.body || ''}
        confirmLabel={t('confirm', locale)}
        cancelLabel={t('cancel', locale)}
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          const action = confirm?.onConfirm;
          setConfirm(null);
          if (action) await action();
        }}
      />
      <AppModal open={Boolean(preview)} onClose={() => setPreview(null)} title={t('previewTitle', locale)} size="lg">
        {preview ? (
          <div className="ccm-info">
            <div><strong>{t('title', locale)}</strong><p>{preview.title}</p></div>
            <div><strong>{t('status', locale)}</strong><p>{courseLabel(preview.status, locale)}</p></div>
            <div><strong>{t('deliveryMode', locale)}</strong><p>{courseLabel(preview.deliveryMode, locale)}</p></div>
            <div><strong>{t('cohorts', locale)}</strong><p>{(preview.cohorts || []).map((cohort) => cohort.name).join(locale === 'en' ? ', ' : '، ') || '—'}</p></div>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>{t('upcomingSessions', locale)}</strong>
              <ul>
                {(preview.sessions || []).slice(0, 8).map((session) => (
                  <li key={session.id}>{session.title} — {formatWhen(session.startsAt, locale)} — {courseLabel(session.status, locale)}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
      </AppModal>
    </div>
  );
}

function OverviewPanel({ course, overview, cohorts, onOpen, locale = 'ar' }) {
  const metrics = overview?.metrics || {};
  const domains = parseCourseDomains(course);
  return (
    <div className="stack-lg" style={{ display: 'grid', gap: '0.75rem' }}>
      <div className="ccm-grid">
        <Metric label={t('enrolledTrainees', locale)} value={metrics.enrolledTrainees} help={courseDefinition('enrolledTrainees', locale)} />
        <Metric label={t('activeTrainees', locale)} value={metrics.activeTrainees} help={courseDefinition('activeTrainees', locale)} />
        <Metric label={t('completedTrainees', locale)} value={metrics.completedTrainees} help={courseDefinition('completedTrainees', locale)} />
        <Metric label={t('trainers', locale)} value={metrics.trainers} />
        <Metric label={t('cohorts', locale)} value={metrics.cohorts ?? cohorts.length} />
        <Metric label={t('scheduledSessions', locale)} value={metrics.scheduledSessions} />
        <Metric label={t('completedSessions', locale)} value={metrics.completedSessions} />
        <Metric label={t('plannedHours', locale)} value={metrics.plannedHours ?? '—'} />
        <Metric label={t('recognizedHours', locale)} value={metrics.recognizedHours ?? '—'} help={courseDefinition('recognizedHours', locale)} />
        <Metric label={t('attendanceRate', locale)} value={metrics.attendanceRate == null ? '—' : `${metrics.attendanceRate}%`} help={courseDefinition('attendanceRate', locale)} />
        <Metric label={t('taskSubmissionRate', locale)} value={metrics.taskSubmissionRate == null ? '—' : `${metrics.taskSubmissionRate}%`} help={courseDefinition('taskSubmissionRate', locale)} />
        <Metric label={t('pendingCorrections', locale)} value={metrics.pendingCorrections} />
        <Metric label={t('preParticipation', locale)} value={metrics.preParticipation ? `${metrics.preParticipation.completed}/${metrics.preParticipation.assigned}` : '—'} />
        <Metric label={t('postParticipation', locale)} value={metrics.postParticipation ? `${metrics.postParticipation.completed}/${metrics.postParticipation.assigned}` : '—'} />
        <Metric label={t('eligible', locale)} value={metrics.completionEligibility?.eligible ?? '—'} />
      </div>

      <section className="ccm-panel">
        <h2>{t('courseSummary', locale)}</h2>
        <div className="ccm-info">
          <div><strong>{t('domains', locale)}</strong><p>{domains.join(' • ') || '—'}</p></div>
          <div><strong>{t('level', locale)}</strong><p>{courseLabel(course.level, locale)}</p></div>
          <div><strong>{t('language', locale)}</strong><p>{courseLabel(course.language, locale)}</p></div>
          <div><strong>{t('deliveryMode', locale)}</strong><p>{courseLabel(course.deliveryMode, locale)}</p></div>
          <div><strong>{t('requiredAttendance', locale)}</strong><p>{course.requiredAttendancePct != null ? `${course.requiredAttendancePct}%` : '—'}</p></div>
          <div><strong>{t('capacity', locale)}</strong><p>{course.maxParticipants ?? '—'}</p></div>
        </div>
        <MultilineBlock text={course.description} />
      </section>

      <section className="ccm-panel">
        <h2>{t('health', locale)}</h2>
        {(overview?.health || []).length ? (
          <ul>
            {overview.health.map((item) => (
              <li key={item.code}>
                <button type="button" className="link" onClick={() => onOpen(item.section)}>
                  {courseHealthLabel(item.code, locale)} — {item.count}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ccm-empty">{t('noAlerts', locale)}</p>
        )}
      </section>

      <section className="ccm-panel">
        <h2>{t('upcomingSessions', locale)}</h2>
        {(overview?.upcomingSessions || []).length ? (
          <ul>
            {overview.upcomingSessions.map((session) => (
              <li key={session.id}>{session.title} — {formatWhen(session.startsAt, locale)} — {courseLabel(session.status, locale)}</li>
            ))}
          </ul>
        ) : (
          <p className="ccm-empty">{t('noUpcoming', locale)}</p>
        )}
      </section>

      <section className="ccm-panel">
        <h2>{t('completionRequirements', locale)}</h2>
        <div className="ccm-info">
          <div><strong>{t('requiredHours', locale)}</strong><p>{overview?.completionRequirements?.requiredHours ?? '—'}</p></div>
          <div><strong>{t('requiredAttendance', locale)}</strong><p>{overview?.completionRequirements?.requiredAttendancePct != null ? `${overview.completionRequirements.requiredAttendancePct}%` : '—'}</p></div>
          <div><strong>{t('preAssessment', locale)}</strong><p>{overview?.completionRequirements?.requiresPreTest ? t('required', locale) : t('optional', locale)}</p></div>
          <div><strong>{t('postAssessment', locale)}</strong><p>{overview?.completionRequirements?.requiresPostTest ? t('required', locale) : t('optional', locale)}</p></div>
          <div><strong>{t('tasksRequired', locale)}</strong><p>{overview?.completionRequirements?.requiresTasks ? t('required', locale) : t('optional', locale)}</p></div>
          <div><strong>{t('finalEvaluation', locale)}</strong><p>{overview?.completionRequirements?.requiresEvaluation ? t('required', locale) : t('optional', locale)}</p></div>
        </div>
      </section>

      <section className="ccm-panel">
        <h2>{t('recentActivity', locale)}</h2>
        {(overview?.recentActivity || []).length ? (
          <ul>
            {overview.recentActivity.map((item) => (
              <li key={item.id}>
                <button type="button" className="link" onClick={() => onOpen('activity')}>
                  {courseActionLabel(item.actionType, locale, item)} — {item.actorName || t('system', locale)} — {formatWhen(item.createdAt, locale)}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ccm-empty">{t('noActivity', locale)}</p>
        )}
      </section>
    </div>
  );
}

function Metric({ label, value, help }) {
  return (
    <article className="ccm-metric">
      <span>{label}</span>
      <strong>{value ?? '—'}</strong>
      {help ? <small className="ccm-help">{help}</small> : null}
    </article>
  );
}

function CohortsPanel({ programId, cohorts, readOnly, drawer, setDrawer, error, onChanged, setError, setMessage, setConfirm, locale = 'ar' }) {
  const [form, setForm] = useState({ name: '', branch_id: '', start_date: '', end_date: '', capacity: '', status: 'DRAFT' });
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    if (drawer === 'cohort-edit' && editing) {
      setForm({
        name: editing.name || '',
        branch_id: editing.branchId || '',
        start_date: editing.startDate ? String(editing.startDate).slice(0, 10) : '',
        end_date: editing.endDate ? String(editing.endDate).slice(0, 10) : '',
        capacity: editing.capacity ?? '',
        status: editing.status || 'DRAFT',
      });
    }
    if (drawer === 'cohort') {
      setForm({ name: '', branch_id: '', start_date: '', end_date: '', capacity: '', status: 'DRAFT' });
    }
  }, [drawer, editing]);

  return (
    <section className="ccm-panel">
      <div className="ccm-toolbar" style={{ justifyContent: 'space-between' }}>
        <h2>{t('cohorts', locale)}</h2>
        {!readOnly ? <Button type="button" variant="primary" onClick={() => { setEditing(null); setDrawer('cohort'); }}>{t('createCohort', locale)}</Button> : null}
      </div>
      {cohorts.length ? (
        <div className="ccm-table-wrap">
          <table className="ccm-table">
            <thead>
              <tr>
                <th>{t('cohort', locale)}</th>
                <th>{t('status', locale)}</th>
                <th>{t('capacity', locale)}</th>
                <th>{t('enrolled', locale)}</th>
                <th>{t('seats', locale)}</th>
                <th>{t('period', locale)}</th>
                <th>{t('actions', locale)}</th>
              </tr>
            </thead>
            <tbody>
              {cohorts.map((cohort) => {
                const used = cohort.capacity ? Math.min(100, Math.round(((cohort.enrolledCount || 0) / cohort.capacity) * 100)) : 0;
                return (
                  <tr key={cohort.id}>
                    <td>{cohort.name}{cohort.code ? <div dir="ltr">{cohort.code}</div> : null}</td>
                    <td>{courseLabel(cohort.status, locale)}</td>
                    <td>{cohort.capacity ?? '—'}</td>
                    <td>{cohort.enrolledCount ?? 0}</td>
                    <td>
                      {cohort.availableSeats ?? '—'}
                      {cohort.capacity ? <div className="ccm-capacity"><span style={{ width: `${used}%` }} /></div> : null}
                    </td>
                    <td>{formatTrainingDateAr(cohort.startDate, locale) || '—'} — {formatTrainingDateAr(cohort.endDate, locale) || '—'}</td>
                    <td>
                      {!readOnly ? (
                        <div className="ccm-toolbar">
                          <Button type="button" variant="outline" className="btn--sm" onClick={() => { setEditing(cohort); setDrawer('cohort-edit'); }}>{t('edit', locale)}</Button>
                          {cohort.status === 'DRAFT' || cohort.status === 'CANCELLED' ? (
                            <Button type="button" variant="outline" className="btn--sm" onClick={async () => {
                              try {
                                await updateCohort(cohort.id, { status: 'OPEN' });
                                setMessage(t('enrollmentOpened', locale));
                                await onChanged();
                              } catch (err) {
                                setError(getApiErrorMessage(err, t('cohortSaveFailed', locale)));
                              }
                            }}>{t('openEnrollment', locale)}</Button>
                          ) : null}
                          {cohort.status === 'OPEN' ? (
                            <Button type="button" variant="outline" className="btn--sm" onClick={async () => {
                              try {
                                await updateCohort(cohort.id, { status: 'IN_PROGRESS' });
                                setMessage(t('enrollmentClosed', locale));
                                await onChanged();
                              } catch (err) {
                                setError(getApiErrorMessage(err, t('cohortSaveFailed', locale)));
                              }
                            }}>{t('closeEnrollment', locale)}</Button>
                          ) : null}
                          {cohort.status !== 'ARCHIVED' ? (
                            <Button
                              type="button"
                              variant="outline"
                              className="btn--sm"
                              onClick={() =>
                                setConfirm({
                                  title: t('archiveCohort', locale),
                                  body: `${t('archiveCohortBody', locale)} ${cohort.name}`,
                                  onConfirm: async () => {
                                    try {
                                      await updateCohort(cohort.id, { status: 'ARCHIVED', reason: t('archiveCohortReason', locale) });
                                      setMessage(t('cohortArchived', locale));
                                      await onChanged();
                                    } catch (err) {
                                      setError(getApiErrorMessage(err, t('cohortArchiveFailed', locale)));
                                    }
                                  },
                                })
                              }
                            >
                              {t('archive', locale)}
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              className="btn--sm"
                              onClick={async () => {
                                try {
                                  await updateCohort(cohort.id, { status: 'OPEN' });
                                  setMessage(t('cohortRestored', locale));
                                  await onChanged();
                                } catch (err) {
                                  setError(getApiErrorMessage(err, t('cohortRestoreFailed', locale)));
                                }
                              }}
                            >
                              {t('restore', locale)}
                            </Button>
                          )}
                        </div>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="ccm-empty">{t('noCohorts', locale)}</p>
      )}

      <CourseDrawer
        open={drawer === 'cohort' || drawer === 'cohort-edit'}
        title={drawer === 'cohort-edit' ? t('editCohort', locale) : t('createCohort', locale)}
        onClose={() => setDrawer(null)}
        closeLabel={t('close', locale)} error={error}
      >
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            try {
              const payload = {
                name: form.name.trim(),
                branch_id: form.branch_id || null,
                start_date: form.start_date || null,
                end_date: form.end_date || null,
                capacity: form.capacity !== '' ? Number(form.capacity) : null,
                status: form.status,
              };
              if (drawer === 'cohort-edit' && editing) await updateCohort(editing.id, payload);
              else await createCohort(programId, payload);
              setDrawer(null);
              setMessage(drawer === 'cohort-edit' ? t('cohortUpdated', locale) : t('cohortCreated', locale));
              await onChanged();
            } catch (err) {
              setError(getApiErrorMessage(err, t('cohortSaveFailed', locale)));
            }
          }}
        >
          <FormInput id="cohort-name" label={t('cohortName', locale)} required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
          <FormInput id="cohort-capacity" label={t('capacity', locale)} type="number" min="1" value={form.capacity} onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))} />
          <FormInput id="cohort-start" label={t('startDate', locale)} type="date" value={form.start_date} onChange={(e) => setForm((p) => ({ ...p, start_date: e.target.value }))} />
          <FormInput id="cohort-end" label={t('endDate', locale)} type="date" value={form.end_date} onChange={(e) => setForm((p) => ({ ...p, end_date: e.target.value }))} />
          <FormSelect id="cohort-status" label={t('status', locale)} value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}>
            {['DRAFT', 'OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'ARCHIVED'].map((status) => (
              <option key={status} value={status}>{courseLabel(status, locale)}</option>
            ))}
          </FormSelect>
          <Button type="submit" variant="primary" disabled={!form.name.trim()}>{t('save', locale)}</Button>
        </form>
      </CourseDrawer>
    </section>
  );
}

function TrainersPanel({ course, cohorts, programId, readOnly, drawer, setDrawer, error, onChanged, setError, setMessage, setConfirm, locale = 'ar' }) {
  const [trainers, setTrainers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [form, setForm] = useState(emptyTrainerForm);
  const editing = drawer === 'trainer-edit';

  const load = useCallback(async () => {
    const [trainerRows, assignmentRows] = await Promise.all([
      readOnly ? Promise.resolve([]) : listMembers(course.organizationId, { role_code: 'trainer' }),
      listTrainerAssignments(course.organizationId),
    ]);
    setTrainers(Array.isArray(trainerRows) ? trainerRows : []);
    setAssignments(
      (Array.isArray(assignmentRows) ? assignmentRows : []).filter(
        (row) => String(row.trainingProgramId || row.training_program_id) === String(programId)
      )
    );
  }, [course.organizationId, programId, readOnly]);

  useEffect(() => {
    load().catch((err) => setError(getApiErrorMessage(err, t('trainersLoadFailed', locale))));
  }, [load, setError]);

  useEffect(() => {
    if (drawer === 'trainer') setForm(emptyTrainerForm());
  }, [drawer]);

  const activeKeys = new Set(assignments.filter((row) => row.isActive !== false).map((row) => `${row.trainerUserId}:${row.trainingCohortId || ''}`));

  function edit(row) {
    setForm({
      trainer_user_id: row.trainerUserId,
      training_cohort_id: row.trainingCohortId || '',
      is_lead_trainer: Boolean(row.isLeadTrainer),
      permissions: defaultPermissions(row.permissions || {}),
    });
    setDrawer('trainer-edit');
  }

  async function restore(row) {
    try {
      await assignTrainerToCourse(course.organizationId, {
        trainer_user_id: row.trainerUserId,
        training_program_id: programId,
        training_cohort_id: row.trainingCohortId || null,
        is_lead_trainer: Boolean(row.isLeadTrainer),
        ...defaultPermissions(row.permissions || {}),
      });
      setMessage(t('trainerAssigned', locale));
      await load();
      await onChanged();
    } catch (err) {
      setError(getApiErrorMessage(err, t('trainerAssignFailed', locale)));
    }
  }

  return (
    <section className="ccm-panel">
      <div className="ccm-toolbar" style={{ justifyContent: 'space-between' }}>
        <h2>{t('trainerDirectory', locale)}</h2>
        {!readOnly ? <Button type="button" variant="primary" onClick={() => setDrawer('trainer')}>{t('assignTrainer', locale)}</Button> : null}
      </div>
      {assignments.length ? (
        <div className="ccm-table-wrap">
          <table className="ccm-table">
            <thead>
              <tr>
                <th>{t('trainer', locale)}</th>
                <th>{t('role', locale)}</th>
                <th>{t('cohort', locale)}</th>
                <th>{t('status', locale)}</th>
                <th>{t('assignedAt', locale)}</th>
                <th>{t('actions', locale)}</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map((row) => {
                const active = row.isActive !== false;
                return (
                  <tr key={row.id}>
                    <td>{row.trainer?.full_name || row.trainer?.fullName || row.trainerName || '—'}</td>
                    <td>{row.isLeadTrainer ? t('leadRole', locale) : t('trainerRole', locale)}</td>
                    <td>{row.cohort?.name || t('allCohorts', locale)}</td>
                    <td>{active ? courseLabel('ACTIVE', locale) : t('revoked', locale)}</td>
                    <td>{formatWhen(row.assignedAt || row.assigned_at, locale)}</td>
                    <td>
                      {!readOnly && active ? (
                        <div className="ccm-toolbar">
                          <Button type="button" variant="outline" className="btn--sm" onClick={() => edit(row)}>{t('edit', locale)}</Button>
                          <Button
                            type="button"
                            variant="outline"
                            className="btn--sm"
                            onClick={() =>
                              setConfirm({
                                title: t('revokeTrainerTitle', locale),
                                body: t('revokeTrainerBody', locale),
                                onConfirm: async () => {
                                  try {
                                    await revokeTrainerAssignment(course.organizationId, row.id);
                                    setMessage(t('assignmentRevoked', locale));
                                    await load();
                                    await onChanged();
                                  } catch (err) {
                                    setError(getApiErrorMessage(err, t('revokeFailed', locale)));
                                  }
                                },
                              })
                            }
                          >
                            {t('revokeAssignment', locale)}
                          </Button>
                        </div>
                      ) : null}
                      {!readOnly && !active && !activeKeys.has(`${row.trainerUserId}:${row.trainingCohortId || ''}`) ? (
                        <Button type="button" variant="outline" className="btn--sm" onClick={() => restore(row)}>{t('restore', locale)}</Button>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="ccm-empty">{t('noTrainers', locale)}</p>
      )}
      <CourseDrawer open={drawer === 'trainer' || editing} title={editing ? t('editAssignment', locale) : t('assignTrainer', locale)} onClose={() => setDrawer(null)} closeLabel={t('close', locale)} error={error}>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            try {
              await assignTrainerToCourse(course.organizationId, {
                trainer_user_id: form.trainer_user_id,
                training_program_id: programId,
                training_cohort_id: form.training_cohort_id || null,
                is_lead_trainer: form.is_lead_trainer,
                ...form.permissions,
              });
              setDrawer(null);
              setMessage(editing ? t('assignmentUpdated', locale) : t('trainerAssigned', locale));
              await load();
              await onChanged();
            } catch (err) {
              setError(getApiErrorMessage(err, t('trainerAssignFailed', locale)));
            }
          }}
        >
          <FormSelect id="trainer" label={t('trainer', locale)} required disabled={editing} value={form.trainer_user_id} onChange={(e) => setForm((p) => ({ ...p, trainer_user_id: e.target.value }))}>
            <option value="">{t('chooseTrainer', locale)}</option>
            {trainers.map((trainer) => (
              <option key={trainer.userId} value={trainer.userId}>{trainer.fullName || trainer.email}</option>
            ))}
            {editing && !trainers.some((trainer) => trainer.userId === form.trainer_user_id) ? (
              <option value={form.trainer_user_id}>{assignments.find((row) => row.trainerUserId === form.trainer_user_id)?.trainer?.full_name || form.trainer_user_id}</option>
            ) : null}
          </FormSelect>
          <FormSelect id="trainer-cohort" label={t('cohort', locale)} disabled={editing} value={form.training_cohort_id} onChange={(e) => setForm((p) => ({ ...p, training_cohort_id: e.target.value }))}>
            <option value="">{t('allCohorts', locale)}</option>
            {cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
          </FormSelect>
          <label style={{ display: 'block', marginBottom: '0.75rem' }}>
            <input type="checkbox" checked={form.is_lead_trainer} onChange={(e) => setForm((p) => ({ ...p, is_lead_trainer: e.target.checked }))} />
            {' '}{t('leadTrainerFlag', locale)}
          </label>
          <fieldset style={{ border: 0, padding: 0, margin: '0 0 1rem' }}>
            <legend><strong>{t('permissions', locale)}</strong></legend>
            {TRAINER_PERMISSIONS.map((key) => (
              <label key={key} style={{ display: 'block' }}>
                <input
                  type="checkbox"
                  checked={Boolean(form.permissions[key])}
                  onChange={(e) => setForm((p) => ({ ...p, permissions: { ...p.permissions, [key]: e.target.checked } }))}
                />
                {' '}{t(key, locale)}
              </label>
            ))}
          </fieldset>
          <Button type="submit" variant="primary" disabled={!form.trainer_user_id}>{t('saveAssignment', locale)}</Button>
        </form>
      </CourseDrawer>
    </section>
  );
}

function TraineesPanel({ programId, organizationId, cohorts, readOnly, drawer, setDrawer, error, setError, setMessage, setConfirm, locale = 'ar' }) {
  const [roster, setRoster] = useState({ items: [], total: 0, page: 1 });
  const [q, setQ] = useState('');
  const [cohortId, setCohortId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [members, setMembers] = useState([]);
  const [memberQ, setMemberQ] = useState('');
  const [selected, setSelected] = useState([]);
  const [targetCohort, setTargetCohort] = useState('');
  const [profile, setProfile] = useState(null);
  const [reason, setReason] = useState('');
  const [moveTarget, setMoveTarget] = useState('');
  const [reopenReason, setReopenReason] = useState('');
  const openCohorts = cohorts.filter((cohort) => !['ARCHIVED', 'CANCELLED', 'COMPLETED'].includes(cohort.status));
  const startAction = (id, next) => {
    setMoveTarget(id);
    setReason('');
    setTargetCohort('');
    setDrawer(next);
  };
  const visibleMembers = members.filter((member) => {
    const hay = `${member.fullName || ''} ${member.email || ''}`.toLowerCase();
    return !memberQ.trim() || hay.includes(memberQ.trim().toLowerCase());
  });

  const load = useCallback(async () => {
    const data = await listProgramRoster(programId, { page, limit: 20, q, cohortId, status });
    setRoster(data || { items: [], total: 0, page: 1 });
  }, [programId, page, q, cohortId, status]);

  useEffect(() => {
    load().catch((err) => setError(getApiErrorMessage(err, t('traineesLoadFailed', locale))));
  }, [load, setError]);

  useEffect(() => {
    if (!organizationId) return;
    listMembers(organizationId, { role_code: 'trainee' })
      .then((rows) => setMembers(Array.isArray(rows) ? rows : []))
      .catch(() => setMembers([]));
  }, [organizationId]);

  return (
    <section className="ccm-panel">
      <div className="ccm-toolbar" style={{ justifyContent: 'space-between' }}>
        <h2>{t('traineeCenter', locale)}</h2>
        {!readOnly ? <Button type="button" variant="primary" onClick={() => setDrawer('enroll')}>{t('bulkEnroll', locale)}</Button> : null}
      </div>
      <div className="ccm-toolbar">
        <FormInput id="trainee-q" label={t('search', locale)} value={q} onChange={(e) => { setPage(1); setQ(e.target.value); }} />
        <FormSelect id="trainee-cohort" label={t('cohort', locale)} value={cohortId} onChange={(e) => { setPage(1); setCohortId(e.target.value); }}>
          <option value="">{t('allCohorts', locale)}</option>
          {cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
        </FormSelect>
        <FormSelect id="trainee-status" label={t('status', locale)} value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
          <option value="">{t('allStatuses', locale)}</option>
          {['ACTIVE', 'APPROVED', 'PENDING', 'INVITED', 'REQUIREMENTS_COMPLETED', 'COMPLETED', 'NOT_COMPLETED', 'WITHDRAWN', 'REJECTED'].map((item) => <option key={item} value={item}>{courseLabel(item, locale)}</option>)}
        </FormSelect>
      </div>
      {roster.items?.length ? (
        <div className="ccm-table-wrap">
          <table className="ccm-table">
            <thead>
              <tr>
                <th>{t('trainee', locale)}</th>
                <th>{t('email', locale)}</th>
                <th>{t('cohort', locale)}</th>
                <th>{t('status', locale)}</th>
                <th>{t('attendance', locale)}</th>
                <th>{t('hours', locale)}</th>
                <th>{t('completion', locale)}</th>
                <th>{t('actions', locale)}</th>
              </tr>
            </thead>
            <tbody>
              {roster.items.map((row) => (
                <tr key={row.id}>
                  <td>{row.fullName || '—'}</td>
                  <td dir="ltr">{row.email || '—'}</td>
                  <td>{row.cohortName || '—'}</td>
                  <td>{courseLabel(row.status, locale)}</td>
                  <td>{row.attendancePct == null ? '—' : `${row.attendancePct}%`}</td>
                  <td>{row.hoursCompleted ?? '—'}</td>
                  <td>{row.completionPct == null ? '—' : `${row.completionPct}%`}</td>
                  <td>
                    <div className="ccm-toolbar">
                      <Button type="button" variant="outline" className="btn--sm" onClick={async () => {
                        try { setProfile(await getTraineeProfile(programId, row.id)); }
                        catch (err) { setError(getApiErrorMessage(err, t('profileFailed', locale))); }
                      }}>{t('profile', locale)}</Button>
                      {!readOnly && ['WITHDRAWN', 'REJECTED', 'PENDING', 'INVITED', 'NEEDS_UPDATE', 'APPROVED'].includes(row.status) ? (
                        <Button type="button" variant="outline" className="btn--sm" onClick={() => startAction(row.id, 'restore-enroll')}>{t('restoreEnrollment', locale)}</Button>
                      ) : null}
                      {!readOnly && !['WITHDRAWN', 'REJECTED', 'COMPLETED', 'REQUIREMENTS_COMPLETED'].includes(row.status) ? (
                        <>
                          <Button type="button" variant="outline" className="btn--sm" onClick={() => startAction(row.id, 'transfer')}>{t('move', locale)}</Button>
                          <Button type="button" variant="outline" className="btn--sm" onClick={() => startAction(row.id, 'cancel-enroll')}>{t('cancelEnrollment', locale)}</Button>
                        </>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="ccm-empty">{t('noTrainees', locale)}</p>
      )}
      <div className="ccm-toolbar">
        <Button type="button" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>{t('previous', locale)}</Button>
        <span>{t('page', locale)} {page} — {t('total', locale)} {roster.total || 0}</span>
        <Button type="button" variant="outline" disabled={page * 20 >= (roster.total || 0)} onClick={() => setPage((p) => p + 1)}>{t('next', locale)}</Button>
      </div>

      <CourseDrawer open={drawer === 'enroll'} title={t('enrollTrainees', locale)} onClose={() => setDrawer(null)} closeLabel={t('close', locale)} error={error}>
        <FormSelect id="bulk-cohort" label={t('cohort', locale)} value={targetCohort} onChange={(e) => setTargetCohort(e.target.value)}>
          <option value="">{t('chooseCohort', locale)}</option>
          {openCohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
        </FormSelect>
        <FormInput id="member-q" label={t('searchTrainees', locale)} value={memberQ} onChange={(e) => setMemberQ(e.target.value)} />
        <div className="ccm-toolbar">
          <span>{t('selectedCount', locale)}: {selected.length}</span>
          <Button type="button" variant="outline" className="btn--sm" onClick={() => setSelected((prev) => [...new Set([...prev, ...visibleMembers.map((m) => m.userId)])].slice(0, 50))}>{t('selectAll', locale)}</Button>
          <Button type="button" variant="outline" className="btn--sm" onClick={() => setSelected([])}>{t('clearSelection', locale)}</Button>
        </div>
        <div style={{ maxHeight: 280, overflow: 'auto' }}>
          {visibleMembers.map((member) => (
            <label key={member.userId} style={{ display: 'block' }}>
              <input
                type="checkbox"
                checked={selected.includes(member.userId)}
                onChange={(e) =>
                  setSelected((prev) => (e.target.checked ? [...prev, member.userId] : prev.filter((id) => id !== member.userId)))
                }
              />
              {' '}{member.fullName || member.email}
            </label>
          ))}
        </div>
        <Button
          type="button"
          variant="primary"
          disabled={!targetCohort || !selected.length}
          onClick={async () => {
            try {
              const result = await bulkEnroll(targetCohort, { user_ids: selected, status: 'ACTIVE' });
              setMessage(`${t('enrolledOk', locale)}: ${result.createdCount} · ${t('enrolledFailed', locale)}: ${result.failedCount}`);
              setDrawer(null);
              if (result.failedCount) {
                setError(result.results.filter((row) => !row.ok).map((row) => row.message).join(' · '));
              }
              setSelected([]);
              await load();
            } catch (err) {
              setError(getApiErrorMessage(err, t('bulkFailed', locale)));
            }
          }}
        >
          {t('confirmEnroll', locale)}
        </Button>
      </CourseDrawer>

      <CourseDrawer open={drawer === 'transfer'} title={t('transferTrainee', locale)} onClose={() => setDrawer(null)} closeLabel={t('close', locale)} error={error}>
        <FormSelect id="transfer-cohort" label={t('targetCohort', locale)} value={targetCohort} onChange={(e) => setTargetCohort(e.target.value)}>
          <option value="">{t('chooseCohort', locale)}</option>
          {openCohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
        </FormSelect>
        <FormInput id="transfer-reason" label={t('reasonHint', locale)} value={reason} onChange={(e) => setReason(e.target.value)} />
        <Button
          type="button"
          variant="primary"
          disabled={!targetCohort || reason.trim().length < 3}
          onClick={async () => {
            try {
              await transferEnrollment(moveTarget, { target_cohort_id: targetCohort, reason });
              setMessage(t('transferred', locale));
              setDrawer(null);
              await load();
            } catch (err) {
              setError(getApiErrorMessage(err, t('transferFailed', locale)));
            }
          }}
        >
          {t('confirmTransfer', locale)}
        </Button>
      </CourseDrawer>

      <CourseDrawer open={drawer === 'cancel-enroll'} title={t('cancelEnrollment', locale)} onClose={() => setDrawer(null)} closeLabel={t('close', locale)} error={error}>
        <p>{t('cancelEnrollmentBody', locale)}</p>
        <FormInput id="cancel-reason" label={t('reasonHint', locale)} value={reason} onChange={(e) => setReason(e.target.value)} />
        <Button
          type="button"
          variant="primary"
          disabled={reason.trim().length < 3}
          onClick={() =>
            setConfirm({
              title: t('confirmCancelEnrollment', locale),
              body: t('cancelEnrollmentConfirmBody', locale),
              onConfirm: async () => {
                try {
                  await cancelEnrollment(moveTarget, { reason });
                  setMessage(t('enrollmentCancelled', locale));
                  setDrawer(null);
                  await load();
                } catch (err) {
                  setError(getApiErrorMessage(err, t('cancelFailed', locale)));
                }
              },
            })
          }
        >
          {t('continue', locale)}
        </Button>
      </CourseDrawer>

      <CourseDrawer open={drawer === 'restore-enroll'} title={t('restoreEnrollment', locale)} onClose={() => setDrawer(null)} closeLabel={t('close', locale)} error={error}>
        <FormInput id="restore-reason" label={t('reasonHint', locale)} value={reason} onChange={(e) => setReason(e.target.value)} />
        <Button
          type="button"
          variant="primary"
          disabled={reason.trim().length < 3}
          onClick={async () => {
            try {
              await restoreEnrollment(moveTarget, { reason });
              setMessage(t('enrollmentRestored', locale));
              setDrawer(null);
              await load();
            } catch (err) {
              setError(getApiErrorMessage(err, t('actionFailed', locale)));
            }
          }}
        >
          {t('confirm', locale)}
        </Button>
      </CourseDrawer>

      <AppModal open={Boolean(profile)} onClose={() => setProfile(null)} title={t('profileTitle', locale)} size="lg">
        {profile ? (
          <div className="ccm-info">
            <div><strong>{t('name', locale)}</strong><p>{profile.trainee?.fullName}</p></div>
            <div><strong>{t('cohort', locale)}</strong><p>{profile.enrollment?.cohortName}</p></div>
            <div><strong>{t('status', locale)}</strong><p>{courseLabel(profile.enrollment?.status, locale)}</p></div>
            <div><strong>{t('hours', locale)}</strong><p>{profile.progress?.hoursCompleted ?? '—'}</p></div>
            <div><strong>{t('attendance', locale)}</strong><p>{profile.progress?.attendancePct ?? '—'}</p></div>
            <div><strong>{t('readiness', locale)}</strong><p>{profile.eligibility?.eligible ? t('eligible', locale) : t('incomplete', locale)}</p></div>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>{t('missingReasons', locale)}</strong>
              {profile.eligibility?.missingRequirements?.length ? (
                <ul>
                  {profile.eligibility.missingRequirements.map((item) => <li key={item}>{t(item, locale)}</li>)}
                </ul>
              ) : <p>{profile.eligibility ? t('allRequirementsMet', locale) : '—'}</p>}
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>{t('attendance', locale)}</strong>
              <ul>
                {(profile.attendance || []).map((row) => (
                  <li key={row.id}>{row.sessionTitle || t('session', locale)} — {courseLabel(row.status, locale)}</li>
                ))}
              </ul>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>{t('tasks', locale)}</strong>
              <ul>
                {(profile.submissions || []).map((row) => (
                  <li key={row.id}>{row.title} — {courseLabel(row.status, locale)} — {row.score ?? '—'}</li>
                ))}
              </ul>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>{t('assessments', locale)}</strong>
              <ul>
                {(profile.assessments || []).map((row) => (
                  <li key={row.id}>{courseLabel(row.kind, locale)} — {courseLabel(row.status, locale)} — {row.score ?? '—'}</li>
                ))}
              </ul>
            </div>
            {profile.evaluation ? (
              <div style={{ gridColumn: '1 / -1' }}>
                <strong>{t('finalEvaluation', locale)}</strong>
                <p>{courseLabel(profile.evaluation.status, locale)}</p>
                {!readOnly && ['SUBMITTED', 'CLOSED'].includes(profile.evaluation.status) ? (
                  <div className="ccm-toolbar">
                    <FormInput id="reopen-evaluation-reason" label={t('reasonHint', locale)} value={reopenReason} onChange={(e) => setReopenReason(e.target.value)} />
                    <Button type="button" variant="outline" disabled={reopenReason.trim().length < 3} onClick={async () => {
                      try {
                        await reopenEvaluation(profile.evaluation.id, reopenReason);
                        setReopenReason('');
                        setProfile(await getTraineeProfile(programId, profile.enrollment.id));
                        setMessage(t('evaluationReopened', locale));
                      } catch (err) {
                        setProfile(null);
                        setError(getApiErrorMessage(err, t('actionFailed', locale)));
                      }
                    }}>{t('reopenEvaluation', locale)}</Button>
                  </div>
                ) : null}
              </div>
            ) : null}
          </div>
        ) : null}
      </AppModal>
    </section>
  );
}

function SessionsPanel({ programId, cohorts, readOnly, drawer, setDrawer, error, setError, setMessage, setConfirm, onOpenAttendance, locale = 'ar' }) {
  const [sessions, setSessions] = useState([]);
  const [view, setView] = useState('list');
  const [form, setForm] = useState(EMPTY_SESSION);
  const [editing, setEditing] = useState(null);

  useEffect(() => {
    if (drawer === 'session') {
      setEditing(null);
      setForm({ ...EMPTY_SESSION, cohort_id: cohorts.length === 1 ? cohorts[0].id : '' });
    }
  }, [drawer, cohorts]);

  const load = useCallback(async () => {
    setSessions(await listProgramSessions(programId));
  }, [programId]);

  useEffect(() => {
    load().catch((err) => setError(getApiErrorMessage(err, t('sessionsLoadFailed', locale))));
  }, [load, setError]);

  const grouped = useMemo(() => {
    const map = new Map();
    sessions.forEach((session) => {
      const key = toLocalInput(session.startsAt).slice(0, 10);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(session);
    });
    return [...map.entries()];
  }, [sessions]);

  return (
    <section className="ccm-panel">
      <div className="ccm-toolbar" style={{ justifyContent: 'space-between' }}>
        <h2>{t('sessionCenter', locale)}</h2>
        <div className="ccm-toolbar">
          <Button type="button" variant={view === 'list' ? 'primary' : 'outline'} onClick={() => setView('list')}>{t('list', locale)}</Button>
          <Button type="button" variant={view === 'calendar' ? 'primary' : 'outline'} onClick={() => setView('calendar')}>{t('calendar', locale)}</Button>
          {!readOnly ? <Button type="button" variant="primary" onClick={() => { setEditing(null); setDrawer('session'); }}>{t('createSession', locale)}</Button> : null}
        </div>
      </div>
      {view === 'calendar' && sessions.length ? (
        grouped.map(([day, rows]) => (
          <div key={day}>
            <strong>{formatTrainingDateAr(day, locale) || day}</strong>
            <ul>{rows.map((session) => <li key={session.id}>{session.title} — {formatWhen(session.startsAt, locale)}</li>)}</ul>
          </div>
        ))
      ) : sessions.length ? (
        <div className="ccm-table-wrap">
          <table className="ccm-table">
            <thead>
              <tr>
                <th>{t('session', locale)}</th>
                <th>{t('cohort', locale)}</th>
                <th>{t('start', locale)}</th>
                <th>{t('end', locale)}</th>
                <th>{t('hours', locale)}</th>
                <th>{t('status', locale)}</th>
                <th>{t('attendance', locale)}</th>
                <th>{t('actions', locale)}</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((session) => (
                <tr key={session.id}>
                  <td>{session.title}</td>
                  <td>{session.cohortName}</td>
                  <td>{formatWhen(session.startsAt, locale)}</td>
                  <td>{formatWhen(session.endsAt, locale)}</td>
                  <td>{session.hours ?? '—'}</td>
                  <td>{courseLabel(session.status, locale)}</td>
                  <td>{session.presentCount}/{session.attendanceCount}</td>
                  <td>
                    <div className="ccm-toolbar">
                      <Button type="button" variant="outline" className="btn--sm" onClick={() => onOpenAttendance(session.id)}>{t('attendance', locale)}</Button>
                      {!readOnly ? (
                        <>
                          <Button type="button" variant="outline" className="btn--sm" onClick={() => {
                            setEditing(session);
                            setForm({
                              cohort_id: session.cohortId,
                              title: session.title,
                              starts_at: toLocalInput(session.startsAt),
                              ends_at: toLocalInput(session.endsAt),
                              hours: session.hours ?? '',
                              location: session.location || '',
                              meeting_url: session.meetingUrl || '',
                            });
                            setDrawer('session-edit');
                          }}>{t('edit', locale)}</Button>
                          <Button type="button" variant="outline" className="btn--sm" onClick={async () => {
                            try {
                              const start = session.startsAt ? new Date(session.startsAt) : null;
                              const end = session.endsAt ? new Date(session.endsAt) : null;
                              if (start) start.setDate(start.getDate() + 1);
                              if (end) end.setDate(end.getDate() + 1);
                              await createSession(session.cohortId, {
                                title: `${session.title} — ${t('duplicateTitleSuffix', locale)}`,
                                starts_at: start ? start.toISOString() : session.startsAt,
                                ends_at: end ? end.toISOString() : session.endsAt,
                                hours: session.hours,
                                location: session.location || null,
                                meeting_url: session.meetingUrl || null,
                                status: 'SCHEDULED',
                              });
                              setMessage(t('sessionDuplicated', locale));
                              await load();
                            } catch (err) {
                              setError(getApiErrorMessage(err, t('sessionDuplicateFailed', locale)));
                            }
                          }}>{t('duplicate', locale)}</Button>
                          {session.status !== 'COMPLETED' && session.status !== 'CANCELLED' ? (
                            <Button type="button" variant="outline" className="btn--sm" onClick={async () => {
                              try {
                                await updateSession(session.id, { status: 'COMPLETED' });
                                setMessage(t('sessionCompleted', locale));
                                await load();
                              } catch (err) {
                                setError(getApiErrorMessage(err, t('sessionCompleteFailed', locale)));
                              }
                            }}>{t('complete', locale)}</Button>
                          ) : null}
                          {session.status === 'CANCELLED' ? (
                            <Button type="button" variant="outline" className="btn--sm" onClick={async () => {
                              try {
                                await updateSession(session.id, { status: 'SCHEDULED' });
                                setMessage(t('sessionRestored', locale));
                                await load();
                              } catch (err) {
                                setError(getApiErrorMessage(err, t('sessionSaveFailed', locale)));
                              }
                            }}>{t('restore', locale)}</Button>
                          ) : (
                          <Button type="button" variant="outline" className="btn--sm" onClick={() => setConfirm({
                            title: t('cancelSession', locale),
                            body: `${session.title}. ${t('cancelSessionBody', locale)}`,
                            onConfirm: async () => {
                              try {
                                await updateSession(session.id, { status: 'CANCELLED' });
                                setMessage(t('sessionCancelled', locale));
                                await load();
                              } catch (err) {
                                setError(getApiErrorMessage(err, t('sessionCancelFailed', locale)));
                              }
                            },
                          })}>{t('cancel', locale)}</Button>
                          )}
                        </>
                      ) : null}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="ccm-empty">{t('noSessions', locale)}</p>
      )}
      <CourseDrawer open={drawer === 'session' || drawer === 'session-edit'} title={drawer === 'session-edit' ? t('editSession', locale) : t('createSession', locale)} onClose={() => setDrawer(null)} closeLabel={t('close', locale)} error={error}>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            try {
              const payload = {
                title: form.title.trim(),
                starts_at: fromLocalInput(form.starts_at),
                ends_at: fromLocalInput(form.ends_at),
                hours: form.hours !== '' ? Number(form.hours) : null,
                location: form.location || null,
                meeting_url: form.meeting_url || null,
              };
              if (drawer === 'session-edit' && editing) await updateSession(editing.id, payload);
              else await createSession(form.cohort_id, payload);
              setDrawer(null);
              setMessage(t('sessionSaved', locale));
              await load();
            } catch (err) {
              setError(getApiErrorMessage(err, t('sessionSaveFailed', locale)));
            }
          }}
        >
          {drawer !== 'session-edit' ? (
            <FormSelect id="session-cohort" label={t('cohort', locale)} required value={form.cohort_id} onChange={(e) => setForm((p) => ({ ...p, cohort_id: e.target.value }))}>
              <option value="">{t('chooseCohort', locale)}</option>
              {cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
            </FormSelect>
          ) : null}
          <FormInput id="session-title" label={t('title', locale)} required value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} />
          <FormInput id="session-start" label={t('start', locale)} required type="datetime-local" value={form.starts_at} onChange={(e) => setForm((p) => ({ ...p, starts_at: e.target.value }))} />
          <FormInput id="session-end" label={t('end', locale)} required type="datetime-local" value={form.ends_at} onChange={(e) => setForm((p) => ({ ...p, ends_at: e.target.value }))} />
          <FormInput id="session-hours" label={t('hours', locale)} type="number" min="0" step="0.25" value={form.hours} onChange={(e) => setForm((p) => ({ ...p, hours: e.target.value }))} />
          <FormInput id="session-location" label={t('location', locale)} value={form.location} onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))} />
          <FormInput id="session-meeting" label={t('meetingUrl', locale)} value={form.meeting_url} onChange={(e) => setForm((p) => ({ ...p, meeting_url: e.target.value }))} />
          <Button type="submit" variant="primary">{t('save', locale)}</Button>
        </form>
      </CourseDrawer>
    </section>
  );
}

function AttendancePanel({ programId, initialSessionId, readOnly, setError, setMessage, setConfirm, locale = 'ar' }) {
  const [sessions, setSessions] = useState([]);
  const [sessionId, setSessionId] = useState(initialSessionId || '');
  const [roster, setRoster] = useState([]);
  const [records, setRecords] = useState([]);
  const [reason, setReason] = useState('');

  useEffect(() => {
    listProgramSessions(programId).then((rows) => {
      setSessions(rows);
      setSessionId((prev) => prev || rows[0]?.id || '');
    }).catch((err) => setError(getApiErrorMessage(err, t('sessionsLoadFailed', locale))));
  }, [programId, setError]);

  const selected = sessions.find((session) => session.id === sessionId);

  useEffect(() => {
    if (!selected) return;
    Promise.all([
      listFullProgramRoster(programId, { cohortId: selected.cohortId }),
      listSessionAttendance(sessionId),
    ]).then(([rosterData, attendance]) => {
      const rows = attendance?.records || [];
      const recorded = new Set(rows.map((row) => row.enrollmentId));
      setRoster(rosterData.filter((row) => recorded.has(row.id) || !['WITHDRAWN', 'REJECTED'].includes(row.status)));
      setRecords(rows);
    }).catch((err) => setError(getApiErrorMessage(err, t('attendanceLoadFailed', locale))));
  }, [programId, selected, sessionId, setError]);

  const recordMap = new Map(records.map((row) => [row.enrollmentId, row]));

  return (
    <section className="ccm-panel">
      <h2>{t('attendanceCenter', locale)}</h2>
      {!sessions.length ? <p className="ccm-empty">{t('noSessions', locale)}</p> : null}
      <FormSelect id="attendance-session" label={t('session', locale)} value={sessionId} onChange={(e) => setSessionId(e.target.value)}>
        {sessions.map((session) => <option key={session.id} value={session.id}>{session.title} — {session.cohortName}</option>)}
      </FormSelect>
      {!readOnly && sessionId ? (
        <div className="ccm-toolbar">
          <Button type="button" variant="outline" onClick={async () => {
            try {
              const win = await openAttendanceWindow(sessionId, { duration_seconds: 600 });
              setMessage(`${t('attendanceWindowOpen', locale)}: ${win.code}`);
            } catch (err) {
              setError(getApiErrorMessage(err, t('attendanceWindowFailed', locale)));
            }
          }}>{t('openAttendanceWindow', locale)}</Button>
          <Button type="button" variant="outline" onClick={() => setConfirm({
            title: t('bulkAttendance', locale),
            body: t('bulkAttendanceBody', locale),
            onConfirm: async () => {
              try {
                const result = await markAllPresent(sessionId, { mode: 'safe' });
                setMessage(`${t('bulkAttendanceDone', locale)} (${result?.updated ?? 0})`);
                const attendance = await listSessionAttendance(sessionId);
                setRecords(attendance?.records || []);
              } catch (err) {
                setError(getApiErrorMessage(err, t('bulkAttendanceFailed', locale)));
              }
            },
          })}>{t('bulkAttendance', locale)}</Button>
        </div>
      ) : null}
      {!readOnly ? <FormInput id="attendance-reason" label={t('correctionReason', locale)} value={reason} onChange={(e) => setReason(e.target.value)} /> : null}
      <div className="ccm-table-wrap">
        <table className="ccm-table">
          <thead>
            <tr>
              <th>{t('trainee', locale)}</th>
              <th>{t('recordedStatus', locale)}</th>
              <th>{t('update', locale)}</th>
            </tr>
          </thead>
          <tbody>
            {roster.map((row) => {
              const record = recordMap.get(row.id);
              return (
                <tr key={row.id}>
                  <td>{row.fullName}</td>
                  <td>{record ? courseLabel(record.status, locale) : t('noRecord', locale)}</td>
                  <td>
                    {!readOnly ? (
                      <FormSelect
                        id={`att-${row.id}`}
                        label={t('status', locale)}
                        value={record?.status || ''}
                        onChange={async (e) => {
                          if (!e.target.value) return;
                          setError('');
                          try {
                            await setAttendanceStatus(sessionId, {
                              enrollment_id: row.id,
                              status: e.target.value,
                              reason: record ? reason : undefined,
                            });
                            setMessage(t('attendanceSaved', locale));
                            const attendance = await listSessionAttendance(sessionId);
                            setRecords(attendance?.records || []);
                          } catch (err) {
                            setError(getApiErrorMessage(err, t('attendanceSaveFailed', locale)));
                          }
                        }}
                      >
                        <option value="">{t('choose', locale)}</option>
                        {['present', 'late', 'absent', 'excused'].map((status) => (
                          <option key={status} value={status}>{courseLabel(status, locale)}</option>
                        ))}
                      </FormSelect>
                    ) : null}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function AssessmentPanel({ programId, kind, readOnly, setError, setMessage, locale = 'ar' }) {
  const [assessments, setAssessments] = useState([]);
  const [comparison, setComparison] = useState(null);
  useEffect(() => {
    listProgramAssessments(programId).then((rows) => setAssessments(Array.isArray(rows) ? rows : [])).catch((err) => setError(getApiErrorMessage(err, t('assessmentsLoadFailed', locale))));
  }, [programId, setError]);
  const assessment = assessments.find((row) => row.kind === (kind === 'pre' ? 'PRE_TEST' : 'POST_TEST')) || null;
  return (
    <section className="ccm-panel">
      <h2>{kind === 'pre' ? t('preAssessment', locale) : t('postAssessment', locale)}</h2>
      <TrainingAssessmentEditor
        key={kind}
        programId={programId}
        kind={kind}
        assessment={assessment}
        readOnly={readOnly}
        titleFallback={kind === 'pre' ? t('preAssessment', locale) : t('postAssessment', locale)}
        onSaved={async () => {
          setAssessments(await listProgramAssessments(programId));
          setMessage(t('assessmentUpdated', locale));
        }}
      />
      <Button type="button" variant="outline" onClick={async () => {
        try { setComparison(await getPrePostComparison(programId)); }
        catch (err) { setError(getApiErrorMessage(err, t('comparisonFailed', locale))); }
      }}>{t('compareAssessments', locale)}</Button>
      {comparison?.items?.length ? (
        <ul>
          {comparison.items.map((row) => (
            <li key={row.enrollmentId}>{row.traineeName} — {t('preShort', locale)} {row.preScore ?? '—'} — {t('postShort', locale)} {row.postScore ?? '—'}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function EvaluationPanel({ programId, readOnly, setError, setMessage, onChanged, locale = 'ar' }) {
  const [evaluation, setEvaluation] = useState(null);
  const [templates, setTemplates] = useState([]);
  const [templateId, setTemplateId] = useState('');
  const [required, setRequired] = useState(true);
  const [saving, setSaving] = useState(false);

  const apply = useCallback((data) => {
    setEvaluation(data);
    setTemplateId(data?.template?.id || '');
    setRequired(data?.isConfigured ? Boolean(data.isRequired) : true);
  }, []);

  useEffect(() => {
    getProgramEvaluation(programId).then(apply).catch((err) => setError(getApiErrorMessage(err, t('evaluationLoadFailed', locale))));
    if (!readOnly) listEvaluationTemplates(programId).then(setTemplates).catch(() => setTemplates([]));
  }, [programId, readOnly, setError, apply]);

  async function save(isActive) {
    setSaving(true);
    setError('');
    try {
      apply(await configureProgramEvaluation(programId, {
        template_id: templateId || null,
        is_active: isActive,
        is_required: required,
      }));
      setTemplates(await listEvaluationTemplates(programId));
      await onChanged();
      setMessage(t('evaluationSaved', locale));
    } catch (err) {
      setError(getApiErrorMessage(err, t('actionFailed', locale)));
    } finally {
      setSaving(false);
    }
  }

  const active = Boolean(evaluation?.isConfigured && evaluation?.isActive);
  return (
    <section className="ccm-panel">
      <h2>{t('finalEvaluation', locale)}</h2>
      {evaluation && !readOnly ? (
        <form className="ccm-toolbar" onSubmit={(event) => { event.preventDefault(); save(true); }}>
          <FormSelect id="evaluation-template" label={t('evaluationTemplate', locale)} value={templateId} onChange={(e) => setTemplateId(e.target.value)}>
            {!evaluation.isConfigured ? <option value="">{t('standardTemplate', locale)}</option> : null}
            {templates.map((template) => <option key={template.id} value={template.id}>{template.title}</option>)}
          </FormSelect>
          <label>
            <input type="checkbox" checked={required} onChange={(e) => setRequired(e.target.checked)} />
            {' '}{t('evaluationRequired', locale)}
          </label>
          <Button type="submit" variant="primary" disabled={saving}>{active ? t('saveEvaluation', locale) : t('enableEvaluation', locale)}</Button>
          {active ? <Button type="button" variant="outline" disabled={saving} onClick={() => save(false)}>{t('disableEvaluation', locale)}</Button> : null}
        </form>
      ) : null}
      {evaluation && !readOnly ? <p className="ccm-help">{t('evaluationHelp', locale)}</p> : null}
      {evaluation?.isConfigured && !evaluation.isActive ? <p className="ccm-empty">{t('evaluationDisabled', locale)}</p> : null}
      {evaluation?.isConfigured ? <EvaluationAnalyticsPanel evaluation={evaluation} /> : <p className="ccm-empty">{t('noEvaluation', locale)}</p>}
    </section>
  );
}

function ProgressPanel({ programId, cohorts, readOnly, setError, setMessage, setConfirm, locale = 'ar' }) {
  const [roster, setRoster] = useState([]);
  const [cohortId, setCohortId] = useState('');
  const load = useCallback(async () => {
    setRoster(await listFullProgramRoster(programId, { cohortId }));
  }, [programId, cohortId]);
  useEffect(() => {
    load().catch((err) => setError(getApiErrorMessage(err, t('progressLoadFailed', locale))));
  }, [load, setError]);

  async function act(action, failure) {
    setError('');
    setMessage('');
    try {
      setMessage(await action());
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err, t(failure, locale)));
    }
  }

  return (
    <section className="ccm-panel">
      <h2>{t('progressHours', locale)}</h2>
      <FormSelect id="progress-cohort" label={t('cohort', locale)} value={cohortId} onChange={(e) => setCohortId(e.target.value)}>
        <option value="">{t('allCohorts', locale)}</option>
        {cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
      </FormSelect>
      {roster.length ? (
        <div className="ccm-table-wrap">
          <table className="ccm-table">
            <thead>
              <tr>
                <th>{t('trainee', locale)}</th>
                <th>{t('status', locale)}</th>
                <th>{t('attendance', locale)}</th>
                <th>{t('recognizedHours', locale)}</th>
                <th>{t('completion', locale)}</th>
                <th>{t('actions', locale)}</th>
              </tr>
            </thead>
            <tbody>
              {roster.map((row) => {
                const inactive = ['WITHDRAWN', 'REJECTED'].includes(row.status);
                return (
                  <tr key={row.id}>
                    <td>{row.fullName}</td>
                    <td>{courseLabel(row.status, locale)}</td>
                    <td>{row.attendancePct == null ? '—' : `${row.attendancePct}%`}</td>
                    <td>{row.hoursCompleted ?? 0}</td>
                    <td>{row.completionPct ?? 0}%</td>
                    <td>
                      {!readOnly && !inactive ? (
                        <div className="ccm-toolbar">
                          <Button type="button" variant="outline" className="btn--sm" onClick={() => act(async () => {
                            const progress = await recomputeProgress(row.id);
                            return `${t('recomputeDone', locale)}: ${progress.completionPct}%`;
                          }, 'recomputeFailed')}>{t('recompute', locale)}</Button>
                          {row.status !== 'COMPLETED' ? (
                            <Button type="button" variant="outline" className="btn--sm" onClick={() => setConfirm({
                              title: t('approveCompletion', locale),
                              body: `${row.fullName || ''}. ${t('approveCompletionBody', locale)}`,
                              onConfirm: () => act(async () => {
                                await approveCompletion(row.id);
                                return t('completionApproved', locale);
                              }, 'completionFailed'),
                            })}>{t('approveCompletion', locale)}</Button>
                          ) : (
                            <Button type="button" variant="outline" className="btn--sm" onClick={() => setConfirm({
                              title: t('issueCertificate', locale),
                              body: `${row.fullName || ''}. ${t('issueCertificateBody', locale)}`,
                              onConfirm: () => act(async () => {
                                const cert = await issueCertificate(row.id);
                                return `${t('certificateIssued', locale)}: ${cert.certificateNumber}`;
                              }, 'certificateFailed'),
                            })}>{t('issueCertificate', locale)}</Button>
                          )}
                        </div>
                      ) : null}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : <p className="ccm-empty">{t('noTrainees', locale)}</p>}
    </section>
  );
}

function FinalizationPanel({ programId, cohorts, readOnly, isAdmin, setMessage, locale = 'ar' }) {
  const [cohortId, setCohortId] = useState('');
  const [readiness, setReadiness] = useState(null);
  const [open, setOpen] = useState(false);
  const [reportId, setReportId] = useState(null);
  const [version, setVersion] = useState(0);
  useEffect(() => {
    getCompletionReadiness(programId, { cohortId: cohortId || undefined }).then(setReadiness).catch(() => setReadiness(null));
  }, [programId, cohortId, version]);
  return (
    <>
      <section className="ccm-panel">
        <div className="ccm-toolbar" style={{ justifyContent: 'space-between' }}>
          <h2>{t('completionCenter', locale)}</h2>
          {!readOnly ? <Button type="button" variant="primary" onClick={() => setOpen(true)}>{t('finalizeTraining', locale)}</Button> : null}
        </div>
        <FormSelect id="final-cohort" label={t('cohort', locale)} value={cohortId} onChange={(e) => setCohortId(e.target.value)}>
          <option value="">{t('allCohorts', locale)}</option>
          {cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
        </FormSelect>
        {readiness ? (
          <>
            <TrainingReadinessCard counts={readiness.counts} />
            <ul>
              {(readiness.trainees || []).map((row) => (
                <li key={row.enrollmentId}>
                  {row.fullName} — <CompletionStatusBadge status={row.lifecycleStatus} />
                  <Button type="button" variant="outline" className="btn--sm" onClick={() => setReportId(row.enrollmentId)}>{t('individualReport', locale)}</Button>
                </li>
              ))}
            </ul>
          </>
        ) : <p className="ccm-empty">{t('readinessFailed', locale)}</p>}
      </section>
      <section className="ccm-panel">
        <CourseReportDashboard programId={programId} cohortId={cohortId || undefined} canGenerate={!readOnly} />
      </section>
      <TrainingFinalizationModal open={open} onClose={() => setOpen(false)} programId={programId} cohorts={cohorts} canExceptional={isAdmin} onFinalized={() => { setMessage(t('finalized', locale)); setVersion((v) => v + 1); }} />
      <AppModal open={Boolean(reportId)} onClose={() => setReportId(null)} title={t('individualReport', locale)} size="lg">
        {reportId ? <IndividualReportView enrollmentId={reportId} canGenerate={!readOnly} /> : null}
      </AppModal>
    </>
  );
}

function ActivityPanel({ programId, setError, locale = 'ar' }) {
  const [data, setData] = useState({ items: [], total: 0, page: 1 });
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [entityType, setEntityType] = useState('');
  const [entityId, setEntityId] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    listCourseActivity(programId, { page, limit: 20, search, action, entityType, entityId, from, to })
      .then(setData)
      .catch((err) => setError(getApiErrorMessage(err, t('activityLoadFailed', locale))));
  }, [programId, search, action, entityType, entityId, from, to, page, setError]);
  const filter = (setter) => (e) => { setPage(1); setter(e.target.value); };
  return (
    <section className="ccm-panel">
      <h2>{t('activityHistory', locale)}</h2>
      <div className="ccm-toolbar">
        <FormInput id="activity-search" label={t('search', locale)} value={search} onChange={filter(setSearch)} />
        <FormSelect id="activity-action" label={t('actionType', locale)} value={action} onChange={filter(setAction)}>
          <option value="">{t('allActions', locale)}</option>
          {COURSE_ACTION_TYPES.map((code) => <option key={code} value={code}>{courseActionLabel(code, locale)}</option>)}
        </FormSelect>
        <FormSelect id="activity-record" label={t('recordType', locale)} value={entityType} onChange={filter(setEntityType)}>
          <option value="">{t('allRecords', locale)}</option>
          {ACTIVITY_RECORD_TYPES.map((type) => <option key={type} value={type}>{t(type, locale)}</option>)}
        </FormSelect>
        <FormInput id="activity-from" label={t('fromDate', locale)} type="date" value={from} onChange={filter(setFrom)} />
        <FormInput id="activity-to" label={t('toDate', locale)} type="date" value={to} onChange={filter(setTo)} />
        {entityId ? <Button type="button" variant="outline" onClick={() => { setPage(1); setEntityId(''); }}>{t('clearFilter', locale)}</Button> : null}
      </div>
      {(data.items || []).length ? (
        <ul className="ccm-activity">
          {data.items.map((item) => {
            const before = auditEntries(item.oldValues);
            const after = auditEntries(item.newValues);
            return (
              <li key={item.id}>
                <strong>{courseActionLabel(item.actionType, locale, item)}</strong>
                {' — '}
                {item.actorName || t('system', locale)}
                {item.actorRole ? ` (${courseLabel(item.actorRole, locale)})` : ''}
                {' — '}
                {formatWhen(item.createdAt, locale)}
                <div className="ccm-help">
                  {t(item.entityType, locale)}
                  {item.subjectName ? ` · ${t('affectedUser', locale)}: ${item.subjectName}` : ''}
                </div>
                <details>
                  <summary>{t('details', locale)}</summary>
                  {!before.length && !after.length ? <p className="ccm-help">{t('noChanges', locale)}</p> : null}
                  {[['before', before], ['after', after]].map(([label, entries]) => (entries.length ? (
                    <div key={label}>
                      <strong>{t(label, locale)}</strong>
                      <ul>
                        {entries.map(([key, value]) => (
                          <li key={key}><span dir="ltr">{key}</span>: {auditValue(value, locale)}</li>
                        ))}
                      </ul>
                    </div>
                  ) : null))}
                  {item.entityId && !entityId ? (
                    <Button type="button" variant="outline" className="btn--sm" onClick={() => { setPage(1); setAction(''); setEntityId(item.entityId); }}>
                      {t('recordHistory', locale)}
                    </Button>
                  ) : null}
                </details>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="ccm-empty">{t('noActivityEvents', locale)}</p>
      )}
      <div className="ccm-toolbar">
        <Button type="button" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>{t('previous', locale)}</Button>
        <span>{t('page', locale)} {page} — {t('total', locale)} {data.total || 0}</span>
        <Button type="button" variant="outline" disabled={page * 20 >= (data.total || 0)} onClick={() => setPage((p) => p + 1)}>{t('next', locale)}</Button>
      </div>
    </section>
  );
}

function SettingsPanel({ course, readOnly, busy, locale = 'ar', onEdit, onPublish, onUnpublish, onToggleEnrollment, onArchive, onRestore }) {
  return (
    <section className="ccm-panel">
      <h2>{t('courseSettings', locale)}</h2>
      <div className="ccm-info">
        <div><strong>{t('status', locale)}</strong><p>{courseLabel(course.status, locale)}</p></div>
        <div><strong>{t('deliveryMode', locale)}</strong><p>{courseLabel(course.deliveryMode, locale)}</p></div>
        <div><strong>{t('requiredHours', locale)}</strong><p>{course.requiredHours ?? '—'}</p></div>
        <div><strong>{t('requiredAttendance', locale)}</strong><p>{course.requiredAttendancePct ?? '—'}</p></div>
        <div><strong>{t('timezone', locale)}</strong><p>{course.timezone || 'Asia/Amman'}</p></div>
        <div><strong>{t('preAssessment', locale)}</strong><p>{course.requiresPreTest ? t('required', locale) : t('optional', locale)}</p></div>
        <div><strong>{t('postAssessment', locale)}</strong><p>{course.requiresPostTest ? t('required', locale) : t('optional', locale)}</p></div>
        <div><strong>{t('tasksRequired', locale)}</strong><p>{course.requiresTasks ? t('required', locale) : t('optional', locale)}</p></div>
        <div><strong>{t('finalEvaluation', locale)}</strong><p>{course.requiresEvaluation ? t('required', locale) : t('optional', locale)}</p></div>
        <div><strong>{t('enrollmentOpen', locale)}</strong><p>{course.enrollmentOpen === false ? t('enrollmentClosed', locale) : t('enrollmentOpen', locale)}</p></div>
      </div>
      {!readOnly ? (
        <div className="ccm-toolbar">
          <Button type="button" variant="primary" onClick={onEdit}>{t('editData', locale)}</Button>
          {course.status === 'ARCHIVED' ? (
            <Button type="button" variant="outline" disabled={busy} onClick={onRestore}>{t('restore', locale)}</Button>
          ) : (
            <>
              <Button type="button" variant="outline" disabled={busy || course.status === 'PUBLISHED'} onClick={onPublish}>{t('publish', locale)}</Button>
              {['PUBLISHED', 'REGISTRATION_OPEN', 'REGISTRATION_CLOSED'].includes(course.status) ? (
                <Button type="button" variant="outline" disabled={busy} onClick={onUnpublish}>{t('unpublish', locale)}</Button>
              ) : null}
              <Button type="button" variant="outline" disabled={busy} onClick={() => onToggleEnrollment(course.enrollmentOpen === false)}>{course.enrollmentOpen === false ? t('openEnrollment', locale) : t('closeEnrollment', locale)}</Button>
              <Button type="button" variant="outline" disabled={busy} onClick={onArchive}>{t('archive', locale)}</Button>
            </>
          )}
        </div>
      ) : <p>{t('viewOnly', locale)}</p>}
    </section>
  );
}
