import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../../components/common/Button.jsx';
import { FormInput } from '../../../../components/forms/FormInput.jsx';
import { FormTextarea } from '../../../../components/forms/FormTextarea.jsx';
import { apiClient } from '../../../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../../../services/apiHelpers.js';

function emptyConfig() {
  return {
    language: 'python',
    runtime: 'python-3.12',
    required_files: 'README.md\nsrc/main.py',
    require_readme: true,
    public_tests: 'sample addition | 1 2 | 3',
    private_tests: '',
    timeout_ms: 5000,
    memory_mb: 128,
    rubric_mapping: '',
  };
}

function parseTests(text, confidential) {
  return String(text || '')
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const [name, input, expected] = line.split('|').map((part) => part.trim());
      return { name, input, expected_output: expected, confidential };
    });
}

export function CodeAssessmentPanel({ tasks = [], apiScope = 'admin', submissionId = null }) {
  const { t } = useTranslation('fieldTraining');
  const base = apiScope === 'instructor' ? '/api/v1/instructor/field-training' : '/api/v1/admin/field-training';
  const programming = (tasks || []).filter((task) => task.task_type === 'PROGRAMMING_ASSIGNMENT');
  const [taskId, setTaskId] = useState(programming[0]?.id || '');
  const [form, setForm] = useState(emptyConfig);
  const [status, setStatus] = useState(null);
  const [submission, setSubmission] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!taskId && programming[0]?.id) setTaskId(programming[0].id);
  }, [programming, taskId]);

  useEffect(() => {
    apiClient
      .get(`${base}/code-execution/status`)
      .then((res) => setStatus(unwrapApiData(res)))
      .catch((err) => setError(getApiErrorMessage(err)));
  }, [base]);

  useEffect(() => {
    if (!taskId) return;
    apiClient
      .get(`${base}/tasks/${taskId}/code-assessment`)
      .then((res) => {
        const data = unwrapApiData(res);
        const config = data?.config;
        if (!config) return;
        setForm({
          language: config.language || 'python',
          runtime: config.runtime || 'python-3.12',
          required_files: (config.required_files || []).join('\n'),
          require_readme: config.require_readme !== false,
          public_tests: (config.public_tests || [])
            .map((row) => [row.name, row.input, row.expected_output].filter((part) => part != null).join(' | '))
            .join('\n'),
          private_tests: (config.private_tests || [])
            .map((row) => [row.name, row.input, row.expected_output].filter((part) => part != null).join(' | '))
            .join('\n'),
          timeout_ms: config.execution_limits?.timeout_ms || 5000,
          memory_mb: config.execution_limits?.memory_mb || 128,
          rubric_mapping: (config.rubric_mapping || []).map((row) => row.criterion || '').filter(Boolean).join('\n'),
        });
      })
      .catch((err) => setError(getApiErrorMessage(err)));
  }, [base, taskId]);

  useEffect(() => {
    if (!submissionId) {
      setSubmission(null);
      return;
    }
    apiClient
      .get(`${base}/submissions/${submissionId}/code-assessment`)
      .then((res) => setSubmission(unwrapApiData(res)))
      .catch((err) => setError(getApiErrorMessage(err)));
  }, [base, submissionId]);

  async function save() {
    setError('');
    setMessage('');
    try {
      await apiClient.put(`${base}/tasks/${taskId}/code-assessment`, {
        language: form.language,
        runtime: form.runtime,
        required_files: form.required_files.split('\n').map((row) => row.trim()).filter(Boolean),
        require_readme: form.require_readme,
        public_tests: parseTests(form.public_tests, false),
        private_tests: parseTests(form.private_tests, true),
        execution_limits: { timeout_ms: Number(form.timeout_ms), memory_mb: Number(form.memory_mb), network: false },
        rubric_mapping: form.rubric_mapping
          .split('\n')
          .map((row) => row.trim())
          .filter(Boolean)
          .map((criterion) => ({ criterion, source: 'verified_tests' })),
      });
      setMessage(t('tasks.codeAssessment.saved'));
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function verify() {
    if (!submissionId) return;
    setError('');
    try {
      const res = await apiClient.post(`${base}/submissions/${submissionId}/code-assessment/verify`);
      setSubmission((prev) => ({ ...(prev || {}), recheck: unwrapApiData(res) }));
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function requestExecution() {
    if (!submissionId) return;
    setError('');
    try {
      await apiClient.post(`${base}/submissions/${submissionId}/code-assessment/execute`);
    } catch (err) {
      setError(getApiErrorMessage(err, t('tasks.codeAssessment.executionDisabled')));
    }
  }

  if (!programming.length && !submissionId) return null;

  return (
    <section className="ft-eval" aria-labelledby="code-assessment-title">
      <h3 id="code-assessment-title">{t('tasks.codeAssessment.title')}</h3>
      <p>{t('tasks.codeAssessment.help')}</p>
      {status?.blocker ? <p role="status">{status.blocker}</p> : null}
      {programming.length ? (
        <>
          <label className="form-field">
            <span>{t('tasks.codeAssessment.task')}</span>
            <select value={taskId} onChange={(e) => setTaskId(e.target.value)}>
              {programming.map((task) => (
                <option key={task.id} value={task.id}>
                  {task.title}
                </option>
              ))}
            </select>
          </label>
          <FormInput label={t('tasks.codeAssessment.language')} value={form.language} onChange={(e) => setForm((prev) => ({ ...prev, language: e.target.value }))} />
          <FormInput label={t('tasks.codeAssessment.runtime')} value={form.runtime} onChange={(e) => setForm((prev) => ({ ...prev, runtime: e.target.value }))} />
          <FormTextarea label={t('tasks.codeAssessment.requiredFiles')} value={form.required_files} onChange={(e) => setForm((prev) => ({ ...prev, required_files: e.target.value }))} rows={3} />
          <FormTextarea label={t('tasks.codeAssessment.publicTests')} value={form.public_tests} onChange={(e) => setForm((prev) => ({ ...prev, public_tests: e.target.value }))} rows={3} />
          <FormTextarea label={t('tasks.codeAssessment.privateTests')} value={form.private_tests} onChange={(e) => setForm((prev) => ({ ...prev, private_tests: e.target.value }))} rows={3} />
          <FormInput label={t('tasks.codeAssessment.timeout')} value={form.timeout_ms} onChange={(e) => setForm((prev) => ({ ...prev, timeout_ms: e.target.value }))} />
          <FormInput label={t('tasks.codeAssessment.memory')} value={form.memory_mb} onChange={(e) => setForm((prev) => ({ ...prev, memory_mb: e.target.value }))} />
          <FormTextarea label={t('tasks.codeAssessment.rubricMapping')} value={form.rubric_mapping} onChange={(e) => setForm((prev) => ({ ...prev, rubric_mapping: e.target.value }))} rows={2} />
          <Button type="button" variant="primary" className="btn--sm" onClick={save} disabled={!taskId}>
            {t('tasks.codeAssessment.save')}
          </Button>
        </>
      ) : null}
      {submission ? (
        <div>
          <p>
            {t('tasks.codeAssessment.frozenCommit')}: {submission.revision?.frozen_commit || '—'}
          </p>
          <p>
            {t('tasks.codeAssessment.verification')}: {submission.revision?.verification_status || '—'}
          </p>
          <p>
            {t('tasks.codeAssessment.buildStatus')}: {submission.observed_results?.build_status || t('tasks.codeAssessment.notExecuted')}
          </p>
          <p>
            {t('tasks.codeAssessment.observed')}: {(submission.observed_results?.passed_tests || []).length} / {(submission.observed_results?.failed_tests || []).length}
          </p>
          <p>{t('tasks.codeAssessment.aiSeparated')}</p>
          <p>
            {t('tasks.codeAssessment.rubricMapped')}: {submission.rubric_mapping?.mapped ? t('tasks.codeAssessment.mappedYes') : t('tasks.codeAssessment.mappedNo')}
          </p>
          <Button type="button" variant="outline" className="btn--sm" onClick={verify}>
            {t('tasks.codeAssessment.recheck')}
          </Button>
          <Button type="button" variant="outline" className="btn--sm" onClick={requestExecution}>
            {t('tasks.codeAssessment.requestExecution')}
          </Button>
        </div>
      ) : null}
      {message ? <p role="status">{message}</p> : null}
      {error ? <p className="form-field__error" role="alert">{error}</p> : null}
    </section>
  );
}
