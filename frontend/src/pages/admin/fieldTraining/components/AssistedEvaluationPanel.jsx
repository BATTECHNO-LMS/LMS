import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../../components/common/Button.jsx';
import { apiClient } from '../../../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../../../services/apiHelpers.js';

export function AssistedEvaluationPanel({ submissionId, apiScope = 'admin' }) {
  const { t } = useTranslation('fieldTraining');
  const base = apiScope === 'instructor' ? '/api/v1/instructor/field-training' : '/api/v1/admin/field-training';
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  async function load() {
    const res = await apiClient.get(`${base}/submissions/${submissionId}/assisted-evaluation`);
    setData(unwrapApiData(res));
  }

  useEffect(() => {
    if (!submissionId) return;
    load().catch((err) => setError(getApiErrorMessage(err)));
  }, [submissionId]);

  if (!submissionId) return null;
  const job = data?.jobs?.[0];
  const proposal = data?.proposals?.[0];
  const unavailable = data?.availability?.available === false;

  async function run(path, body) {
    setError('');
    try {
      await apiClient.post(`${base}${path}`, body || {});
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  return (
    <section className="ft-eval" aria-labelledby="assisted-eval-title">
      <h3 id="assisted-eval-title">{t('tasks.evaluation.assistedTitle')}</h3>
      <p>{t('tasks.evaluation.assistedHelp')}</p>
      {error ? <p className="ft-student-task-list__error" role="alert">{error}</p> : null}
      {unavailable ? (
        <p className="form-field__hint" role="status">{t(`tasks.gradingAvailability.${data.availability.reason}`)}</p>
      ) : null}
      <p>{t('tasks.evaluation.jobStatus')}: {job?.status ? t(`tasks.gradingAvailability.status.${job.status}`, job.status) : '—'}</p>
      {proposal?.proposed_score != null ? (
        <p>{t('tasks.evaluation.proposedScore')}: {proposal.proposed_score}</p>
      ) : null}
      {job?.usage_json?.simulated ? <p>{t('tasks.evaluation.simulatedProvider')}</p> : null}
      <div className="ft-eval__actions">
        <Button type="button" variant="outline" disabled={!data || unavailable} onClick={() => run(`/submissions/${submissionId}/assisted-evaluation`, { process_now: true })}>
          {t('tasks.evaluation.requestAssisted')}
        </Button>
        {job?.status === 'failed' && !unavailable ? (
          <Button type="button" variant="outline" onClick={() => run(`/evaluation-jobs/${job.id}/retry`)}>
            {t('tasks.evaluation.retryJob')}
          </Button>
        ) : null}
        {job && ['pending', 'processing', 'failed'].includes(job.status) ? (
          <Button type="button" variant="outline" onClick={() => run(`/evaluation-jobs/${job.id}/cancel`)}>
            {t('tasks.evaluation.cancelJob')}
          </Button>
        ) : null}
      </div>
    </section>
  );
}
