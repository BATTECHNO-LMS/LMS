import { useState, useEffect } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { Calendar, ClipboardList, Sparkles } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../../components/common/Button.jsx';
import { LoadingSpinner } from '../../../../components/common/LoadingSpinner.jsx';
import { FileDropzone } from '../../../../components/forms/FileDropzone.jsx';
import { FormTextarea } from '../../../../components/forms/FormTextarea.jsx';
import { FormInput } from '../../../../components/forms/FormInput.jsx';
import { StatusBadge } from '../../../../components/admin/StatusBadge.jsx';
import {
  useStudentOpportunityTasks,
  useSubmitFieldTrainingTask,
  downloadFieldTrainingSubmission,
  downloadTaskInstructionFile,
  saveFieldTrainingSubmissionBlob,
  submitFieldTrainingTaskWithMeta,
} from '../../../../features/fieldTraining/index.js';
import { StudentTaskInstructionSection } from '../../../student/fieldTraining/components/StudentTaskInstructionSection.jsx';
import { getApiErrorMessage } from '../../../../services/apiHelpers.js';
import { formatFtDate } from '../../../../features/fieldTraining/fieldTrainingUi.js';
import { formatScore, resolveTaskPresentation, hasRealSubmission } from '../../../../features/fieldTraining/fieldTrainingTaskSemantics.js';
import { StudentFlexibleSubmissionForm } from './StudentFlexibleSubmissionForm.jsx';
import { StudentLearningPathPanel } from '../../../student/fieldTraining/components/StudentLearningPathPanel.jsx';
import {
  GRADING_MODES,
  resolveTaskGradingMode,
  gradingModeLabelKey,
  SUBMISSION_ACCEPT_ALL,
} from '../../../../features/fieldTraining/fieldTrainingGrading.js';
import { useQueryClient } from '@tanstack/react-query';
import { fieldTrainingKeys } from '../../../../features/fieldTraining/hooks/fieldTrainingQueryKeys.js';

