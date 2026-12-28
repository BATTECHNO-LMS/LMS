import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../../components/common/Button.jsx';
import { FileDropzone } from '../../../../components/forms/FileDropzone.jsx';
import { FormTextarea } from '../../../../components/forms/FormTextarea.jsx';
import { FormInput } from '../../../../components/forms/FormInput.jsx';
import { submitFieldTrainingTaskWithMeta } from '../../../../features/fieldTraining/index.js';
import { getApiErrorMessage } from '../../../../services/apiHelpers.js';
import { SUBMISSION_ACCEPT_ALL } from '../../../../features/fieldTraining/fieldTrainingGrading.js';
import {
  acceptForField,
  capabilityNotice,
  fileExtension,
} from '../../../../features/fieldTraining/taskSubmissionConfig.js';

const FILE_KINDS = new Set(['pdf', 'word', 'zip', 'source', 'image', 'video', 'attachment']);
const URL_KINDS = new Set(['github', 'figma', 'video', 'website']);

function storageKey(taskId) {
  return `ft-submit-${taskId}`;
}

function readRecovery(taskId) {
  try {
    return JSON.parse(sessionStorage.getItem(storageKey(taskId)) || 'null');
  } catch {
    return null;
  }
}

export function StudentFlexibleSubmissionForm({
  task,
  opportunityId,
  busy,
  onSubmitted,
  onError,
}) {
  const { t } = useTranslation('fieldTraining');
  const requirements = task.submission_requirements || { legacy: true, fields: [] };
  const fields = requirements.fields?.length
    ? requirements.fields
    : [
        { kind: 'written', required: false },
        { kind: 'website', required: false },
        { kind: 'attachment', required: false },
      ];
  const draft = task.submission?.is_draft ? task.submission : null;
  const [files, setFiles] = useState([]);
  const [values, setValues] = useState(() => ({
    written: draft?.submission_payload?.written_answer || draft?.solution_notes || '',
    structured: draft?.submission_payload?.structured_response || '',
    github: draft?.submission_payload?.github_url || '',
    github_branch: draft?.submission_payload?.github_branch || '',
    github_commit: draft?.submission_payload?.github_commit || '',
    project_description: draft?.submission_payload?.project_description || '',
    setup_instructions: draft?.submission_payload?.setup_instructions || '',
    supporting_documentation: draft?.submission_payload?.supporting_documentation || '',
    figma: draft?.submission_payload?.figma_url || '',
    video: draft?.submission_payload?.video_url || '',
    website: draft?.submission_payload?.website_url || draft?.project_url || '',
  }));
  const [recoveredIds, setRecoveredIds] = useState(() => readRecovery(task.id)?.fileIds || []);
  const [progress, setProgress] = useState(null);
  const [preview, setPreview] = useState(false);
  const [localError, setLocalError] = useState('');
  const [saving, setSaving] = useState(false);
  const notice = capabilityNotice(task.task_type);
  const accept = useMemo(() => {
    const kinds = fields.filter((row) => FILE_KINDS.has(row.kind));
    const joined = kinds.flatMap((row) => (acceptForField(row.kind) || '').split(',').filter(Boolean));
    return joined.length ? joined.join(',') : SUBMISSION_ACCEPT_ALL;
  }, [fields]);

  useEffect(() => {
    const recovered = readRecovery(task.id);
    if (recovered?.values) setValues((prev) => ({ ...prev, ...recovered.values }));
  }, [task.id]);

  function validateLocal() {
    for (const row of fields) {
      if (!row.required) continue;
      if (FILE_KINDS.has(row.kind)) {
        const matched = files.filter((file) => {
          const formats = row.permitted_formats;
          return !formats || formats.includes(fileExtension(file.name));
        });
        const recovered = recoveredIds.length || draft?.files?.length;
        if (!matched.length && !recovered) return t('tasks.submission.requiredMissing', { field: t(`tasks.submission.fields.${row.kind}`) });
      } else if (URL_KINDS.has(row.kind) || row.kind === 'written' || row.kind === 'structured') {
        if (!String(values[row.kind] || '').trim() && !(row.kind === 'video' && files.length)) {
          return t('tasks.submission.requiredMissing', { field: t(`tasks.submission.fields.${row.kind}`) });
        }
      }
    }
    for (const file of files) {
      if (file.size > 100 * 1024 * 1024) return t('tasks.fileTooLarge');
    }
    return '';
  }

  function payload() {
    return {
      solution_notes: values.written || null,
      written_answer: values.written || null,
      structured_response: values.structured || null,
      github_url: values.github || null,
      github_branch: values.github_branch || null,
      github_commit: values.github_commit || null,
      project_description: values.project_description || null,
      setup_instructions: values.setup_instructions || null,
      supporting_documentation: values.supporting_documentation || null,
      figma_url: values.figma || null,
      video_url: values.video || null,
      website_url: values.website || null,
      project_url: values.website || null,
      final_student_notes: values.written || null,
    };
  }

  async function persist({ draftSave = false } = {}) {
    const error = draftSave ? '' : validateLocal();
    if (error) {
      setLocalError(error);
      return;
    }
    if (saving) return;
    setSaving(true);
    setLocalError('');
    const idempotencyKey = readRecovery(task.id)?.idempotencyKey || `${task.id}-${Date.now()}`;
    sessionStorage.setItem(
      storageKey(task.id),
      JSON.stringify({ values, fileIds: recoveredIds, idempotencyKey })
    );
    try {
      const result = await submitFieldTrainingTaskWithMeta(task.id, files, {
        ...payload(),
        fileIds: recoveredIds,
        accept,
        maxBytes: 100 * 1024 * 1024,
        draft: draftSave,
        idempotency_key: draftSave ? undefined : idempotencyKey,
        confirm_submit: !draftSave,
        onProgress: (percent) => setProgress(percent),
      });
      const ids = [
        ...recoveredIds,
        ...((result?.submission?.files || []).map((row) => row.file_id).filter(Boolean)),
      ];
      sessionStorage.setItem(storageKey(task.id), JSON.stringify({ values, fileIds: ids, idempotencyKey }));
      if (!draftSave) sessionStorage.removeItem(storageKey(task.id));
      setFiles([]);
      setPreview(false);
      onSubmitted?.(result);
    } catch (err) {
      const recovered = readRecovery(task.id) || {};
      if (err?.response?.data?.data?.submission?.files) {
        recovered.fileIds = err.response.data.data.submission.files.map((row) => row.file_id).filter(Boolean);
      }
      sessionStorage.setItem(storageKey(task.id), JSON.stringify({ ...recovered, values, idempotencyKey }));
      const message = getApiErrorMessage(err, t('tasks.serverError'));
      setLocalError(message);
      onError?.(message);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="ft-task-card__upload ft-student-task-item__upload">
      {notice ? <p role="note">{t(`tasks.submission.${notice}`)}</p> : null}
      {task.task_type === 'ONLINE_QUIZ' ? (
        <p>
          <Link className="btn btn--outline btn--sm" to={`/student/field-training/${opportunityId}`}>
            {t('tasks.submission.openLinkedQuiz')}
          </Link>
        </p>
      ) : null}
      {draft ? <p role="status">{t('tasks.submission.draftRestored')}</p> : null}
      {recoveredIds.length ? <p role="status">{t('tasks.submission.uploadRecovered')}</p> : null}
      {fields.map((row) => {
        if (FILE_KINDS.has(row.kind)) return null;
        if (row.kind === 'written' || row.kind === 'structured') {
          return (
            <FormTextarea
              key={row.kind}
              label={`${t(`tasks.submission.fields.${row.kind}`)}${row.required ? ' *' : ''}`}
              value={values[row.kind] || ''}
              onChange={(e) => setValues((prev) => ({ ...prev, [row.kind]: e.target.value }))}
              rows={3}
            />
          );
        }
        return (
          <div key={row.kind}>
            <FormInput
              label={`${t(`tasks.submission.fields.${row.kind}`)}${row.required ? ' *' : ''}`}
              value={values[row.kind] || ''}
              onChange={(e) => setValues((prev) => ({ ...prev, [row.kind]: e.target.value }))}
              placeholder="https://"
            />
            {row.kind === 'github' ? (
              <>
                <FormInput
                  label={t('tasks.codeAssessment.branch')}
                  value={values.github_branch || ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, github_branch: e.target.value }))}
                />
                <FormInput
                  label={`${t('tasks.codeAssessment.commit')} *`}
                  value={values.github_commit || ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, github_commit: e.target.value }))}
                />
                <FormTextarea
                  label={t('tasks.codeAssessment.projectDescription')}
                  value={values.project_description || ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, project_description: e.target.value }))}
                  rows={2}
                />
                <FormTextarea
                  label={t('tasks.codeAssessment.setupInstructions')}
                  value={values.setup_instructions || ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, setup_instructions: e.target.value }))}
                  rows={2}
                />
                <FormTextarea
                  label={t('tasks.codeAssessment.supportingDocumentation')}
                  value={values.supporting_documentation || ''}
                  onChange={(e) => setValues((prev) => ({ ...prev, supporting_documentation: e.target.value }))}
                  rows={2}
                />
                <p role="note">{t('tasks.codeAssessment.noCredentials')}</p>
              </>
            ) : null}
          </div>
        );
      })}
      {fields.some((row) => FILE_KINDS.has(row.kind)) ? (
        <FileDropzone
          disabled={busy || saving}
          multiple
          hint={t('tasks.dropzoneHint')}
          meta={t('tasks.dropzoneMeta')}
          accept={accept}
          currentFileName={files.map((file) => file.name).join(', ') || draft?.file_name}
          onFile={(file) => {
            if (!file) return;
            setFiles((prev) => [...prev, file].slice(0, 10));
          }}
        />
      ) : null}
      {files.length ? (
        <ul className="ft-student-task-item__file-list">
          {files.map((file, index) => (
            <li key={`${file.name}-${index}`}>
              {file.name} ({Math.round(file.size / 1024)} KB)
              <Button
                type="button"
                variant="outline"
                className="btn--sm"
                onClick={() => setFiles((prev) => prev.filter((_, idx) => idx !== index))}
              >
                {t('tasks.delete')}
              </Button>
            </li>
          ))}
        </ul>
      ) : null}
      {progress != null ? <p role="status">{t('tasks.uploadProgress', { percent: progress })}</p> : null}
      {localError ? <p className="form-field__error" role="alert">{localError}</p> : null}
      {preview ? (
        <div className="ft-review-block" role="region" aria-label={t('tasks.submission.preview')}>
          <strong>{t('tasks.submission.preview')}</strong>
          <p>{values.written || '—'}</p>
          <p>{files.map((file) => file.name).join(', ') || t('tasks.submission.noNewFiles')}</p>
          <p>{[values.github, values.figma, values.video, values.website].filter(Boolean).join(' · ') || '—'}</p>
        </div>
      ) : null}
      <div className="ft-manage-form-actions">
        {requirements.allow_draft !== false && task.task_type !== 'ONLINE_QUIZ' ? (
          <Button type="button" variant="outline" className="btn--sm" disabled={saving || busy} onClick={() => persist({ draftSave: true })}>
            {t('tasks.submission.saveDraft')}
          </Button>
        ) : null}
        {!preview ? (
          <Button type="button" variant="primary" className="btn--sm" disabled={saving || busy} onClick={() => {
            const error = validateLocal();
            if (error) setLocalError(error);
            else setPreview(true);
          }}>
            {t('tasks.submission.review')}
          </Button>
        ) : (
          <Button type="button" variant="primary" className="btn--sm" disabled={saving || busy} onClick={() => persist()}>
            {saving ? t('tasks.uploading') : t('tasks.submission.confirm')}
          </Button>
        )}
      </div>
    </div>
  );
}
