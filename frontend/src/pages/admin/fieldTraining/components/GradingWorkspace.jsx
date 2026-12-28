import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../../components/common/Button.jsx';
import { apiClient } from '../../../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../../../services/apiHelpers.js';

export function GradingWorkspace({ submissionId, apiScope = 'admin', onPublished }) {
  const { t } = useTranslation('fieldTraining');
  const base = apiScope === 'instructor' ? '/api/v1/instructor/field-training' : '/api/v1/admin/field-training';
  const [workspace, setWorkspace] = useState(null);
  const [scores, setScores] = useState({});
  const [feedback, setFeedback] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!submissionId) return;
    apiClient
      .get(`${base}/submissions/${submissionId}/grading-workspace`)
      .then((res) => {
        const data = unwrapApiData(res);
        setWorkspace(data);
        setScores(data?.grade?.scores_json || {});
        setFeedback(data?.submission?.instructor_feedback || '');
      })
      .catch((err) => setError(getApiErrorMessage(err)));
  }, [submissionId, base]);

  const criteria = workspace?.rubric_version?.snapshot?.criteria || [];
  const published = workspace?.grade?.status === 'published';
  const scale = workspace?.calculation?.max_score || 100;
  const total = useMemo(() => {
    return criteria.reduce((sum, criterion) => {
      const score = Number(scores[criterion.id]?.score);
      if (!Number.isFinite(score) || !(criterion.max_marks > 0)) return sum;
      return sum + (score / criterion.max_marks) * criterion.weight;
    }, 0);
  }, [criteria, scores]);
  const normalized = (total / 100) * scale;
  const incomplete = criteria.some((criterion) => {
    const score = scores[criterion.id]?.score;
    return score === '' || score == null;
  });

  if (!workspace) return error ? <p role="alert">{error}</p> : null;
  if (!criteria.length) return <p>{t('tasks.evaluation.noRubric')}</p>;

  async function saveDraft() {
    setError('');
    try {
      const res = await apiClient.put(`${base}/submissions/${submissionId}/grading-draft`, { scores });
      setWorkspace((current) => ({ ...current, ...unwrapApiData(res) }));
      setNotice(t('tasks.evaluation.draftSaved'));
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function publish() {
    setError('');
    if (incomplete) {
      setError(t('tasks.evaluation.incompleteTotal'));
      return;
    }
    try {
      await apiClient.post(`${base}/submissions/${submissionId}/grading-publish`, {
        scores,
        instructor_feedback: feedback,
        review_status: 'graded',
      });
      setNotice(t('tasks.evaluation.published'));
      onPublished?.();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  return (
    <section className="ft-eval ft-eval--grade" aria-labelledby="grading-workspace-title">
      <h3 id="grading-workspace-title">{t('tasks.evaluation.workspace')}</h3>
      <p>
        {t('tasks.evaluation.rubricVersion')}: {workspace.rubric_version?.version_number}
      </p>
      {workspace.submission?.solution_notes ? (
        <p>{workspace.submission.solution_notes}</p>
      ) : null}
      {error ? <p className="ft-student-task-list__error" role="alert">{error}</p> : null}
      {notice ? <p className="ft-library__notice" role="status">{notice}</p> : null}
      {criteria.map((criterion) => (
        <div key={criterion.id} className="ft-eval__criterion">
          <strong>{criterion.criterion_name}</strong>
          <span>{criterion.max_marks} / {criterion.weight}%</span>
          {criterion.required_evidence ? <p>{criterion.required_evidence}</p> : null}
          {(criterion.performance_levels || []).length ? (
            <p>{(criterion.performance_levels || []).map((level) => `${level.label}: ${level.min}`).join(' · ')}</p>
          ) : null}
          {criterion.grader_instructions ? <p>{criterion.grader_instructions}</p> : null}
          <input
            type="number"
            min="0"
            max={criterion.max_marks}
            disabled={published}
            value={scores[criterion.id]?.score ?? ''}
            aria-label={criterion.criterion_name}
            onChange={(e) =>
              setScores((current) => ({
                ...current,
                [criterion.id]: { ...(current[criterion.id] || {}), score: e.target.value },
              }))
            }
          />
          <input
            disabled={published}
            value={scores[criterion.id]?.evidence ?? ''}
            placeholder={t('tasks.evaluation.evidence')}
            onChange={(e) =>
              setScores((current) => ({
                ...current,
                [criterion.id]: { ...(current[criterion.id] || {}), evidence: e.target.value },
              }))
            }
          />
          <input
            disabled={published}
            value={scores[criterion.id]?.feedback ?? ''}
            placeholder={t('tasks.evaluation.evidenceFeedback')}
            onChange={(e) =>
              setScores((current) => ({
                ...current,
                [criterion.id]: { ...(current[criterion.id] || {}), feedback: e.target.value },
              }))
            }
          />
        </div>
      ))}
      <p>
        {t('tasks.evaluation.normalized')}: {normalized.toFixed(2)} / {scale}
      </p>
      {incomplete ? <p role="status">{t('tasks.evaluation.incompleteTotal')}</p> : null}
      <textarea
        disabled={published}
        value={feedback}
        onChange={(e) => setFeedback(e.target.value)}
        placeholder={t('tasks.instructorFeedback')}
      />
      {(workspace.reference_materials || []).length ? (
        <details>
          <summary>{t('tasks.evaluation.privateTitle')}</summary>
          <ul>
            {workspace.reference_materials.map((row) => (
              <li key={row.id}>
                <strong>{row.title}</strong>
                <p>{row.body_text}</p>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
      <div className="ft-eval__actions">
        <Button type="button" variant="outline" onClick={saveDraft} disabled={published}>{t('tasks.evaluation.saveDraft')}</Button>
        <Button type="button" variant="primary" onClick={publish} disabled={published}>{t('tasks.evaluation.publish')}</Button>
      </div>
    </section>
  );
}
