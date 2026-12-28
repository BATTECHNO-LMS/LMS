import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../../components/common/Button.jsx';
import { FormInput } from '../../../../components/forms/FormInput.jsx';
import { apiClient } from '../../../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../../../services/apiHelpers.js';

export function SkillMappingPanel({ tasks = [], apiScope = 'admin' }) {
  const { t, i18n } = useTranslation('fieldTraining');
  const isAr = i18n.language?.startsWith('ar');
  const base = apiScope === 'instructor' ? '/api/v1/instructor/field-training' : '/api/v1/admin/field-training';
  const [taskId, setTaskId] = useState(tasks[0]?.id || '');
  const [payload, setPayload] = useState(null);
  const [form, setForm] = useState({
    skill_id: '',
    evidence_type: 'TASK_SCORE',
    rubric_criterion_id: '',
    relationship: 'PRIMARY',
    evidence_weight: 1,
    expected_level: 'DEMONSTRATED',
    minimum_result: 60,
    required_independent_assessments: 2,
  });
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  useEffect(() => {
    if (!taskId && tasks[0]?.id) setTaskId(tasks[0].id);
  }, [tasks, taskId]);

  useEffect(() => {
    if (!taskId) return;
    apiClient
      .get(`${base}/tasks/${taskId}/skill-mappings`)
      .then((res) => {
        const data = unwrapApiData(res);
        setPayload(data);
        if (!form.skill_id && data.skills?.[0]?.id) {
          setForm((current) => ({ ...current, skill_id: data.skills[0].id }));
        }
      })
      .catch((err) => setError(getApiErrorMessage(err)));
  }, [base, taskId]);

  async function save(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      await apiClient.put(`${base}/tasks/${taskId}/skill-mappings`, {
        ...form,
        rubric_criterion_id: form.evidence_type === 'RUBRIC_CRITERION' ? form.rubric_criterion_id : null,
      });
      const res = await apiClient.get(`${base}/tasks/${taskId}/skill-mappings`);
      setPayload(unwrapApiData(res));
      setMessage(t('skills.mappingSaved'));
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function revoke(mappingId) {
    setError('');
    try {
      await apiClient.post(`${base}/tasks/${taskId}/skill-mappings/${mappingId}/revoke`);
      const res = await apiClient.get(`${base}/tasks/${taskId}/skill-mappings`);
      setPayload(unwrapApiData(res));
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  if (!tasks.length) return null;

  return (
    <section className="ft-eval" aria-labelledby="ft-skill-mapping-title">
      <h2 id="ft-skill-mapping-title">{t('skills.mappingTitle')}</h2>
      <p>{t('skills.mappingHelp')}</p>
      {error ? <p className="form-error">{error}</p> : null}
      {message ? <p>{message}</p> : null}
      <label>
        {t('skills.task')}
        <select value={taskId} onChange={(e) => setTaskId(e.target.value)}>
          {tasks.map((task) => (
            <option key={task.id} value={task.id}>
              {task.title}
            </option>
          ))}
        </select>
      </label>
      <form className="ft-eval__grid" onSubmit={save}>
        <label>
          {t('skills.skill')}
          <select value={form.skill_id} onChange={(e) => setForm({ ...form, skill_id: e.target.value })} required>
            <option value="">{t('skills.chooseSkill')}</option>
            {(payload?.skills || []).map((skill) => (
              <option key={skill.id} value={skill.id}>
                {isAr ? skill.name_ar : skill.name_en}
              </option>
            ))}
          </select>
        </label>
        <label>
          {t('skills.evidenceType')}
          <select value={form.evidence_type} onChange={(e) => setForm({ ...form, evidence_type: e.target.value })}>
            <option value="TASK_SCORE">{t('skills.taskScore')}</option>
            <option value="RUBRIC_CRITERION">{t('skills.rubricCriterion')}</option>
          </select>
        </label>
        {form.evidence_type === 'RUBRIC_CRITERION' ? (
          <label>
            {t('skills.criterion')}
            <select
              value={form.rubric_criterion_id}
              onChange={(e) => setForm({ ...form, rubric_criterion_id: e.target.value })}
              required
            >
              <option value="">{t('skills.chooseCriterion')}</option>
              {(payload?.criteria || []).map((criterion) => (
                <option key={criterion.id} value={criterion.id}>
                  {criterion.criterion_name}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <label>
          {t('skills.relationship')}
          <select value={form.relationship} onChange={(e) => setForm({ ...form, relationship: e.target.value })}>
            <option value="PRIMARY">PRIMARY</option>
            <option value="SUPPORTING">SUPPORTING</option>
            <option value="PREREQUISITE">PREREQUISITE</option>
          </select>
        </label>
        <FormInput
          label={t('skills.weight')}
          type="number"
          value={form.evidence_weight}
          onChange={(e) => setForm({ ...form, evidence_weight: e.target.value })}
        />
        <FormInput
          label={t('skills.minimum')}
          type="number"
          value={form.minimum_result}
          onChange={(e) => setForm({ ...form, minimum_result: e.target.value })}
        />
        <FormInput
          label={t('skills.independent')}
          type="number"
          value={form.required_independent_assessments}
          onChange={(e) => setForm({ ...form, required_independent_assessments: e.target.value })}
        />
        <label>
          {t('skills.expectedLevel')}
          <select value={form.expected_level} onChange={(e) => setForm({ ...form, expected_level: e.target.value })}>
            <option value="DEVELOPING">{t('skills.levels.DEVELOPING')}</option>
            <option value="DEMONSTRATED">{t('skills.levels.DEMONSTRATED')}</option>
            <option value="PROFICIENT">{t('skills.levels.PROFICIENT')}</option>
            <option value="ADVANCED">{t('skills.levels.ADVANCED')}</option>
          </select>
        </label>
        <Button type="submit" variant="primary">
          {t('skills.saveMapping')}
        </Button>
      </form>
      <ul>
        {(payload?.mappings || []).map((mapping) => (
          <li key={mapping.id}>
            {(isAr ? mapping.skill?.name_ar : mapping.skill?.name_en) || mapping.skill_id} · {mapping.evidence_type} ·{' '}
            {mapping.status} · v{mapping.mapping_version}
            {mapping.status !== 'revoked' ? (
              <Button type="button" variant="outline" onClick={() => revoke(mapping.id)}>
                {t('skills.revokeMapping')}
              </Button>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}
