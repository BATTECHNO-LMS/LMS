import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../../components/common/Button.jsx';
import { apiClient } from '../../../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../../../services/apiHelpers.js';

const KINDS = [
  'MODEL_ANSWER',
  'REFERENCE_DOCUMENT',
  'REFERENCE_CODE',
  'EXPECTED_OUTPUT',
  'TEST_CASE',
  'COMMON_MISTAKES',
  'EXPECTED_BEHAVIOR',
  'AI_INSTRUCTIONS',
];

function emptyCriterion() {
  return {
    criterion_name: '',
    criterion_description: '',
    max_marks: 10,
    weight: 0,
    acceptance_conditions: '',
    required_evidence: '',
    grader_instructions: '',
    is_mandatory: false,
    student_visible: true,
    performance_levels: [
      { label: 'Excellent', min: 8 },
      { label: 'Acceptable', min: 5 },
    ],
  };
}

function levelsToText(levels) {
  return (levels || []).map((level) => `${level.label || ''}:${level.min ?? ''}`).join('; ');
}

function textToLevels(value) {
  return String(value || '')
    .split(';')
    .map((part) => part.trim())
    .filter(Boolean)
    .map((part) => {
      const [label, min] = part.split(':');
      return { label: String(label || '').trim(), min: min === '' || min == null ? null : Number(min) };
    });
}

