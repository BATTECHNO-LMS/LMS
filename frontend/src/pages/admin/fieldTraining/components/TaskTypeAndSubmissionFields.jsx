import { useTranslation } from 'react-i18next';
import { TASK_TYPES, FIELD_KINDS, defaultConfigForType, capabilityNotice } from '../../../../features/fieldTraining/taskSubmissionConfig.js';

export function emptySubmissionForm() {
  return {
    taskType: '',
    linkedAssessmentId: '',
    requiredKinds: [],
    enabledKinds: [],
  };
}

export function submissionFormFromTask(task) {
  const config = task?.submission_requirements || task?.submission_config || defaultConfigForType(task?.task_type);
  const fields = Array.isArray(config?.fields) ? config.fields : [];
  return {
    taskType: task?.task_type || '',
    linkedAssessmentId: task?.linked_assessment_id || '',
    enabledKinds: fields.map((row) => row.kind),
    requiredKinds: fields.filter((row) => row.required).map((row) => row.kind),
  };
}

export function submissionPayloadFromForm(form) {
  const taskType = form.taskType || null;
  if (!taskType) {
    return { task_type: null, submission_config: null, linked_assessment_id: form.linkedAssessmentId || null };
  }
  const defaults = defaultConfigForType(taskType);
  const kinds = form.enabledKinds?.length ? form.enabledKinds : defaults.fields.map((row) => row.kind);
  return {
    task_type: taskType,
    linked_assessment_id: form.linkedAssessmentId || null,
    submission_config: {
      ...defaults,
      fields: kinds.map((kind) => ({
        ...(defaults.fields.find((row) => row.kind === kind) || { id: kind, kind, label: kind }),
        required: (form.requiredKinds || []).includes(kind),
      })),
    },
  };
}

export function TaskTypeAndSubmissionFields({ value, onChange, assessments = [] }) {
  const { t } = useTranslation('fieldTraining');
  const form = value || emptySubmissionForm();
  const notice = capabilityNotice(form.taskType);

  function setType(taskType) {
    const defaults = defaultConfigForType(taskType);
    onChange({
      ...form,
      taskType,
      enabledKinds: defaults.fields.map((row) => row.kind),
      requiredKinds: defaults.fields.filter((row) => row.required).map((row) => row.kind),
    });
  }

  function toggleKind(kind, enabled) {
    const enabledKinds = enabled
      ? [...new Set([...(form.enabledKinds || []), kind])]
      : (form.enabledKinds || []).filter((item) => item !== kind);
    const requiredKinds = enabled
      ? form.requiredKinds || []
      : (form.requiredKinds || []).filter((item) => item !== kind);
    onChange({ ...form, enabledKinds, requiredKinds });
  }

  function toggleRequired(kind, required) {
    const requiredKinds = required
      ? [...new Set([...(form.requiredKinds || []), kind])]
      : (form.requiredKinds || []).filter((item) => item !== kind);
    const enabledKinds = required ? [...new Set([...(form.enabledKinds || []), kind])] : form.enabledKinds || [];
    onChange({ ...form, enabledKinds, requiredKinds });
  }

  return (
    <div className="ft-manage-form">
      <label className="form-field">
        <span className="form-field__label">{t('tasks.submission.taskType')}</span>
        <select
          className="form-field__control"
          value={form.taskType}
          onChange={(e) => setType(e.target.value)}
        >
          <option value="">{t('tasks.submission.legacyType')}</option>
          {TASK_TYPES.map((type) => (
            <option key={type} value={type}>
              {t(`tasks.submission.types.${type}`)}
            </option>
          ))}
        </select>
      </label>
      {notice ? <p className="form-field__hint" role="note">{t(`tasks.submission.${notice}`)}</p> : null}
      {form.taskType === 'ONLINE_QUIZ' ? (
        <label className="form-field">
          <span className="form-field__label">{t('tasks.submission.linkedAssessment')}</span>
          <select
            className="form-field__control"
            value={form.linkedAssessmentId || ''}
            onChange={(e) => onChange({ ...form, linkedAssessmentId: e.target.value })}
          >
            <option value="">{t('tasks.submission.noLinkedAssessment')}</option>
            {assessments.map((row) => (
              <option key={row.id} value={row.id}>
                {row.title || row.type}
              </option>
            ))}
          </select>
        </label>
      ) : null}
      {form.taskType ? (
        <fieldset className="form-field">
          <legend className="form-field__label">{t('tasks.submission.requirements')}</legend>
          {FIELD_KINDS.map((kind) => (
            <div key={kind} className="ft-manage-check">
              <label>
                <input
                  type="checkbox"
                  checked={(form.enabledKinds || []).includes(kind)}
                  onChange={(e) => toggleKind(kind, e.target.checked)}
                />
                {t(`tasks.submission.fields.${kind}`)}
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={(form.requiredKinds || []).includes(kind)}
                  onChange={(e) => toggleRequired(kind, e.target.checked)}
                />
                {t('tasks.submission.required')}
              </label>
            </div>
          ))}
        </fieldset>
      ) : null}
    </div>
  );
}