export function StudentFieldTrainingTasksPanel({ opportunityId }) {
  const { t, i18n } = useTranslation('fieldTraining');
  const english = String(i18n.language || '').toLowerCase().startsWith('en');
  const { t: tCommon } = useTranslation('common');
  const location = useLocation();
  const qc = useQueryClient();
  const { data, isLoading, isError, refetch } = useStudentOpportunityTasks(opportunityId);
  const submitMut = useSubmitFieldTrainingTask(opportunityId);
  const [pendingFiles, setPendingFiles] = useState({});
  const [solutionNotes, setSolutionNotes] = useState({});
  const [projectUrls, setProjectUrls] = useState({});
  const [uploadProgress, setUploadProgress] = useState({});
  const [replacingId, setReplacingId] = useState(null);
  const [error, setError] = useState('');
  const [downloadError, setDownloadError] = useState('');
  const [submitSuccess, setSubmitSuccess] = useState(false);
  const [submittingTaskId, setSubmittingTaskId] = useState(null);

  useEffect(() => {
    if (location.state?.taskSubmitted) {
      setSubmitSuccess(true);
      window.history.replaceState({}, document.title);
    }
  }, [location.state?.taskSubmitted]);

  const tasks = data?.tasks ?? [];
  const journey = data?.learning_path || null;

  async function handleSubmit(taskId, gradingMode) {
    const files = pendingFiles[taskId] || [];
    const notes = (solutionNotes[taskId] || '').trim();
    const projectUrl = (projectUrls[taskId] || '').trim() || null;
    if (!files.length && !notes && !projectUrl) return;
    if (submittingTaskId) return;
    setError('');
    setSubmittingTaskId(taskId);
    try {
      await submitFieldTrainingTaskWithMeta(taskId, files, {
        accept: SUBMISSION_ACCEPT_ALL,
        maxBytes: 100 * 1024 * 1024,
        solution_notes: notes || null,
        final_student_notes: notes || null,
        project_url: projectUrl,
        onProgress: (percent) => setUploadProgress((p) => ({ ...p, [taskId]: percent })),
      });
      setPendingFiles((p) => {
        const next = { ...p };
        delete next[taskId];
        return next;
      });
      setSolutionNotes((p) => {
        const next = { ...p };
        delete next[taskId];
        return next;
      });
      setProjectUrls((p) => {
        const next = { ...p };
        delete next[taskId];
        return next;
      });
      setUploadProgress((p) => {
        const next = { ...p };
        delete next[taskId];
        return next;
      });
      setReplacingId(null);
      qc.invalidateQueries({ queryKey: fieldTrainingKeys.tasks(opportunityId, 'student') });
      refetch();
      setSubmitSuccess(true);
    } catch (err) {
      if (err?.code === 'TOO_LARGE' || err?.code === 'FILE_TOO_LARGE') {
        setError(t('tasks.fileTooLarge'));
      } else if (err?.code === 'INVALID_TYPE' || err?.code === 'FILE_VALIDATION_ERROR') {
        setError(t('tasks.unsupportedType'));
      } else {
        setError(getApiErrorMessage(err, t('tasks.serverError')));
      }
    } finally {
      setSubmittingTaskId(null);
    }
  }

  async function handleDownloadInstruction(taskId) {
    setDownloadError('');
    try {
      const file = await downloadTaskInstructionFile(taskId, { asAdmin: false });
      if (file) saveFieldTrainingSubmissionBlob(file);
    } catch (err) {
      setDownloadError(getApiErrorMessage(err, tCommon('errors.generic')));
    }
  }

  async function handleDownload(submissionId) {
    setDownloadError('');
    try {
      const file = await downloadFieldTrainingSubmission(submissionId, { asAdmin: false });
      if (file) saveFieldTrainingSubmissionBlob(file);
    } catch (err) {
      setDownloadError(getApiErrorMessage(err, tCommon('errors.generic')));
    }
  }

  if (isLoading) return <LoadingSpinner />;
  if (isError) {
    return <p className="form-field__error">{t('studentTraining.loadError')}</p>;
  }

  if (!tasks.length) {
    return (
      <div className="ft-panel-locked ft-panel-locked--premium">
        <ClipboardList size={40} aria-hidden />
        <h3>{t('tasks.studentEmptyTitle')}</h3>
        <p>{t('studentTraining.noTasks')}</p>
      </div>
    );
  }

  return (
    <div className="ft-student-task-list">
      {submitSuccess ? (
        <p className="ft-student-task-list__success" role="status">
          {t('selfEval.submitSuccess')}
        </p>
      ) : null}
      {tasks.some((task) => task.mapping_unresolved || task.review_state === 'ADMIN_REVIEW_REQUIRED') ? (
        <p className="ft-assign__warn" role="status">
          {t('tasks.assignment.reviewState', { count: 1 })}
        </p>
      ) : null}
      <StudentLearningPathPanel journey={journey} />
      {error ? (
        <p className="ft-student-task-list__error" role="alert">
          {error}
        </p>
      ) : null}
      {downloadError ? (
        <p className="ft-student-task-list__error" role="alert">
          {downloadError}
        </p>
      ) : null}
      {[
        { key: 'mandatory', title: t('tasks.assignment.mandatorySection'), rows: tasks.filter((task) => task.effective_requirement !== 'OPTIONAL' && !hasRealSubmission(task.submission)) },
        { key: 'optional', title: t('tasks.assignment.optionalSection'), rows: tasks.filter((task) => task.effective_requirement === 'OPTIONAL' && !hasRealSubmission(task.submission)) },
        { key: 'completed', title: t('tasks.assignment.completedSection'), rows: tasks.filter((task) => hasRealSubmission(task.submission)) },
      ].map((section) =>
        section.rows.length ? (
          <section key={section.key} className="ft-student-task-section">
            <h3 className="ft-student-task-section__title">{section.title}</h3>
            {section.rows.map((task, index) => {
        const presented = resolveTaskPresentation({ task, submission: task.submission });
        const submitted = presented.submitted;
        const locked = Boolean(task.learning_path_locked) && !submitted;
        const showUpload = (!submitted || replacingId === task.id) && !locked;
        const gradingMode = resolveTaskGradingMode(task);
        const files = pendingFiles[task.id] || [];
        const busy = submittingTaskId === task.id || submitMut.isPending;

        return (
          <article key={task.id} className="ft-task-item ft-student-task-item">
            <div className="ft-task-item__index" aria-hidden>
              {index + 1}
            </div>
            <div className="ft-task-item__body">
              <header className="ft-task-item__head">
                <h3 className="ft-task-item__title">{task.title}</h3>
                <div className="ft-task-item__badges">
                  {task.is_final_task ? (
                    <StatusBadge variant="warning">{t('tasks.finalTaskBadge')}</StatusBadge>
                  ) : null}
                  <StatusBadge variant={task.effective_requirement === 'OPTIONAL' || task.is_required === false ? 'muted' : 'warning'}>
                    {task.effective_requirement === 'OPTIONAL' || task.is_required === false ? t('tasks.optionalBadge') : t('tasks.requiredBadge')}
                  </StatusBadge>
                  <StatusBadge variant="info">
                    {gradingMode === GRADING_MODES.AI ? <Sparkles size={12} aria-hidden /> : null}{' '}
                    {t(gradingModeLabelKey(gradingMode))}
                  </StatusBadge>
                  {task.task_type ? (
                    <StatusBadge variant="info">{t(`tasks.submission.types.${task.task_type}`, task.task_type)}</StatusBadge>
                  ) : null}
                  {submitted ? (
                    <StatusBadge variant="success">{t('tasks.submitted')}</StatusBadge>
                  ) : task.submission?.is_draft ? (
                    <StatusBadge variant="muted">{t('tasks.submission.draft')}</StatusBadge>
                  ) : (
                    <StatusBadge variant="warning">{t('tasks.pending')}</StatusBadge>
                  )}
                </div>
              </header>
              {task.description ? <p className="ft-task-item__desc">{task.description}</p> : null}
              {locked ? (
                <p className="ft-path__lock" role="status">
                  {t('tasks.learningPath.lockedNotice')}{' '}
                  {(task.learning_path_lock_reasons || []).map((reason) => reason.message).join(' · ')}
                </p>
              ) : null}
              {task.evaluation_criteria?.length ? (
                <div className="ft-eval ft-eval--student">
                  <strong>{t('tasks.evaluation.studentTitle')}</strong>
                  <ul>
                    {task.evaluation_criteria.map((criterion) => (
                      <li key={criterion.id || criterion.criterion_name}>
                        <strong>{criterion.criterion_name}</strong>
                        {criterion.weight != null ? ` (${criterion.weight}%)` : ''}
                        {criterion.max_marks != null ? ` · ${criterion.max_marks}` : ''}
                        {criterion.is_mandatory ? ` · ${t('tasks.evaluation.mandatory')}` : ''}
                        {criterion.criterion_description ? <div>{criterion.criterion_description}</div> : null}
                        {criterion.acceptance_conditions ? <div>{criterion.acceptance_conditions}</div> : null}
                        {criterion.required_evidence ? <div>{criterion.required_evidence}</div> : null}
                        {(criterion.performance_levels || []).length ? (
                          <div>
                            {(criterion.performance_levels || []).map((level) => `${level.label}: ${level.min}`).join(' · ')}
                          </div>
                        ) : null}
                      </li>
                    ))}
                  </ul>
                </div>
              ) : null}
              {gradingMode === GRADING_MODES.NONE ? (
                <p className="ft-task-item__desc" role="note">
                  {t('tasks.noGradingNotice')}
                </p>
              ) : null}

              <StudentTaskInstructionSection
                task={task}
                onDownload={() => handleDownloadInstruction(task.id)}
              />

              <div className="ft-task-item__meta">
                {task.due_date ? (
                  <span className="ft-task-item__badge">
                    <Calendar size={14} aria-hidden />
                    {t('tasks.dueDate')}: {formatFtDate(task.due_date)}
                  </span>
                ) : null}
              </div>

              {task.student_evaluation ? (
                <div className="ft-eval ft-eval--student">
                  <strong>{t('tasks.evaluation.resubmissionTitle')}</strong>
                  <p>
                    {t(`tasks.evaluation.states.${task.student_evaluation.state}`, task.student_evaluation.state)}
                    {task.student_evaluation.official_score != null
                      ? ` · ${task.student_evaluation.official_score}`
                      : ''}
                  </p>
                  {(task.student_evaluation.strengths || []).length ? (
                    <p>{(task.student_evaluation.strengths || []).join(' · ')}</p>
                  ) : null}
                  {(task.student_evaluation.weaknesses || []).length ? (
                    <p>{(task.student_evaluation.weaknesses || []).join(' · ')}</p>
                  ) : null}
                  <p>
                    {task.student_evaluation.resubmission?.allowed
                      ? t('tasks.evaluation.resubmitAvailable')
                      : t('tasks.evaluation.resubmitBlocked')}
                    {` · ${t('tasks.evaluation.attemptsUsed')}: ${task.student_evaluation.resubmission?.attempts_used || 0}`}
                  </p>
                </div>
              ) : null}
              {task.code_assessment?.revision || task.task_type === 'PROGRAMMING_ASSIGNMENT' ? (
                <div className="ft-eval ft-eval--student">
                  <strong>{t('tasks.codeAssessment.studentTitle')}</strong>
                  {task.code_assessment?.revision ? (
                    <p>
                      {t('tasks.codeAssessment.frozenCommit')}: {task.code_assessment.revision.frozen_commit}
                    </p>
                  ) : null}
                  <p>
                    {t('tasks.codeAssessment.verification')}: {task.code_assessment?.revision?.verification_status || '—'}
                  </p>
                  <p>{task.code_assessment?.isolation?.blocker || t('tasks.codeAssessment.executionDisabled')}</p>
                  <p>
                    {t('tasks.codeAssessment.buildStatus')}:{' '}
                    {task.code_assessment?.observed_results?.build_status || t('tasks.codeAssessment.notExecuted')}
                  </p>
                  <p>{t('tasks.codeAssessment.aiSeparated')}</p>
                </div>
              ) : null}
              {submitted && presented.evaluationLabelAr ? (
                <p className="ft-task-item__review">
                  {t('tasks.submissionState')}:{' '}
                  {english
                    ? presented.submitted
                      ? t('tasks.submitted')
                      : t('tasks.reviewStatuses.not_submitted')
                    : presented.submissionLabelAr}
                  {' · '}
                  {t('tasks.evaluationState')}:{' '}
                  {english
                    ? t(`tasks.reviewStatuses.${presented.reviewStatus || 'pending'}`, presented.evaluationLabelAr)
                    : presented.evaluationLabelAr}
                  {presented.score != null
                    ? ` · ${t('scoreBreakdown.grade')}: ${formatScore(presented.score, presented.maxScore || 100, english ? 'None' : undefined)}`
                    : ` · ${t('scoreBreakdown.noGrade')}`}
                  {presented.timingLabelAr
                    ? ` · ${english ? (presented.isLate ? 'Late' : 'On time') : presented.timingLabelAr}`
                    : ''}
                </p>
              ) : null}
              {submitted && task.submission?.instructor_feedback ? (
                <div className="ft-task-item__feedback">
                  <strong>{t('tasks.instructorFeedback')}</strong>
                  <p>{task.submission.instructor_feedback}</p>
                </div>
              ) : null}
              {submitted &&
              (task.submission?.ai_response_inserted_text ||
                task.submission?.student_self_evaluation_input) ? (
                <div className="ft-task-item__feedback ft-task-item__ai-summary">
                  {task.submission.student_self_evaluation_input ? (
                    <>
                      <strong>{t('selfEval.studentInputLabel')}</strong>
                      <p>{task.submission.student_self_evaluation_input}</p>
                    </>
                  ) : null}
                  {task.submission.ai_response_inserted_text ? (
                    <>
                      <strong>{t('selfEval.aiResultLabel')}</strong>
                      <p>{task.submission.ai_response_inserted_text}</p>
                    </>
                  ) : null}
                </div>
              ) : null}

              {submitted && replacingId !== task.id ? (
                <div className="ft-task-card__submitted ft-student-task-item__submitted">
                  {task.submission.receipt_code ? (
                    <span>{t('tasks.submission.receipt')}: {task.submission.receipt_code}</span>
                  ) : null}
                  <span>
                    {task.submission.files?.length
                      ? t('tasks.filesCount', { count: task.submission.files.length })
                      : `${t('tasks.file')}: ${task.submission.file_name || t('common.unavailable', 'غير متوفر')}`}
                  </span>
                  {task.submission.submitted_file_history?.length ? (
                    <span>{t('tasks.submission.historyCount', { count: task.submission.submitted_file_history.length })}</span>
                  ) : null}
                  {task.submission?.id ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="btn--sm"
                      onClick={() => handleDownload(task.submission.id)}
                    >
                      {t('tasks.download')}
                    </Button>
                  ) : null}
                  {gradingMode === GRADING_MODES.AI ? (
                    <Link
                      className="btn btn--outline btn--sm"
                      to={`/student/field-training/${opportunityId}/tasks/${task.id}/self-evaluation`}
                    >
                      {t('selfEval.viewSubmission')}
                    </Link>
                  ) : presented.evaluationState === 'returned' || task.student_evaluation?.resubmission?.allowed ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="btn--sm"
                      onClick={() => {
                        setReplacingId(task.id);
                        setPendingFiles((p) => ({ ...p, [task.id]: [] }));
                      }}
                    >
                      {t('tasks.replaceFile')}
                    </Button>
                  ) : null}
                </div>
              ) : null}

              {showUpload && gradingMode === GRADING_MODES.AI ? (
                <Link
                  className="btn btn--primary"
                  to={`/student/field-training/${opportunityId}/tasks/${task.id}/self-evaluation`}
                >
                  {t('tasks.selfEvalLink')}
                </Link>
              ) : null}

              {showUpload && gradingMode !== GRADING_MODES.AI ? (
                <StudentFlexibleSubmissionForm
                  task={task}
                  opportunityId={opportunityId}
                  busy={busy}
                  onError={setError}
                  onSubmitted={() => {
                    setReplacingId(null);
                    qc.invalidateQueries({ queryKey: fieldTrainingKeys.tasks(opportunityId, 'student') });
                    refetch();
                    setSubmitSuccess(true);
                  }}
                />
              ) : null}
            </div>
          </article>
        );
            })}
          </section>
        ) : null
      )}
    </div>
  );
}