export function TaskEvaluationPanel({ tasks = [], apiScope = 'admin' }) {
  const { t } = useTranslation('fieldTraining');
  const base = apiScope === 'instructor' ? '/api/v1/instructor/field-training' : '/api/v1/admin/field-training';
  const [taskId, setTaskId] = useState(tasks[0]?.id || '');
  const [rubrics, setRubrics] = useState([]);
  const [title, setTitle] = useState('');
  const [rubricId, setRubricId] = useState('');
  const [criteria, setCriteria] = useState([emptyCriterion(), { ...emptyCriterion(), weight: 0 }]);
  const [criteriaPublished, setCriteriaPublished] = useState(false);
  const [gradeScale, setGradeScale] = useState(100);
  const [evaluation, setEvaluation] = useState(null);
  const [material, setMaterial] = useState({ kind: 'MODEL_ANSWER', title: '', body_text: '' });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!taskId && tasks[0]?.id) setTaskId(tasks[0].id);
  }, [tasks, taskId]);

  async function load() {
    const [rubricRes, evalRes] = await Promise.all([
      apiClient.get(`${base}/rubrics`),
      taskId ? apiClient.get(`${base}/tasks/${taskId}/evaluation`) : Promise.resolve(null),
    ]);
    setRubrics(unwrapApiData(rubricRes)?.rubrics || []);
    if (!evalRes) return;
    const data = unwrapApiData(evalRes);
    setEvaluation(data);
    setCriteriaPublished(Boolean(data?.criteria_published));
    setGradeScale(data?.grade_scale || 100);
    if (data?.rubric?.criteria?.length) {
      setRubricId(data.rubric.rubric_id || data.rubric_id || '');
      setTitle(data.rubric.title || '');
      setCriteria(data.rubric.criteria.map((criterion) => ({
        ...emptyCriterion(),
        ...criterion,
        performance_levels: criterion.performance_levels?.length
          ? criterion.performance_levels
          : emptyCriterion().performance_levels,
      })));
    }
  }

  useEffect(() => {
    load().catch((err) => setError(getApiErrorMessage(err)));
  }, [taskId]);

  async function attachCurrent(nextRubricId, extra = {}) {
    await apiClient.put(`${base}/tasks/${taskId}/evaluation/rubric`, {
      rubric_id: nextRubricId,
      criteria_published: extra.criteria_published ?? criteriaPublished,
      grade_scale: extra.grade_scale ?? gradeScale,
    });
  }

  async function saveRubric() {
    setError('');
    try {
      const res = await apiClient.post(`${base}/rubrics`, {
        id: rubricId || undefined,
        title,
        criteria,
        publish: true,
      });
      const data = unwrapApiData(res);
      setNotice(t('tasks.evaluation.rubricSaved'));
      if (taskId && data?.rubric?.rubric_id) {
        setRubricId(data.rubric.rubric_id);
        await attachCurrent(data.rubric.rubric_id);
      }
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function attach(nextRubricId) {
    setError('');
    try {
      await attachCurrent(nextRubricId);
      setNotice(t('tasks.evaluation.attached'));
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function savePublication() {
    if (!evaluation?.rubric_id) return;
    setError('');
    try {
      await attachCurrent(evaluation.rubric_id);
      setNotice(t('tasks.evaluation.publicationSaved'));
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function saveMaterial() {
    setError('');
    try {
      await apiClient.post(`${base}/tasks/${taskId}/reference-materials`, material);
      setMaterial({ kind: 'MODEL_ANSWER', title: '', body_text: '' });
      setNotice(t('tasks.evaluation.referenceSaved'));
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function deleteMaterial(materialId) {
    setError('');
    try {
      await apiClient.delete(`${base}/tasks/${taskId}/reference-materials/${materialId}`);
      await load();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  return (
    <section className="ft-eval" aria-labelledby="ft-eval-title">
      <h3 id="ft-eval-title">{t('tasks.evaluation.title')}</h3>
      <p>{t('tasks.evaluation.help')}</p>
      {error ? <p className="ft-student-task-list__error" role="alert">{error}</p> : null}
      {notice ? <p className="ft-library__notice" role="status">{notice}</p> : null}
      <label>
        {t('tasks.evaluation.task')}
        <select value={taskId} onChange={(e) => setTaskId(e.target.value)}>
          {tasks.map((task) => (
            <option key={task.id} value={task.id}>{task.title}</option>
          ))}
        </select>
      </label>

      <div className="ft-eval__grid">
        <div>
          <h4>{t('tasks.evaluation.builder')}</h4>
          <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder={t('tasks.evaluation.rubricTitle')} />
          {criteria.map((criterion, index) => (
            <div key={criterion.id || index} className="ft-eval__criterion">
              <input
                value={criterion.criterion_name}
                placeholder={t('tasks.evaluation.criterion')}
                onChange={(e) => setCriteria((rows) => rows.map((row, i) => (i === index ? { ...row, criterion_name: e.target.value } : row)))}
              />
              <input
                value={criterion.criterion_description || ''}
                placeholder={t('tasks.evaluation.description')}
                onChange={(e) => setCriteria((rows) => rows.map((row, i) => (i === index ? { ...row, criterion_description: e.target.value } : row)))}
              />
              <input
                type="number"
                value={criterion.max_marks}
                aria-label={t('tasks.evaluation.maxMarks')}
                onChange={(e) => setCriteria((rows) => rows.map((row, i) => (i === index ? { ...row, max_marks: Number(e.target.value) } : row)))}
              />
              <input
                type="number"
                value={criterion.weight}
                aria-label={t('tasks.evaluation.weight')}
                onChange={(e) => setCriteria((rows) => rows.map((row, i) => (i === index ? { ...row, weight: Number(e.target.value) } : row)))}
              />
              <input
                value={criterion.acceptance_conditions || ''}
                placeholder={t('tasks.evaluation.acceptance')}
                onChange={(e) => setCriteria((rows) => rows.map((row, i) => (i === index ? { ...row, acceptance_conditions: e.target.value } : row)))}
              />
              <input
                value={criterion.required_evidence || ''}
                placeholder={t('tasks.evaluation.requiredEvidence')}
                onChange={(e) => setCriteria((rows) => rows.map((row, i) => (i === index ? { ...row, required_evidence: e.target.value } : row)))}
              />
              <input
                value={levelsToText(criterion.performance_levels)}
                placeholder={t('tasks.evaluation.performanceLevels')}
                onChange={(e) => setCriteria((rows) => rows.map((row, i) => (i === index ? { ...row, performance_levels: textToLevels(e.target.value) } : row)))}
              />
              <input
                value={criterion.grader_instructions || ''}
                placeholder={t('tasks.evaluation.graderInstructions')}
                onChange={(e) => setCriteria((rows) => rows.map((row, i) => (i === index ? { ...row, grader_instructions: e.target.value } : row)))}
              />
              <label>
                <input
                  type="checkbox"
                  checked={Boolean(criterion.student_visible)}
                  onChange={(e) => setCriteria((rows) => rows.map((row, i) => (i === index ? { ...row, student_visible: e.target.checked } : row)))}
                />
                {t('tasks.evaluation.studentVisible')}
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={Boolean(criterion.is_mandatory)}
                  onChange={(e) => setCriteria((rows) => rows.map((row, i) => (i === index ? { ...row, is_mandatory: e.target.checked } : row)))}
                />
                {t('tasks.evaluation.mandatory')}
              </label>
            </div>
          ))}
          <Button type="button" variant="outline" className="btn--sm" onClick={() => setCriteria((rows) => [...rows, emptyCriterion()])}>
            {t('tasks.evaluation.addCriterion')}
          </Button>
          <Button type="button" variant="primary" onClick={saveRubric}>{t('tasks.evaluation.saveRubric')}</Button>
        </div>
        <div>
          <h4>{t('tasks.evaluation.reuse')}</h4>
          {rubrics.map((rubric) => (
            <div key={rubric.id} className="ft-eval__reuse">
              <span>{rubric.title}</span>
              <Button type="button" variant="outline" className="btn--sm" onClick={() => attach(rubric.id)}>
                {t('tasks.evaluation.attach')}
              </Button>
            </div>
          ))}
          {evaluation?.rubric ? (
            <p>{t('tasks.evaluation.attachedVersion')}: {evaluation.rubric.title}</p>
          ) : null}
          <label>
            <input
              type="checkbox"
              checked={criteriaPublished}
              onChange={(e) => setCriteriaPublished(e.target.checked)}
            />
            {t('tasks.evaluation.publishCriteria')}
          </label>
          <label>
            {t('tasks.evaluation.gradeScale')}
            <input
              type="number"
              min="1"
              value={gradeScale}
              onChange={(e) => setGradeScale(Number(e.target.value))}
            />
          </label>
          <Button type="button" variant="outline" onClick={savePublication}>{t('tasks.evaluation.savePublication')}</Button>
        </div>
      </div>

      <div className="ft-eval__private">
        <h4>{t('tasks.evaluation.privateTitle')}</h4>
        <p>{t('tasks.evaluation.privateHelp')}</p>
        <select value={material.kind} onChange={(e) => setMaterial((current) => ({ ...current, kind: e.target.value }))}>
          {KINDS.map((kind) => (
            <option key={kind} value={kind}>{t(`tasks.evaluation.kinds.${kind}`)}</option>
          ))}
        </select>
        <input value={material.title} placeholder={t('tasks.evaluation.referenceTitle')} onChange={(e) => setMaterial((current) => ({ ...current, title: e.target.value }))} />
        <textarea value={material.body_text} placeholder={t('tasks.evaluation.referenceBody')} onChange={(e) => setMaterial((current) => ({ ...current, body_text: e.target.value }))} />
        <Button type="button" variant="outline" onClick={saveMaterial}>{t('tasks.evaluation.saveReference')}</Button>
        <ul>
          {(evaluation?.reference_materials || []).map((row) => (
            <li key={row.id}>
              {row.kind}: {row.title}
              <Button type="button" variant="outline" className="btn--sm" onClick={() => deleteMaterial(row.id)}>
                {t('tasks.evaluation.deleteReference')}
              </Button>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
