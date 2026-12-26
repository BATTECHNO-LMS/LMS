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
  COURSE_NAV_GROUPS,
  courseActionLabel,
  courseLabel,
  courseSearchTypeLabel,
  normalizeCourseLocale,
} from '../../../features/training/courseManagement/courseManagementLabels.js';
import { CourseDrawer } from '../../../features/training/courseManagement/CourseDrawer.jsx';
import {
  bulkEnroll,
  cancelEnrollment,
  getCourseOverview,
  getTraineeProfile,
  listCourseActivity,
  listProgramRoster,
  listProgramSessions,
  searchCourse,
  transferEnrollment,
  updateCohort,
} from '../../../features/training/courseManagement/courseManagementApi.js';

function formatWhen(value) {
  if (!value) return '—';
  try {
    return new Date(value).toLocaleString('ar', { timeZone: 'Asia/Amman' });
  } catch {
    return '—';
  }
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

  const setTab = (next) => {
    const params = new URLSearchParams(searchParams);
    if (next === 'overview') params.delete('tab');
    else params.set('tab', next);
    setSearchParams(params, { replace: false });
  };

  const refresh = useCallback(async () => {
    if (!programId) return;
    setLoading(true);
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
      setError(getApiErrorMessage(err, 'تعذر تحميل الدورة التدريبية.'));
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
    try {
      await action();
      if (successText) setMessage(successText);
      await refresh();
    } catch (err) {
      setError(getApiErrorMessage(err, 'تعذر تنفيذ العملية.'));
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
        <p className="ccm-error" role="alert">{error || 'الدورة غير موجودة.'}</p>
        <Link className="link" to="/admin/training-courses">العودة</Link>
      </div>
    );
  }

  return (
    <div className="page page--dashboard page--admin ccm" dir={isEn ? 'ltr' : 'rtl'}>
      <header className="ccm-header">
        <div className="ccm-toolbar" style={{ justifyContent: 'space-between' }}>
          <div>
            <p className="ccm-help" style={{ margin: 0 }}>
              <Link className="link" to="/admin/training-courses">{isEn ? 'Training courses' : 'الدورات التدريبية'}</Link>
              {' · '}
              <Link className="link" to={`/admin/institutions/${course.organizationId}`}>{isEn ? 'Institution' : 'المؤسسة'}</Link>
            </p>
            <h1 className="ccm-header__title">{course.title}</h1>
          </div>
          <span className="ccm-chip">{courseLabel(course.status, locale)}</span>
        </div>
        <div className="ccm-meta">
          <span>{course.organizationName || course.organization?.name || (isEn ? 'Institution' : 'مؤسسة')}</span>
          {course.code ? <span dir="ltr">{course.code}</span> : null}
          <span>{formatTrainingDateAr(course.startDate) || '—'} — {formatTrainingDateAr(course.endDate) || '—'}</span>
          <span>{courseLabel(course.deliveryMode, locale)}</span>
          <span>{isEn ? 'Lead trainer' : 'المدرب الأساسي'}: {course.leadTrainer?.fullName || (isEn ? 'Unassigned' : 'غير معيّن')}</span>
          <span>{isEn ? 'Cohorts' : 'الدفعات'}: {cohorts.length}</span>
        </div>
        <div className="ccm-actions">
          {!readOnly ? (
            <Button type="button" variant="primary" onClick={() => navigate(`/admin/training-courses/${programId}/edit`)}>
              {isEn ? 'Edit course' : 'تعديل الدورة'}
            </Button>
          ) : null}
          <Button type="button" variant="outline" onClick={() => setTab('finalization')}>{isEn ? 'Reports' : 'التقارير'}</Button>
          <Button type="button" variant="outline" onClick={() => setTab('settings')}>{isEn ? 'Settings' : 'الإعدادات'}</Button>
          {!readOnly && course.status === 'DRAFT' ? (
            <Button type="button" variant="outline" disabled={busy} onClick={() => run(() => publishProgram(programId), isEn ? 'Course published.' : 'تم نشر الدورة.')}>
              {isEn ? 'Publish course' : 'نشر الدورة'}
            </Button>
          ) : null}
          {!readOnly && course.status === 'ARCHIVED' ? (
            <Button type="button" variant="outline" disabled={busy} onClick={() => run(() => updateProgram(programId, { status: 'PUBLISHED' }), isEn ? 'Course restored.' : 'تمت استعادة الدورة.')}>
              {isEn ? 'Restore course' : 'استعادة الدورة'}
            </Button>
          ) : null}
          {!readOnly && course.status !== 'ARCHIVED' ? (
            <Button
              type="button"
              variant="outline"
              disabled={busy}
              onClick={() =>
                setConfirm({
                  title: isEn ? 'Archive course' : 'أرشفة الدورة',
                  body: isEn ? `Archive “${course.title}”. Historical records stay preserved.` : `سيتم أرشفة «${course.title}». السجلات التاريخية تبقى محفوظة.`,
                  onConfirm: () => run(() => updateProgram(programId, { status: 'ARCHIVED' }), isEn ? 'Course archived.' : 'تمت أرشفة الدورة.'),
                })
              }
            >
              {isEn ? 'Archive' : 'أرشفة'}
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
              setError(getApiErrorMessage(err, 'تعذر تنفيذ البحث.'));
            }
          }}
        >
          <FormInput id="course-search" label={isEn ? 'Search this course' : 'بحث داخل الدورة'} value={searchQ} onChange={(e) => setSearchQ(e.target.value)} />
          <Button type="submit" variant="outline">{isEn ? 'Search' : 'بحث'}</Button>
        </form>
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
            <Button type="button" variant="outline" className="btn--sm" onClick={() => { setTab('cohorts'); setDrawer('cohort'); }}>{isEn ? 'Add cohort' : 'إضافة دفعة'}</Button>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => { setTab('trainers'); setDrawer('trainer'); }}>{isEn ? 'Assign trainer' : 'تعيين مدرب'}</Button>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => { setTab('trainees'); setDrawer('enroll'); }}>{isEn ? 'Enroll trainees' : 'تسجيل متدربين'}</Button>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => { setTab('sessions'); setDrawer('session'); }}>{isEn ? 'Create session' : 'إنشاء جلسة'}</Button>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => setTab('attendance')}>{isEn ? 'Record attendance' : 'تسجيل الحضور'}</Button>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => setTab('lectures')}>{isEn ? 'Lectures' : 'المحاضرات'}</Button>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => setTab('materials')}>{isEn ? 'Materials' : 'المواد'}</Button>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => setTab('tasks')}>{isEn ? 'Tasks' : 'المهمات'}</Button>
          </div>
        ) : null}
      </header>

      <nav className="ccm-nav" aria-label={isEn ? 'Course sections' : 'أقسام إدارة الدورة'}>
        <label className="ccm-nav__mobile">
          <span>{isEn ? 'Section' : 'القسم'}</span>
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
      {message ? <p className="ccm-success">{message}</p> : null}

      <Suspense fallback={<RouteFallback />}>
        {tab === 'overview' ? <OverviewPanel course={course} overview={overview} cohorts={cohorts} onOpen={setTab} locale={locale} /> : null}
        {tab === 'cohorts' ? (
          <CohortsPanel
            programId={programId}
            cohorts={cohorts}
            readOnly={readOnly}
            busy={busy}
            drawer={drawer}
            setDrawer={setDrawer}
            onChanged={refresh}
            setError={setError}
            setMessage={setMessage}
            setConfirm={setConfirm}
          />
        ) : null}
        {tab === 'trainers' ? (
          <TrainersPanel
            course={course}
            programId={programId}
            readOnly={readOnly}
            drawer={drawer}
            setDrawer={setDrawer}
            onChanged={refresh}
            setError={setError}
            setMessage={setMessage}
            setConfirm={setConfirm}
          />
        ) : null}
        {tab === 'trainees' ? (
          <TraineesPanel
            programId={programId}
            organizationId={course.organizationId}
            cohorts={cohorts}
            readOnly={readOnly}
            drawer={drawer}
            setDrawer={setDrawer}
            setError={setError}
            setMessage={setMessage}
            setConfirm={setConfirm}
          />
        ) : null}
        {tab === 'sessions' ? (
          <SessionsPanel
            programId={programId}
            cohorts={cohorts}
            readOnly={readOnly}
            drawer={drawer}
            setDrawer={setDrawer}
            setError={setError}
            setMessage={setMessage}
            setConfirm={setConfirm}
            onOpenAttendance={() => setTab('attendance')}
          />
        ) : null}
        {tab === 'attendance' ? (
          <AttendancePanel programId={programId} cohorts={cohorts} readOnly={readOnly} setError={setError} setMessage={setMessage} />
        ) : null}
        {tab === 'lectures' ? (
          <section className="ccm-panel">
            <h2>المحاضرات المسجلة</h2>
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
            <h2>المواد التعليمية</h2>
            <CourseMaterialsManager programId={programId} canManage={!readOnly} />
          </section>
        ) : null}
        {tab === 'tasks' ? (
          <section className="ccm-panel">
            <h2>المهمات</h2>
            <CourseTasksManager programId={programId} canManage={!readOnly} canGrade={!readOnly} />
          </section>
        ) : null}
        {tab === 'pretest' || tab === 'posttest' ? (
          <AssessmentPanel programId={programId} kind={tab === 'pretest' ? 'pre' : 'post'} readOnly={readOnly} setError={setError} setMessage={setMessage} />
        ) : null}
        {tab === 'evaluation' ? <EvaluationPanel programId={programId} setError={setError} /> : null}
        {tab === 'progress' ? <ProgressPanel programId={programId} cohorts={cohorts} readOnly={readOnly} setError={setError} setMessage={setMessage} /> : null}
        {tab === 'finalization' ? (
          <FinalizationPanel programId={programId} cohorts={cohorts} readOnly={readOnly} isAdmin={isAdmin} setMessage={setMessage} />
        ) : null}
        {tab === 'activity' ? <ActivityPanel programId={programId} setError={setError} locale={locale} /> : null}
        {tab === 'settings' ? (
          <SettingsPanel
            course={course}
            programId={programId}
            readOnly={readOnly}
            busy={busy}
            onEdit={() => navigate(`/admin/training-courses/${programId}/edit`)}
            onPublish={() => run(() => publishProgram(programId), 'تم نشر الدورة.')}
            onArchive={() =>
              setConfirm({
                title: 'أرشفة الدورة',
                body: 'الأرشفة تغيّر حالة الدورة وتحافظ على السجلات التاريخية.',
                onConfirm: () => run(() => updateProgram(programId, { status: 'ARCHIVED' }), 'تمت أرشفة الدورة.'),
              })
            }
            onRestore={() => run(() => updateProgram(programId, { status: 'PUBLISHED' }), 'تمت استعادة الدورة.')}
          />
        ) : null}
      </Suspense>

      <ConfirmationModal
        open={Boolean(confirm)}
        title={confirm?.title || ''}
        message={confirm?.body || ''}
        confirmLabel="تأكيد"
        cancelLabel="إلغاء"
        onClose={() => setConfirm(null)}
        onConfirm={async () => {
          const action = confirm?.onConfirm;
          setConfirm(null);
          if (action) await action();
        }}
      />
    </div>
  );
}

function OverviewPanel({ course, overview, cohorts, onOpen, locale = 'ar' }) {
  const metrics = overview?.metrics || {};
  const domains = parseCourseDomains(course);
  const isEn = locale === 'en';
  return (
    <div className="stack-lg" style={{ display: 'grid', gap: '0.75rem' }}>
      <div className="ccm-grid">
        <Metric label="المتدربون المسجّلون" value={metrics.enrolledTrainees} help={overview?.definitions?.enrolledTrainees} />
        <Metric label="المتدربون النشطون" value={metrics.activeTrainees} help={overview?.definitions?.activeTrainees} />
        <Metric label="المكتملون" value={metrics.completedTrainees} />
        <Metric label="المدربون" value={metrics.trainers} />
        <Metric label="الدفعات" value={metrics.cohorts ?? cohorts.length} />
        <Metric label="الجلسات المجدولة" value={metrics.scheduledSessions} />
        <Metric label="الجلسات المكتملة" value={metrics.completedSessions} />
        <Metric label="الساعات المخططة" value={metrics.plannedHours ?? '—'} />
        <Metric label="الساعات المعترف بها" value={metrics.recognizedHours ?? '—'} help={overview?.definitions?.recognizedHours} />
        <Metric label="نسبة الحضور المسجّل" value={metrics.attendanceRate == null ? '—' : `${metrics.attendanceRate}%`} help={overview?.definitions?.attendanceRate} />
        <Metric label="نسبة تسليم المهمات" value={metrics.taskSubmissionRate == null ? '—' : `${metrics.taskSubmissionRate}%`} help={overview?.definitions?.taskSubmissionRate} />
        <Metric label="تصحيحات معلّقة" value={metrics.pendingCorrections} />
        <Metric label="مشاركة القبلي" value={metrics.preParticipation ? `${metrics.preParticipation.completed}/${metrics.preParticipation.assigned}` : '—'} />
        <Metric label="مشاركة البعدي" value={metrics.postParticipation ? `${metrics.postParticipation.completed}/${metrics.postParticipation.assigned}` : '—'} />
        <Metric label="مؤهلون للإكمال" value={metrics.completionEligibility?.eligible ?? '—'} />
      </div>

      <section className="ccm-panel">
        <h2>ملخص الدورة</h2>
        <div className="ccm-info">
          <div><strong>المجالات</strong><p>{domains.join(' • ') || '—'}</p></div>
          <div><strong>المستوى</strong><p>{courseLabel(course.level, locale)}</p></div>
          <div><strong>اللغة</strong><p>{courseLabel(course.language, locale)}</p></div>
          <div><strong>طريقة التدريب</strong><p>{courseLabel(course.deliveryMode, locale)}</p></div>
          <div><strong>نسبة الحضور المطلوبة</strong><p>{course.requiredAttendancePct != null ? `${course.requiredAttendancePct}%` : '—'}</p></div>
          <div><strong>السعة</strong><p>{course.maxParticipants ?? '—'}</p></div>
        </div>
        <MultilineBlock text={course.description} />
      </section>

      <section className="ccm-panel">
        <h2>صحة الدورة والإجراءات</h2>
        {(overview?.health || []).length ? (
          <ul>
            {overview.health.map((item) => (
              <li key={item.code}>
                <button type="button" className="link" onClick={() => onOpen(item.section)}>
                  {item.label} — {item.count}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ccm-empty">لا توجد تنبيهات تشغيلية مسجّلة حاليًا.</p>
        )}
      </section>

      <section className="ccm-panel">
        <h2>الجلسات القادمة</h2>
        {(overview?.upcomingSessions || []).length ? (
          <ul>
            {overview.upcomingSessions.map((session) => (
              <li key={session.id}>{session.title} — {formatWhen(session.startsAt)} — {courseLabel(session.status, locale)}</li>
            ))}
          </ul>
        ) : (
          <p className="ccm-empty">لا توجد جلسات قادمة.</p>
        )}
      </section>

      <section className="ccm-panel">
        <h2>{isEn ? 'Completion requirements' : 'متطلبات الإكمال'}</h2>
        <div className="ccm-info">
          <div><strong>{isEn ? 'Required hours' : 'الساعات المطلوبة'}</strong><p>{overview?.completionRequirements?.requiredHours ?? '—'}</p></div>
          <div><strong>{isEn ? 'Required attendance' : 'نسبة الحضور المطلوبة'}</strong><p>{overview?.completionRequirements?.requiredAttendancePct != null ? `${overview.completionRequirements.requiredAttendancePct}%` : '—'}</p></div>
          <div><strong>{isEn ? 'PRE assessment' : 'الاختبار القبلي'}</strong><p>{overview?.completionRequirements?.requiresPreTest ? (isEn ? 'Required' : 'مطلوب') : (isEn ? 'Optional' : 'اختياري')}</p></div>
          <div><strong>{isEn ? 'POST assessment' : 'الاختبار البعدي'}</strong><p>{overview?.completionRequirements?.requiresPostTest ? (isEn ? 'Required' : 'مطلوب') : (isEn ? 'Optional' : 'اختياري')}</p></div>
        </div>
      </section>

      <section className="ccm-panel">
        <h2>{isEn ? 'Recent activity' : 'النشاط الأخير'}</h2>
        {(overview?.recentActivity || []).length ? (
          <ul>
            {overview.recentActivity.map((item) => (
              <li key={item.id}>
                <button type="button" className="link" onClick={() => onOpen('activity')}>
                  {courseActionLabel(item.actionType, locale)} — {item.actorName || (isEn ? 'System' : 'نظام')} — {formatWhen(item.createdAt)}
                </button>
              </li>
            ))}
          </ul>
        ) : (
          <p className="ccm-empty">{isEn ? 'No recorded administrative activity yet.' : 'لا يوجد نشاط إداري مسجّل بعد.'}</p>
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

function CohortsPanel({ programId, cohorts, readOnly, drawer, setDrawer, onChanged, setError, setMessage, setConfirm }) {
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
        <h2>الدفعات</h2>
        {!readOnly ? <Button type="button" variant="primary" onClick={() => { setEditing(null); setDrawer('cohort'); }}>إنشاء دفعة</Button> : null}
      </div>
      {cohorts.length ? (
        <div className="ccm-table-wrap">
          <table className="ccm-table">
            <thead>
              <tr>
                <th>الدفعة</th>
                <th>الحالة</th>
                <th>السعة</th>
                <th>المسجّلون</th>
                <th>المقاعد</th>
                <th>الفترة</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {cohorts.map((cohort) => {
                const used = cohort.capacity ? Math.min(100, Math.round(((cohort.enrolledCount || 0) / cohort.capacity) * 100)) : 0;
                return (
                  <tr key={cohort.id}>
                    <td>{cohort.name}{cohort.code ? <div dir="ltr">{cohort.code}</div> : null}</td>
                    <td>{courseLabel(cohort.status)}</td>
                    <td>{cohort.capacity ?? '—'}</td>
                    <td>{cohort.enrolledCount ?? 0}</td>
                    <td>
                      {cohort.availableSeats ?? '—'}
                      {cohort.capacity ? <div className="ccm-capacity"><span style={{ width: `${used}%` }} /></div> : null}
                    </td>
                    <td>{formatTrainingDateAr(cohort.startDate) || '—'} — {formatTrainingDateAr(cohort.endDate) || '—'}</td>
                    <td>
                      {!readOnly ? (
                        <div className="ccm-toolbar">
                          <Button type="button" variant="outline" className="btn--sm" onClick={() => { setEditing(cohort); setDrawer('cohort-edit'); }}>تعديل</Button>
                          {cohort.status !== 'ARCHIVED' ? (
                            <Button
                              type="button"
                              variant="outline"
                              className="btn--sm"
                              onClick={() =>
                                setConfirm({
                                  title: 'أرشفة الدفعة',
                                  body: `أرشفة «${cohort.name}» لا تحذف التسجيلات أو الحضور.`,
                                  onConfirm: async () => {
                                    try {
                                      await updateCohort(cohort.id, { status: 'ARCHIVED', reason: 'أرشفة إدارية' });
                                      setMessage('تمت أرشفة الدفعة.');
                                      await onChanged();
                                    } catch (err) {
                                      setError(getApiErrorMessage(err, 'تعذر أرشفة الدفعة.'));
                                    }
                                  },
                                })
                              }
                            >
                              أرشفة
                            </Button>
                          ) : (
                            <Button
                              type="button"
                              variant="outline"
                              className="btn--sm"
                              onClick={async () => {
                                try {
                                  await updateCohort(cohort.id, { status: 'OPEN' });
                                  setMessage('تمت استعادة الدفعة.');
                                  await onChanged();
                                } catch (err) {
                                  setError(getApiErrorMessage(err, 'تعذر استعادة الدفعة.'));
                                }
                              }}
                            >
                              استعادة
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
        <p className="ccm-empty">لا توجد دفعات بعد.</p>
      )}

      <CourseDrawer
        open={drawer === 'cohort' || drawer === 'cohort-edit'}
        title={drawer === 'cohort-edit' ? 'تعديل الدفعة' : 'إنشاء دفعة'}
        onClose={() => setDrawer(null)}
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
              setMessage(drawer === 'cohort-edit' ? 'تم تحديث الدفعة.' : 'تم إنشاء الدفعة.');
              await onChanged();
            } catch (err) {
              setError(getApiErrorMessage(err, 'تعذر حفظ الدفعة.'));
            }
          }}
        >
          <FormInput id="cohort-name" label="اسم الدفعة" required value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} />
          <FormInput id="cohort-capacity" label="السعة" type="number" min="1" value={form.capacity} onChange={(e) => setForm((p) => ({ ...p, capacity: e.target.value }))} />
          <FormInput id="cohort-start" label="تاريخ البداية" type="date" value={form.start_date} onChange={(e) => setForm((p) => ({ ...p, start_date: e.target.value }))} />
          <FormInput id="cohort-end" label="تاريخ النهاية" type="date" value={form.end_date} onChange={(e) => setForm((p) => ({ ...p, end_date: e.target.value }))} />
          <FormSelect id="cohort-status" label="الحالة" value={form.status} onChange={(e) => setForm((p) => ({ ...p, status: e.target.value }))}>
            {['DRAFT', 'OPEN', 'IN_PROGRESS', 'COMPLETED', 'CANCELLED', 'ARCHIVED'].map((status) => (
              <option key={status} value={status}>{courseLabel(status)}</option>
            ))}
          </FormSelect>
          <Button type="submit" variant="primary" disabled={!form.name.trim()}>حفظ</Button>
        </form>
      </CourseDrawer>
    </section>
  );
}

function TrainersPanel({ course, programId, readOnly, drawer, setDrawer, onChanged, setError, setMessage, setConfirm }) {
  const [trainers, setTrainers] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [form, setForm] = useState({ trainer_user_id: '', is_lead_trainer: false });

  const load = useCallback(async () => {
    const [trainerRows, assignmentRows] = await Promise.all([
      listMembers(course.organizationId, { role_code: 'trainer' }),
      listTrainerAssignments(course.organizationId),
    ]);
    setTrainers(Array.isArray(trainerRows) ? trainerRows : []);
    setAssignments(
      (Array.isArray(assignmentRows) ? assignmentRows : []).filter(
        (row) => String(row.trainingProgramId || row.training_program_id) === String(programId)
      )
    );
  }, [course.organizationId, programId]);

  useEffect(() => {
    load().catch((err) => setError(getApiErrorMessage(err, 'تعذر تحميل المدربين.')));
  }, [load, setError]);

  return (
    <section className="ccm-panel">
      <div className="ccm-toolbar" style={{ justifyContent: 'space-between' }}>
        <h2>دليل المدربين</h2>
        {!readOnly ? <Button type="button" variant="primary" onClick={() => setDrawer('trainer')}>تعيين مدرب</Button> : null}
      </div>
      {assignments.length ? (
        <div className="ccm-table-wrap">
          <table className="ccm-table">
            <thead>
              <tr>
                <th>المدرب</th>
                <th>الدور</th>
                <th>رئيسي</th>
                <th>تاريخ التعيين</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {assignments.map((row) => (
                <tr key={row.id}>
                  <td>{row.trainer?.full_name || row.trainer?.fullName || row.trainerName || '—'}</td>
                  <td>{row.isLeadTrainer || row.is_lead_trainer ? 'مدرب أساسي' : 'مدرب'}</td>
                  <td>{row.isLeadTrainer || row.is_lead_trainer ? 'نعم' : 'لا'}</td>
                  <td>{formatWhen(row.assignedAt || row.assigned_at)}</td>
                  <td>
                    {!readOnly ? (
                      <Button
                        type="button"
                        variant="outline"
                        className="btn--sm"
                        onClick={() =>
                          setConfirm({
                            title: 'إلغاء تعيين المدرب',
                            body: 'سيتم إلغاء التعيين مع الإبقاء على السجلات التاريخية والتقييمات.',
                            onConfirm: async () => {
                              try {
                                await revokeTrainerAssignment(course.organizationId, row.id);
                                setMessage('تم إلغاء التعيين.');
                                await load();
                                await onChanged();
                              } catch (err) {
                                setError(getApiErrorMessage(err, 'تعذر إلغاء التعيين.'));
                              }
                            },
                          })
                        }
                      >
                        إلغاء التعيين
                      </Button>
                    ) : null}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="ccm-empty">لا يوجد مدربون مسندون.</p>
      )}
      <CourseDrawer open={drawer === 'trainer'} title="تعيين مدرب" onClose={() => setDrawer(null)}>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            try {
              await assignTrainerToCourse(course.organizationId, {
                trainer_user_id: form.trainer_user_id,
                training_program_id: programId,
                is_lead_trainer: form.is_lead_trainer,
              });
              setDrawer(null);
              setMessage('تم تعيين المدرب.');
              await load();
              await onChanged();
            } catch (err) {
              setError(getApiErrorMessage(err, 'تعذر تعيين المدرب.'));
            }
          }}
        >
          <FormSelect id="trainer" label="المدرب" required value={form.trainer_user_id} onChange={(e) => setForm((p) => ({ ...p, trainer_user_id: e.target.value }))}>
            <option value="">اختر مدربًا</option>
            {trainers.map((trainer) => (
              <option key={trainer.userId} value={trainer.userId}>{trainer.fullName || trainer.email}</option>
            ))}
          </FormSelect>
          <label>
            <input type="checkbox" checked={form.is_lead_trainer} onChange={(e) => setForm((p) => ({ ...p, is_lead_trainer: e.target.checked }))} />
            {' '}مدرب رئيسي
          </label>
          <Button type="submit" variant="primary" disabled={!form.trainer_user_id}>حفظ التعيين</Button>
        </form>
      </CourseDrawer>
    </section>
  );
}

function TraineesPanel({ programId, organizationId, cohorts, readOnly, drawer, setDrawer, setError, setMessage, setConfirm }) {
  const [roster, setRoster] = useState({ items: [], total: 0, page: 1 });
  const [q, setQ] = useState('');
  const [cohortId, setCohortId] = useState('');
  const [status, setStatus] = useState('');
  const [page, setPage] = useState(1);
  const [members, setMembers] = useState([]);
  const [selected, setSelected] = useState([]);
  const [targetCohort, setTargetCohort] = useState('');
  const [profile, setProfile] = useState(null);
  const [reason, setReason] = useState('');
  const [moveTarget, setMoveTarget] = useState('');

  const load = useCallback(async () => {
    const data = await listProgramRoster(programId, { page, limit: 20, q, cohortId, status });
    setRoster(data || { items: [], total: 0, page: 1 });
  }, [programId, page, q, cohortId, status]);

  useEffect(() => {
    load().catch((err) => setError(getApiErrorMessage(err, 'تعذر تحميل المتدربين.')));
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
        <h2>مركز المتدربين</h2>
        {!readOnly ? <Button type="button" variant="primary" onClick={() => setDrawer('enroll')}>تسجيل جماعي</Button> : null}
      </div>
      <div className="ccm-toolbar">
        <FormInput id="trainee-q" label="بحث" value={q} onChange={(e) => { setPage(1); setQ(e.target.value); }} />
        <FormSelect id="trainee-cohort" label="الدفعة" value={cohortId} onChange={(e) => { setPage(1); setCohortId(e.target.value); }}>
          <option value="">كل الدفعات</option>
          {cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
        </FormSelect>
        <FormSelect id="trainee-status" label="الحالة" value={status} onChange={(e) => { setPage(1); setStatus(e.target.value); }}>
          <option value="">كل الحالات</option>
          {['ACTIVE', 'PENDING', 'WITHDRAWN', 'COMPLETED'].map((item) => <option key={item} value={item}>{courseLabel(item)}</option>)}
        </FormSelect>
      </div>
      {roster.items?.length ? (
        <div className="ccm-table-wrap">
          <table className="ccm-table">
            <thead>
              <tr>
                <th>المتدرب</th>
                <th>البريد</th>
                <th>الدفعة</th>
                <th>الحالة</th>
                <th>الحضور</th>
                <th>الساعات</th>
                <th>الإكمال</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {roster.items.map((row) => (
                <tr key={row.id}>
                  <td>{row.fullName || '—'}</td>
                  <td dir="ltr">{row.email || '—'}</td>
                  <td>{row.cohortName || '—'}</td>
                  <td>{courseLabel(row.status)}</td>
                  <td>{row.attendancePct == null ? '—' : `${row.attendancePct}%`}</td>
                  <td>{row.hoursCompleted ?? '—'}</td>
                  <td>{row.completionPct == null ? '—' : `${row.completionPct}%`}</td>
                  <td>
                    <div className="ccm-toolbar">
                      <Button type="button" variant="outline" className="btn--sm" onClick={async () => {
                        try { setProfile(await getTraineeProfile(programId, row.id)); }
                        catch (err) { setError(getApiErrorMessage(err, 'تعذر تحميل ملف المتدرب.')); }
                      }}>الملف</Button>
                      {!readOnly ? (
                        <>
                          <Button type="button" variant="outline" className="btn--sm" onClick={() => { setMoveTarget(row.id); setDrawer('transfer'); }}>نقل</Button>
                          <Button type="button" variant="outline" className="btn--sm" onClick={() => { setMoveTarget(row.id); setDrawer('cancel-enroll'); }}>إلغاء التسجيل</Button>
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
        <p className="ccm-empty">لا يوجد متدربون مطابقون.</p>
      )}
      <div className="ccm-toolbar">
        <Button type="button" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>السابق</Button>
        <span>صفحة {page} — الإجمالي {roster.total || 0}</span>
        <Button type="button" variant="outline" disabled={(roster.items || []).length < 20} onClick={() => setPage((p) => p + 1)}>التالي</Button>
      </div>

      <CourseDrawer open={drawer === 'enroll'} title="تسجيل متدربين" onClose={() => setDrawer(null)}>
        <FormSelect id="bulk-cohort" label="الدفعة" value={targetCohort} onChange={(e) => setTargetCohort(e.target.value)}>
          <option value="">اختر دفعة</option>
          {cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
        </FormSelect>
        <p>المحددون: {selected.length}</p>
        <div style={{ maxHeight: 280, overflow: 'auto' }}>
          {members.map((member) => (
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
              setMessage(`تم تسجيل ${result.createdCount} وفشل ${result.failedCount}.`);
              if (result.failedCount) {
                setError(result.results.filter((row) => !row.ok).map((row) => row.message).join(' · '));
              }
              setDrawer(null);
              setSelected([]);
              await load();
            } catch (err) {
              setError(getApiErrorMessage(err, 'تعذر التسجيل الجماعي.'));
            }
          }}
        >
          تأكيد التسجيل
        </Button>
      </CourseDrawer>

      <CourseDrawer open={drawer === 'transfer'} title="نقل المتدرب" onClose={() => setDrawer(null)}>
        <FormSelect id="transfer-cohort" label="الدفعة الهدف" value={targetCohort} onChange={(e) => setTargetCohort(e.target.value)}>
          <option value="">اختر دفعة</option>
          {cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
        </FormSelect>
        <FormInput id="transfer-reason" label="السبب" value={reason} onChange={(e) => setReason(e.target.value)} />
        <Button
          type="button"
          variant="primary"
          onClick={async () => {
            try {
              await transferEnrollment(moveTarget, { target_cohort_id: targetCohort, reason });
              setMessage('تم نقل المتدرب.');
              setDrawer(null);
              await load();
            } catch (err) {
              setError(getApiErrorMessage(err, 'تعذر نقل المتدرب.'));
            }
          }}
        >
          تأكيد النقل
        </Button>
      </CourseDrawer>

      <CourseDrawer open={drawer === 'cancel-enroll'} title="إلغاء التسجيل" onClose={() => setDrawer(null)}>
        <p>الإلغاء يغيّر الحالة إلى منسحب ويحافظ على الحضور والتسليمات والساعات.</p>
        <FormInput id="cancel-reason" label="السبب" value={reason} onChange={(e) => setReason(e.target.value)} />
        <Button
          type="button"
          variant="primary"
          onClick={() =>
            setConfirm({
              title: 'تأكيد إلغاء التسجيل',
              body: 'هذا الإجراء قابل للمراجعة لاحقًا عبر إعادة التسجيل، ولا يحذف السجل التاريخي.',
              onConfirm: async () => {
                try {
                  await cancelEnrollment(moveTarget, { reason });
                  setMessage('تم إلغاء التسجيل.');
                  setDrawer(null);
                  await load();
                } catch (err) {
                  setError(getApiErrorMessage(err, 'تعذر إلغاء التسجيل.'));
                }
              },
            })
          }
        >
          متابعة
        </Button>
      </CourseDrawer>

      <AppModal open={Boolean(profile)} onClose={() => setProfile(null)} title="ملف المتدرب التدريبي" size="lg">
        {profile ? (
          <div className="ccm-info">
            <div><strong>الاسم</strong><p>{profile.trainee?.fullName}</p></div>
            <div><strong>الدفعة</strong><p>{profile.enrollment?.cohortName}</p></div>
            <div><strong>الحالة</strong><p>{courseLabel(profile.enrollment?.status)}</p></div>
            <div><strong>الساعات</strong><p>{profile.progress?.hoursCompleted ?? '—'}</p></div>
            <div><strong>الحضور</strong><p>{profile.progress?.attendancePct ?? '—'}</p></div>
            <div><strong>الجاهزية</strong><p>{profile.eligibility?.eligible ? 'مؤهل' : 'غير مكتمل'}</p></div>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>أسباب عدم الإكمال</strong>
              <ul>
                {(profile.eligibility?.reasons || profile.eligibility?.missing || []).map((item) => (
                  <li key={String(item)}>{typeof item === 'string' ? item : item.label || item.code}</li>
                ))}
              </ul>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>الحضور</strong>
              <ul>
                {(profile.attendance || []).map((row) => (
                  <li key={row.id}>{row.sessionTitle || 'جلسة'} — {courseLabel(row.status)}</li>
                ))}
              </ul>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>المهمات</strong>
              <ul>
                {(profile.submissions || []).map((row) => (
                  <li key={row.id}>{row.title} — {courseLabel(row.status)} — {row.score ?? '—'}</li>
                ))}
              </ul>
            </div>
            <div style={{ gridColumn: '1 / -1' }}>
              <strong>الاختبارات</strong>
              <ul>
                {(profile.assessments || []).map((row) => (
                  <li key={row.id}>{courseLabel(row.kind)} — {courseLabel(row.status)} — {row.score ?? '—'}</li>
                ))}
              </ul>
            </div>
          </div>
        ) : null}
      </AppModal>
    </section>
  );
}

function SessionsPanel({ programId, cohorts, readOnly, drawer, setDrawer, setError, setMessage, setConfirm, onOpenAttendance }) {
  const [sessions, setSessions] = useState([]);
  const [view, setView] = useState('list');
  const [form, setForm] = useState({ cohort_id: '', title: '', starts_at: '', ends_at: '', hours: '2', location: '', meeting_url: '' });
  const [editing, setEditing] = useState(null);

  const load = useCallback(async () => {
    setSessions(await listProgramSessions(programId));
  }, [programId]);

  useEffect(() => {
    load().catch((err) => setError(getApiErrorMessage(err, 'تعذر تحميل الجلسات.')));
  }, [load, setError]);

  const grouped = useMemo(() => {
    const map = new Map();
    sessions.forEach((session) => {
      const key = String(session.startsAt || '').slice(0, 10);
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(session);
    });
    return [...map.entries()];
  }, [sessions]);

  return (
    <section className="ccm-panel">
      <div className="ccm-toolbar" style={{ justifyContent: 'space-between' }}>
        <h2>مركز الجلسات</h2>
        <div className="ccm-toolbar">
          <Button type="button" variant={view === 'list' ? 'primary' : 'outline'} onClick={() => setView('list')}>قائمة</Button>
          <Button type="button" variant={view === 'calendar' ? 'primary' : 'outline'} onClick={() => setView('calendar')}>تقويم</Button>
          {!readOnly ? <Button type="button" variant="primary" onClick={() => { setEditing(null); setDrawer('session'); }}>إنشاء جلسة</Button> : null}
        </div>
      </div>
      {view === 'calendar' ? (
        grouped.map(([day, rows]) => (
          <div key={day}>
            <strong>{day}</strong>
            <ul>{rows.map((session) => <li key={session.id}>{session.title} — {formatWhen(session.startsAt)}</li>)}</ul>
          </div>
        ))
      ) : sessions.length ? (
        <div className="ccm-table-wrap">
          <table className="ccm-table">
            <thead>
              <tr>
                <th>الجلسة</th>
                <th>الدفعة</th>
                <th>البداية</th>
                <th>النهاية</th>
                <th>الساعات</th>
                <th>الحالة</th>
                <th>الحضور</th>
                <th>إجراءات</th>
              </tr>
            </thead>
            <tbody>
              {sessions.map((session) => (
                <tr key={session.id}>
                  <td>{session.title}</td>
                  <td>{session.cohortName}</td>
                  <td>{formatWhen(session.startsAt)}</td>
                  <td>{formatWhen(session.endsAt)}</td>
                  <td>{session.hours ?? '—'}</td>
                  <td>{courseLabel(session.status)}</td>
                  <td>{session.presentCount}/{session.attendanceCount}</td>
                  <td>
                    <div className="ccm-toolbar">
                      <Button type="button" variant="outline" className="btn--sm" onClick={onOpenAttendance}>الحضور</Button>
                      {!readOnly ? (
                        <>
                          <Button type="button" variant="outline" className="btn--sm" onClick={() => {
                            setEditing(session);
                            setForm({
                              cohort_id: session.cohortId,
                              title: session.title,
                              starts_at: session.startsAt ? String(session.startsAt).slice(0, 16) : '',
                              ends_at: session.endsAt ? String(session.endsAt).slice(0, 16) : '',
                              hours: session.hours ?? '',
                              location: session.location || '',
                              meeting_url: session.meetingUrl || '',
                            });
                            setDrawer('session-edit');
                          }}>تعديل</Button>
                          <Button type="button" variant="outline" className="btn--sm" onClick={async () => {
                            try {
                              const start = session.startsAt ? new Date(session.startsAt) : null;
                              const end = session.endsAt ? new Date(session.endsAt) : null;
                              if (start) start.setDate(start.getDate() + 1);
                              if (end) end.setDate(end.getDate() + 1);
                              await createSession(session.cohortId, {
                                title: `${session.title} — نسخة`,
                                starts_at: start ? start.toISOString() : session.startsAt,
                                ends_at: end ? end.toISOString() : session.endsAt,
                                hours: session.hours,
                                location: session.location || null,
                                meeting_url: session.meetingUrl || null,
                                status: 'SCHEDULED',
                              });
                              setMessage('تم إنشاء نسخة من الجلسة في اليوم التالي.');
                              await load();
                            } catch (err) {
                              setError(getApiErrorMessage(err, 'تعذر نسخ الجلسة.'));
                            }
                          }}>نسخ</Button>
                          {session.status !== 'COMPLETED' && session.status !== 'CANCELLED' ? (
                            <Button type="button" variant="outline" className="btn--sm" onClick={async () => {
                              try {
                                await updateSession(session.id, { status: 'COMPLETED' });
                                setMessage('تم تعليم الجلسة كمكتملة.');
                                await load();
                              } catch (err) {
                                setError(getApiErrorMessage(err, 'تعذر إكمال الجلسة.'));
                              }
                            }}>إكمال</Button>
                          ) : null}
                          <Button type="button" variant="outline" className="btn--sm" onClick={() => setConfirm({
                            title: 'إلغاء الجلسة',
                            body: `إلغاء «${session.title}» يحافظ على سجلات الحضور التاريخية.`,
                            onConfirm: async () => {
                              try {
                                await updateSession(session.id, { status: 'CANCELLED' });
                                setMessage('تم إلغاء الجلسة.');
                                await load();
                              } catch (err) {
                                setError(getApiErrorMessage(err, 'تعذر إلغاء الجلسة.'));
                              }
                            },
                          })}>إلغاء</Button>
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
        <p className="ccm-empty">لا توجد جلسات.</p>
      )}
      <CourseDrawer open={drawer === 'session' || drawer === 'session-edit'} title={drawer === 'session-edit' ? 'تعديل الجلسة' : 'إنشاء جلسة'} onClose={() => setDrawer(null)}>
        <form
          onSubmit={async (event) => {
            event.preventDefault();
            try {
              const payload = {
                title: form.title.trim(),
                starts_at: form.starts_at,
                ends_at: form.ends_at,
                hours: form.hours !== '' ? Number(form.hours) : null,
                location: form.location || null,
                meeting_url: form.meeting_url || null,
              };
              if (drawer === 'session-edit' && editing) await updateSession(editing.id, payload);
              else await createSession(form.cohort_id, payload);
              setDrawer(null);
              setMessage('تم حفظ الجلسة.');
              await load();
            } catch (err) {
              setError(getApiErrorMessage(err, 'تعذر حفظ الجلسة.'));
            }
          }}
        >
          {drawer !== 'session-edit' ? (
            <FormSelect id="session-cohort" label="الدفعة" value={form.cohort_id} onChange={(e) => setForm((p) => ({ ...p, cohort_id: e.target.value }))}>
              <option value="">اختر دفعة</option>
              {cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
            </FormSelect>
          ) : null}
          <FormInput id="session-title" label="العنوان" value={form.title} onChange={(e) => setForm((p) => ({ ...p, title: e.target.value }))} />
          <FormInput id="session-start" label="البداية" type="datetime-local" value={form.starts_at} onChange={(e) => setForm((p) => ({ ...p, starts_at: e.target.value }))} />
          <FormInput id="session-end" label="النهاية" type="datetime-local" value={form.ends_at} onChange={(e) => setForm((p) => ({ ...p, ends_at: e.target.value }))} />
          <FormInput id="session-hours" label="الساعات" type="number" value={form.hours} onChange={(e) => setForm((p) => ({ ...p, hours: e.target.value }))} />
          <FormInput id="session-location" label="الموقع" value={form.location} onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))} />
          <FormInput id="session-meeting" label="رابط اللقاء" value={form.meeting_url} onChange={(e) => setForm((p) => ({ ...p, meeting_url: e.target.value }))} />
          <Button type="submit" variant="primary">حفظ</Button>
        </form>
      </CourseDrawer>
    </section>
  );
}

function AttendancePanel({ programId, cohorts, readOnly, setError, setMessage }) {
  const [sessions, setSessions] = useState([]);
  const [sessionId, setSessionId] = useState('');
  const [roster, setRoster] = useState([]);
  const [records, setRecords] = useState([]);
  const [reason, setReason] = useState('');

  useEffect(() => {
    listProgramSessions(programId).then((rows) => {
      setSessions(rows);
      setSessionId((prev) => prev || rows[0]?.id || '');
    }).catch((err) => setError(getApiErrorMessage(err, 'تعذر تحميل الجلسات.')));
  }, [programId, setError]);

  const selected = sessions.find((session) => session.id === sessionId);

  useEffect(() => {
    if (!selected) return;
    Promise.all([
      listProgramRoster(programId, { cohortId: selected.cohortId, limit: 50 }),
      listSessionAttendance(sessionId),
    ]).then(([rosterData, attendance]) => {
      setRoster(rosterData?.items || []);
      setRecords(attendance?.records || []);
    }).catch((err) => setError(getApiErrorMessage(err, 'تعذر تحميل الحضور.')));
  }, [programId, selected, sessionId, setError]);

  const recordMap = new Map(records.map((row) => [row.enrollmentId, row]));

  return (
    <section className="ccm-panel">
      <h2>مركز الحضور</h2>
      <FormSelect id="attendance-session" label="الجلسة" value={sessionId} onChange={(e) => setSessionId(e.target.value)}>
        {sessions.map((session) => <option key={session.id} value={session.id}>{session.title} — {session.cohortName}</option>)}
      </FormSelect>
      {!readOnly && sessionId ? (
        <div className="ccm-toolbar">
          <Button type="button" variant="outline" onClick={async () => {
            try {
              const win = await openAttendanceWindow(sessionId, { duration_seconds: 600 });
              setMessage(`نافذة الحضور مفتوحة. الرمز: ${win.code}`);
            } catch (err) {
              setError(getApiErrorMessage(err, 'تعذر فتح نافذة الحضور.'));
            }
          }}>فتح نافذة الحضور</Button>
          <Button type="button" variant="outline" onClick={async () => {
            try {
              await markAllPresent(sessionId, { mode: 'safe' });
              setMessage('تم تسجيل الحاضرين وفق الوضع الآمن.');
              const attendance = await listSessionAttendance(sessionId);
              setRecords(attendance?.records || []);
            } catch (err) {
              setError(getApiErrorMessage(err, 'تعذر التحضير الجماعي.'));
            }
          }}>تحضير جماعي آمن</Button>
        </div>
      ) : null}
      <FormInput id="attendance-reason" label="سبب التصحيح عند التعديل" value={reason} onChange={(e) => setReason(e.target.value)} />
      <div className="ccm-table-wrap">
        <table className="ccm-table">
          <thead>
            <tr>
              <th>المتدرب</th>
              <th>الحالة المسجّلة</th>
              <th>تحديث</th>
            </tr>
          </thead>
          <tbody>
            {roster.map((row) => {
              const record = recordMap.get(row.id);
              return (
                <tr key={row.id}>
                  <td>{row.fullName}</td>
                  <td>{record ? courseLabel(record.status) : 'لا يوجد سجل'}</td>
                  <td>
                    {!readOnly ? (
                      <FormSelect
                        id={`att-${row.id}`}
                        label="الحالة"
                        value={record?.status || ''}
                        onChange={async (e) => {
                          try {
                            await setAttendanceStatus(sessionId, {
                              enrollment_id: row.id,
                              status: e.target.value,
                              reason: record ? reason : undefined,
                            });
                            setMessage('تم حفظ الحضور.');
                            const attendance = await listSessionAttendance(sessionId);
                            setRecords(attendance?.records || []);
                          } catch (err) {
                            setError(getApiErrorMessage(err, 'تعذر حفظ الحضور.'));
                          }
                        }}
                      >
                        <option value="">اختر</option>
                        {['present', 'late', 'absent', 'excused'].map((status) => (
                          <option key={status} value={status}>{courseLabel(status)}</option>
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

function AssessmentPanel({ programId, kind, readOnly, setError, setMessage }) {
  const [assessments, setAssessments] = useState([]);
  const [comparison, setComparison] = useState(null);
  useEffect(() => {
    listProgramAssessments(programId).then((rows) => setAssessments(Array.isArray(rows) ? rows : [])).catch((err) => setError(getApiErrorMessage(err, 'تعذر تحميل الاختبارات.')));
  }, [programId, setError]);
  const assessment = assessments.find((row) => row.kind === (kind === 'pre' ? 'PRE_TEST' : 'POST_TEST')) || null;
  return (
    <section className="ccm-panel">
      <h2>{kind === 'pre' ? 'الاختبار القبلي' : 'الاختبار البعدي'}</h2>
      <TrainingAssessmentEditor
        programId={programId}
        kind={kind}
        assessment={assessment}
        readOnly={readOnly}
        titleFallback={kind === 'pre' ? 'اختبار قبلي' : 'اختبار بعدي'}
        onSaved={async () => {
          setAssessments(await listProgramAssessments(programId));
          setMessage('تم تحديث الاختبار.');
        }}
      />
      <Button type="button" variant="outline" onClick={async () => {
        try { setComparison(await getPrePostComparison(programId)); }
        catch (err) { setError(getApiErrorMessage(err, 'تعذر تحميل المقارنة.')); }
      }}>مقارنة القبلي والبعدي</Button>
      {comparison?.items?.length ? (
        <ul>
          {comparison.items.map((row) => (
            <li key={row.enrollmentId}>{row.traineeName} — قبلي {row.preScore ?? '—'} — بعدي {row.postScore ?? '—'}</li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}

function EvaluationPanel({ programId, setError }) {
  const [evaluation, setEvaluation] = useState(null);
  useEffect(() => {
    getProgramEvaluation(programId).then(setEvaluation).catch((err) => setError(getApiErrorMessage(err, 'تعذر تحميل التقييم.')));
  }, [programId, setError]);
  return (
    <section className="ccm-panel">
      <h2>التقييم النهائي</h2>
      {evaluation ? <EvaluationAnalyticsPanel evaluation={evaluation} /> : <p className="ccm-empty">لا توجد بيانات تقييم بعد.</p>}
    </section>
  );
}

function ProgressPanel({ programId, cohorts, readOnly, setError, setMessage }) {
  const [roster, setRoster] = useState([]);
  const [cohortId, setCohortId] = useState('');
  useEffect(() => {
    listProgramRoster(programId, { cohortId, limit: 50 }).then((data) => setRoster(data?.items || [])).catch((err) => setError(getApiErrorMessage(err, 'تعذر تحميل التقدم.')));
  }, [programId, cohortId, setError]);
  return (
    <section className="ccm-panel">
      <h2>التقدم والساعات</h2>
      <FormSelect id="progress-cohort" label="الدفعة" value={cohortId} onChange={(e) => setCohortId(e.target.value)}>
        <option value="">كل الدفعات</option>
        {cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
      </FormSelect>
      <div className="ccm-table-wrap">
        <table className="ccm-table">
          <thead>
            <tr>
              <th>المتدرب</th>
              <th>الحالة</th>
              <th>الساعات المعترف بها</th>
              <th>نسبة الإكمال</th>
              <th>إجراءات</th>
            </tr>
          </thead>
          <tbody>
            {roster.map((row) => (
              <tr key={row.id}>
                <td>{row.fullName}</td>
                <td>{courseLabel(row.status)}</td>
                <td>{row.hoursCompleted ?? 0}</td>
                <td>{row.completionPct ?? 0}%</td>
                <td>
                  {!readOnly ? (
                    <div className="ccm-toolbar">
                      <Button type="button" variant="outline" className="btn--sm" onClick={async () => {
                        try {
                          const progress = await recomputeProgress(row.id);
                          setMessage(`التقدم: ${progress.completionPct}%`);
                        } catch (err) {
                          setError(getApiErrorMessage(err, 'تعذر إعادة الاحتساب.'));
                        }
                      }}>إعادة حساب</Button>
                      <Button type="button" variant="outline" className="btn--sm" onClick={async () => {
                        try { await approveCompletion(row.id); setMessage('تم اعتماد الإكمال.'); }
                        catch (err) { setError(getApiErrorMessage(err, 'تعذر اعتماد الإكمال.')); }
                      }}>اعتماد الإكمال</Button>
                      <Button type="button" variant="outline" className="btn--sm" onClick={async () => {
                        try { const cert = await issueCertificate(row.id); setMessage(`صدرت شهادة: ${cert.certificateNumber}`); }
                        catch (err) { setError(getApiErrorMessage(err, 'تعذر إصدار الشهادة.')); }
                      }}>إصدار شهادة</Button>
                    </div>
                  ) : null}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </section>
  );
}

function FinalizationPanel({ programId, cohorts, readOnly, isAdmin, setMessage }) {
  const [cohortId, setCohortId] = useState('');
  const [readiness, setReadiness] = useState(null);
  const [open, setOpen] = useState(false);
  const [reportId, setReportId] = useState(null);
  useEffect(() => {
    getCompletionReadiness(programId, { cohortId: cohortId || undefined }).then(setReadiness).catch(() => setReadiness(null));
  }, [programId, cohortId]);
  return (
    <>
      <section className="ccm-panel">
        <div className="ccm-toolbar" style={{ justifyContent: 'space-between' }}>
          <h2>مركز الإكمال والتقارير</h2>
          {!readOnly ? <Button type="button" variant="primary" onClick={() => setOpen(true)}>إنهاء التدريب</Button> : null}
        </div>
        <FormSelect id="final-cohort" label="الدفعة" value={cohortId} onChange={(e) => setCohortId(e.target.value)}>
          <option value="">كل الدفعات</option>
          {cohorts.map((cohort) => <option key={cohort.id} value={cohort.id}>{cohort.name}</option>)}
        </FormSelect>
        {readiness ? (
          <>
            <TrainingReadinessCard counts={readiness.counts} />
            <ul>
              {(readiness.trainees || []).map((row) => (
                <li key={row.enrollmentId}>
                  {row.fullName} — <CompletionStatusBadge status={row.lifecycleStatus} />
                  <Button type="button" variant="outline" className="btn--sm" onClick={() => setReportId(row.enrollmentId)}>التقرير الفردي</Button>
                </li>
              ))}
            </ul>
          </>
        ) : <p className="ccm-empty">تعذر تحميل الجاهزية.</p>}
      </section>
      <section className="ccm-panel">
        <CourseReportDashboard programId={programId} cohortId={cohortId || undefined} canGenerate={!readOnly} />
      </section>
      <TrainingFinalizationModal open={open} onClose={() => setOpen(false)} programId={programId} cohorts={cohorts} canExceptional={isAdmin} onFinalized={() => setMessage('تم تنفيذ إجراء إنهاء التدريب.')} />
      <AppModal open={Boolean(reportId)} onClose={() => setReportId(null)} title="التقرير الفردي" size="lg">
        {reportId ? <IndividualReportView enrollmentId={reportId} canGenerate={!readOnly} /> : null}
      </AppModal>
    </>
  );
}

function ActivityPanel({ programId, setError, locale = 'ar' }) {
  const [data, setData] = useState({ items: [], total: 0, page: 1 });
  const [search, setSearch] = useState('');
  const [action, setAction] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(1);
  useEffect(() => {
    listCourseActivity(programId, {
      page,
      limit: 20,
      search: search || undefined,
      action: action || undefined,
      from: from || undefined,
      to: to || undefined,
    })
      .then(setData)
      .catch((err) => setError(getApiErrorMessage(err, 'تعذر تحميل سجل النشاط.')));
  }, [programId, search, action, from, to, page, setError]);
  return (
    <section className="ccm-panel">
      <h2>سجل النشاط الإداري</h2>
      <div className="ccm-toolbar">
        <FormInput id="activity-search" label="بحث" value={search} onChange={(e) => { setPage(1); setSearch(e.target.value); }} />
        <FormInput id="activity-action" label="نوع الإجراء" value={action} onChange={(e) => { setPage(1); setAction(e.target.value); }} />
        <FormInput id="activity-from" label="من تاريخ" type="date" value={from} onChange={(e) => { setPage(1); setFrom(e.target.value); }} />
        <FormInput id="activity-to" label="إلى تاريخ" type="date" value={to} onChange={(e) => { setPage(1); setTo(e.target.value); }} />
      </div>
      {(data.items || []).length ? (
        <ul className="ccm-activity">
          {data.items.map((item) => (
            <li key={item.id}>
              <strong>{courseActionLabel(item.actionType, locale)}</strong>
              {' — '}
              {item.actorName || 'نظام'}
              {' — '}
              {formatWhen(item.createdAt)}
            </li>
          ))}
        </ul>
      ) : (
        <p className="ccm-empty">لا توجد أحداث مسجّلة لهذه الدورة. لن يتم إنشاء سجل تاريخي غير موجود.</p>
      )}
      <div className="ccm-toolbar">
        <Button type="button" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>السابق</Button>
        <span>صفحة {page} — الإجمالي {data.total || 0}</span>
        <Button type="button" variant="outline" disabled={(data.items || []).length < 20} onClick={() => setPage((p) => p + 1)}>التالي</Button>
      </div>
    </section>
  );
}

function SettingsPanel({ course, readOnly, busy, onEdit, onPublish, onArchive, onRestore }) {
  return (
    <section className="ccm-panel">
      <h2>إعدادات الدورة</h2>
      <div className="ccm-info">
        <div><strong>الحالة</strong><p>{courseLabel(course.status)}</p></div>
        <div><strong>طريقة التدريب</strong><p>{courseLabel(course.deliveryMode)}</p></div>
        <div><strong>الساعات المطلوبة</strong><p>{course.requiredHours ?? '—'}</p></div>
        <div><strong>نسبة الحضور</strong><p>{course.requiredAttendancePct ?? '—'}</p></div>
        <div><strong>المنطقة الزمنية</strong><p>{course.timezone || 'Asia/Amman'}</p></div>
        <div><strong>الاختبار القبلي</strong><p>{course.requiresPreTest ? 'مطلوب' : 'اختياري'}</p></div>
        <div><strong>الاختبار البعدي</strong><p>{course.requiresPostTest ? 'مطلوب' : 'اختياري'}</p></div>
        <div><strong>المهمات</strong><p>{course.requiresTasks ? 'مطلوبة' : 'اختيارية'}</p></div>
      </div>
      {!readOnly ? (
        <div className="ccm-toolbar">
          <Button type="button" variant="primary" onClick={onEdit}>تعديل البيانات</Button>
          {course.status === 'ARCHIVED' ? (
            <Button type="button" variant="outline" disabled={busy} onClick={onRestore}>استعادة</Button>
          ) : (
            <>
              <Button type="button" variant="outline" disabled={busy || course.status === 'PUBLISHED'} onClick={onPublish}>نشر</Button>
              <Button type="button" variant="outline" disabled={busy} onClick={onArchive}>أرشفة</Button>
            </>
          )}
        </div>
      ) : <p>عرض فقط.</p>}
    </section>
  );
}
