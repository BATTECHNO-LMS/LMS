import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../../components/common/Button.jsx';
import { apiClient } from '../../../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../../../services/apiHelpers.js';

const MODES = ['ALL_AVAILABLE', 'SEQUENTIAL', 'PREREQUISITE', 'SCHEDULED', 'INSTRUCTOR_RELEASE'];
const CONDITIONS = ['SUBMISSION', 'PASSING', 'PUBLISHED_EVALUATION', 'MILESTONE_COMPLETION'];
const PRESETS = [
  { code: 'professional', title_en: 'Professional Development', title_ar: 'التطوير المهني' },
  { code: 'frontend', title_en: 'Frontend Development', title_ar: 'تطوير الواجهات' },
  { code: 'backend', title_en: 'Backend Development', title_ar: 'تطوير الأنظمة الخلفية' },
  { code: 'database', title_en: 'Database Engineering', title_ar: 'هندسة قواعد البيانات' },
  { code: 'devops', title_en: 'Software Engineering and DevOps', title_ar: 'هندسة البرمجيات وDevOps' },
  { code: 'specialization', title_en: 'Academic Specialization', title_ar: 'التخصص الأكاديمي' },
  { code: 'final', title_en: 'Integrated Final Project', title_ar: 'المشروع النهائي المتكامل' },
];

function emptyStage(index) {
  return {
    id: crypto.randomUUID(),
    title_ar: '',
    title_en: '',
    description: '',
    estimated_hours: '',
    is_milestone: false,
    milestone_condition: 'PUBLISHED_EVALUATION',
    release_at: '',
    instructor_released: false,
    sort_order: index,
    tasks: [],
  };
}

export function LearningPathBuilder({ opportunityId, apiScope = 'admin', tasks = [] }) {
  const { t, i18n } = useTranslation('fieldTraining');
  const english = String(i18n.language || '').toLowerCase().startsWith('en');
  const base = apiScope === 'instructor' ? '/api/v1/instructor/field-training' : '/api/v1/admin/field-training';
  const [path, setPath] = useState(null);
  const [mode, setMode] = useState('ALL_AVAILABLE');
  const [condition, setCondition] = useState('SUBMISSION');
  const [stages, setStages] = useState([]);
  const [prerequisites, setPrerequisites] = useState([]);
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [report, setReport] = useState(null);
  const [drag, setDrag] = useState(null);
  const [override, setOverride] = useState({ student_id: '', task_id: '', reason: '' });

  async function load() {
    const res = await apiClient.get(`${base}/${opportunityId}/learning-path`);
    const data = unwrapApiData(res);
    setPath(data.path);
    setMode(data.path?.progression_mode || 'ALL_AVAILABLE');
    setCondition(data.path?.sequential_condition || 'SUBMISSION');
    setStages(
      (data.path?.stages || []).map((stage, index) => ({
        ...stage,
        estimated_hours: stage.estimated_hours ?? '',
        release_at: stage.release_at ? String(stage.release_at).slice(0, 16) : '',
        sort_order: stage.sort_order ?? index,
      }))
    );
    setPrerequisites(data.path?.prerequisites || []);
  }

  useEffect(() => {
    if (!opportunityId) return;
    load().catch((err) => setError(getApiErrorMessage(err)));
    loadReport({ silent: true }).catch(() => {});
  }, [opportunityId]);

  const assigned = useMemo(() => new Set(stages.flatMap((stage) => stage.tasks.map((row) => row.task_id))), [stages]);
  const unassigned = tasks.filter((task) => !assigned.has(task.id));

  function moveStage(index, direction) {
    const next = [...stages];
    const target = index + direction;
    if (target < 0 || target >= next.length) return;
    [next[index], next[target]] = [next[target], next[index]];
    setStages(next.map((stage, sort) => ({ ...stage, sort_order: sort })));
  }

  function moveTask(stageIndex, taskIndex, direction) {
    const next = stages.map((stage) => ({ ...stage, tasks: [...stage.tasks] }));
    const list = next[stageIndex].tasks;
    const target = taskIndex + direction;
    if (target < 0 || target >= list.length) return;
    [list[taskIndex], list[target]] = [list[target], list[taskIndex]];
    setStages(next);
  }

  async function save() {
    setError('');
    setNotice('');
    try {
      const res = await apiClient.put(`${base}/${opportunityId}/learning-path`, {
        progression_mode: mode,
        sequential_condition: condition,
        stages: stages.map((stage, index) => ({
          ...stage,
          sort_order: index,
          estimated_hours: stage.estimated_hours === '' ? null : Number(stage.estimated_hours),
          release_at: stage.release_at || null,
        })),
        prerequisites,
        confirm_published_change: path?.status === 'published',
        reason: reason || (path?.status === 'published' ? '' : 'Draft learning path update'),
      });
      const data = unwrapApiData(res);
      setPath(data.path);
      setNotice(t('tasks.learningPath.saved'));
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function publish() {
    setError('');
    try {
      await save();
      const res = await apiClient.post(`${base}/${opportunityId}/learning-path/publish`, { reason });
      const data = unwrapApiData(res);
      setPath(data.path);
      setNotice(t('tasks.learningPath.published'));
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function loadReport({ silent = false } = {}) {
    if (!silent) setError('');
    try {
      const res = await apiClient.get(`${base}/${opportunityId}/learning-path/report`);
      setReport(unwrapApiData(res));
    } catch (err) {
      if (!silent) setError(getApiErrorMessage(err));
    }
  }

  async function applyOverride() {
    setError('');
    try {
      await apiClient.post(`${base}/${opportunityId}/learning-path/overrides`, override);
      setNotice(t('tasks.learningPath.overrideSaved'));
      await loadReport();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  return (
    <section className="ft-path" aria-labelledby="ft-path-title">
      <header className="ft-path__head">
        <h3 id="ft-path-title">{t('tasks.learningPath.title')}</h3>
        <p>{t('tasks.learningPath.help')}</p>
      </header>
      {error ? <p className="ft-student-task-list__error" role="alert">{error}</p> : null}
      {notice ? <p className="ft-library__notice" role="status">{notice}</p> : null}

      <div className="ft-path__toolbar">
        <label>
          {t('tasks.learningPath.mode')}
          <select value={mode} onChange={(e) => setMode(e.target.value)}>
            {MODES.map((item) => (
              <option key={item} value={item}>{t(`tasks.learningPath.modes.${item}`)}</option>
            ))}
          </select>
        </label>
        <label>
          {t('tasks.learningPath.sequentialCondition')}
          <select value={condition} onChange={(e) => setCondition(e.target.value)}>
            {CONDITIONS.filter((item) => item !== 'MILESTONE_COMPLETION').map((item) => (
              <option key={item} value={item}>{t(`tasks.learningPath.conditions.${item}`)}</option>
            ))}
          </select>
        </label>
        <label>
          {t('tasks.learningPath.reason')}
          <input value={reason} onChange={(e) => setReason(e.target.value)} />
        </label>
      </div>

      <div className="ft-path__presets">
        {PRESETS.map((preset) => (
          <Button
            key={preset.code}
            type="button"
            variant="outline"
            className="btn--sm"
            onClick={() =>
              setStages((current) => [
                ...current,
                { ...emptyStage(current.length), code: preset.code, title_ar: preset.title_ar, title_en: preset.title_en },
              ])
            }
          >
            {english ? preset.title_en : preset.title_ar}
          </Button>
        ))}
        <Button type="button" variant="outline" className="btn--sm" onClick={() => setStages((current) => [...current, emptyStage(current.length)])}>
          {t('tasks.learningPath.addStage')}
        </Button>
      </div>

      {stages.map((stage, stageIndex) => (
        <article
          key={stage.id}
          className="ft-path__stage"
          draggable
          onDragStart={() => setDrag({ type: 'stage', stageIndex })}
          onDragOver={(e) => e.preventDefault()}
          onDrop={() => {
            if (drag?.type !== 'stage' || drag.stageIndex === stageIndex) return;
            const next = [...stages];
            const [moved] = next.splice(drag.stageIndex, 1);
            next.splice(stageIndex, 0, moved);
            setStages(next.map((row, sort) => ({ ...row, sort_order: sort })));
            setDrag(null);
          }}
        >
          <div className="ft-path__stage-head">
            <input
              aria-label={t('tasks.learningPath.stageTitleAr')}
              placeholder={t('tasks.learningPath.stageTitleAr')}
              value={stage.title_ar}
              onChange={(e) => setStages((current) => current.map((row, i) => (i === stageIndex ? { ...row, title_ar: e.target.value } : row)))}
            />
            <input
              aria-label={t('tasks.learningPath.stageTitleEn')}
              placeholder={t('tasks.learningPath.stageTitleEn')}
              value={stage.title_en || ''}
              onChange={(e) => setStages((current) => current.map((row, i) => (i === stageIndex ? { ...row, title_en: e.target.value } : row)))}
            />
            <div className="ft-path__order">
              <Button type="button" variant="outline" className="btn--sm" onClick={() => moveStage(stageIndex, -1)}>{t('tasks.learningPath.moveUp')}</Button>
              <Button type="button" variant="outline" className="btn--sm" onClick={() => moveStage(stageIndex, 1)}>{t('tasks.learningPath.moveDown')}</Button>
            </div>
          </div>
          <textarea
            aria-label={t('tasks.learningPath.stageDescription')}
            placeholder={t('tasks.learningPath.stageDescription')}
            value={stage.description || ''}
            onChange={(e) => setStages((current) => current.map((row, i) => (i === stageIndex ? { ...row, description: e.target.value } : row)))}
          />
          <div className="ft-path__toolbar">
            <label>
              {t('tasks.learningPath.workload')}
              <input
                type="number"
                min="0"
                value={stage.estimated_hours}
                onChange={(e) => setStages((current) => current.map((row, i) => (i === stageIndex ? { ...row, estimated_hours: e.target.value } : row)))}
              />
            </label>
            <label className="ft-library__draft">
              <input
                type="checkbox"
                checked={Boolean(stage.is_milestone)}
                onChange={(e) => setStages((current) => current.map((row, i) => (i === stageIndex ? { ...row, is_milestone: e.target.checked } : row)))}
              />
              {t('tasks.learningPath.milestone')}
            </label>
            <label>
              {t('tasks.learningPath.releaseAt')}
              <input
                type="datetime-local"
                value={stage.release_at || ''}
                onChange={(e) => setStages((current) => current.map((row, i) => (i === stageIndex ? { ...row, release_at: e.target.value } : row)))}
              />
            </label>
            <Button
              type="button"
              variant="outline"
              className="btn--sm"
              onClick={async () => {
                setError('');
                try {
                  await apiClient.post(`${base}/${opportunityId}/learning-path/release`, {
                    stage_id: stage.id,
                    reason: reason || 'Instructor release',
                  });
                  setNotice(t('tasks.learningPath.released'));
                  await load();
                } catch (err) {
                  setError(getApiErrorMessage(err));
                }
              }}
            >
              {t('tasks.learningPath.releaseStage')}
            </Button>
          </div>
          <ul className="ft-path__tasks">
            {stage.tasks.map((row, taskIndex) => {
              const task = tasks.find((item) => item.id === row.task_id);
              return (
                <li
                  key={row.task_id}
                  draggable
                  onDragStart={() => setDrag({ type: 'task', stageIndex, taskIndex })}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => {
                    if (drag?.type !== 'task') return;
                    const next = stages.map((item) => ({ ...item, tasks: [...item.tasks] }));
                    const [moved] = next[drag.stageIndex].tasks.splice(drag.taskIndex, 1);
                    next[stageIndex].tasks.splice(taskIndex, 0, moved);
                    setStages(next);
                    setDrag(null);
                  }}
                >
                  <span>{task?.title || row.task_id}</span>
                  <Button type="button" variant="outline" className="btn--sm" onClick={() => moveTask(stageIndex, taskIndex, -1)}>{t('tasks.learningPath.moveUp')}</Button>
                  <Button type="button" variant="outline" className="btn--sm" onClick={() => moveTask(stageIndex, taskIndex, 1)}>{t('tasks.learningPath.moveDown')}</Button>
                  <Button
                    type="button"
                    variant="outline"
                    className="btn--sm"
                    onClick={() =>
                      setStages((current) =>
                        current.map((item, i) => (i === stageIndex ? { ...item, tasks: item.tasks.filter((taskRow) => taskRow.task_id !== row.task_id) } : item))
                      )
                    }
                  >
                    {t('tasks.learningPath.remove')}
                  </Button>
                </li>
              );
            })}
          </ul>
          <label>
            {t('tasks.learningPath.addTask')}
            <select
              value=""
              onChange={(e) => {
                const taskId = e.target.value;
                if (!taskId) return;
                setStages((current) =>
                  current.map((item, i) =>
                    i === stageIndex ? { ...item, tasks: [...item.tasks, { task_id: taskId, sort_order: item.tasks.length }] } : item
                  )
                );
              }}
            >
              <option value="">{t('tasks.learningPath.chooseTask')}</option>
              {unassigned.map((task) => (
                <option key={task.id} value={task.id}>{task.title}</option>
              ))}
            </select>
          </label>
        </article>
      ))}

      <fieldset className="ft-path__prereqs">
        <legend>{t('tasks.learningPath.prerequisites')}</legend>
        {prerequisites.map((rule, index) => (
          <div key={`${rule.task_id}-${index}`} className="ft-path__toolbar">
            <span>{tasks.find((task) => task.id === rule.task_id)?.title || rule.task_id}</span>
            <span>{rule.prerequisite_task_id ? tasks.find((task) => task.id === rule.prerequisite_task_id)?.title : rule.prerequisite_stage_id}</span>
            <span>{t(`tasks.learningPath.conditions.${rule.condition}`)}</span>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => setPrerequisites((current) => current.filter((_, i) => i !== index))}>
              {t('tasks.learningPath.remove')}
            </Button>
          </div>
        ))}
        <PrerequisiteAdder tasks={tasks} stages={stages} onAdd={(rule) => setPrerequisites((current) => [...current, rule])} />
      </fieldset>

      <div className="ft-path__actions">
        <Button type="button" variant="primary" onClick={save}>{t('tasks.learningPath.save')}</Button>
        <Button type="button" variant="outline" onClick={publish}>{t('tasks.learningPath.publish')}</Button>
        <Button type="button" variant="outline" onClick={loadReport}>{t('tasks.learningPath.report')}</Button>
      </div>

      <div className="ft-path__override">
        <h4>{t('tasks.learningPath.override')}</h4>
        <select value={override.student_id} onChange={(e) => setOverride((current) => ({ ...current, student_id: e.target.value }))}>
          <option value="">{t('tasks.learningPath.selectStudent')}</option>
          {(report?.students || report?.journeys || []).map((student) => (
            <option key={student.student_id} value={student.student_id}>
              {student.student_name || student.student_id}
            </option>
          ))}
        </select>
        <select value={override.task_id} onChange={(e) => setOverride((current) => ({ ...current, task_id: e.target.value }))}>
          <option value="">{t('tasks.learningPath.chooseTask')}</option>
          {tasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
        </select>
        <input placeholder={t('tasks.learningPath.reason')} value={override.reason} onChange={(e) => setOverride((current) => ({ ...current, reason: e.target.value }))} />
        <Button type="button" variant="outline" onClick={applyOverride}>{t('tasks.learningPath.applyOverride')}</Button>
      </div>

      {report ? (
        <div className="ft-path__report">
          <h4>{t('tasks.learningPath.report')}</h4>
          <ul>
            {(report.assumptions || []).map((item) => <li key={item}>{item}</li>)}
          </ul>
          {(report.students || []).map((student) => (
            <article key={student.student_id} className="ft-path__report-row">
              <strong>{student.student_name || student.student_id}</strong>
              <span>{t('tasks.learningPath.progress')}: {student.mandatory_progress.completed}/{student.mandatory_progress.total}</span>
              <span>{t('tasks.learningPath.forecast')}: {student.forecast_completion_date}</span>
              <span>{t('tasks.learningPath.blockers')}: {(student.prerequisite_blockers || []).length}</span>
            </article>
          ))}
        </div>
      ) : null}
    </section>
  );
}

function PrerequisiteAdder({ tasks, stages, onAdd }) {
  const { t } = useTranslation('fieldTraining');
  const [taskId, setTaskId] = useState('');
  const [prereqTaskId, setPrereqTaskId] = useState('');
  const [stageId, setStageId] = useState('');
  const [condition, setCondition] = useState('SUBMISSION');
  return (
    <div className="ft-path__toolbar">
      <select value={taskId} onChange={(e) => setTaskId(e.target.value)} aria-label={t('tasks.learningPath.dependentTask')}>
        <option value="">{t('tasks.learningPath.dependentTask')}</option>
        {tasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
      </select>
      <select value={prereqTaskId} onChange={(e) => { setPrereqTaskId(e.target.value); setStageId(''); }} aria-label={t('tasks.learningPath.prerequisiteTask')}>
        <option value="">{t('tasks.learningPath.prerequisiteTask')}</option>
        {tasks.map((task) => <option key={task.id} value={task.id}>{task.title}</option>)}
      </select>
      <select value={stageId} onChange={(e) => { setStageId(e.target.value); setPrereqTaskId(''); }} aria-label={t('tasks.learningPath.prerequisiteStage')}>
        <option value="">{t('tasks.learningPath.prerequisiteStage')}</option>
        {stages.map((stage) => <option key={stage.id} value={stage.id}>{stage.title_en || stage.title_ar}</option>)}
      </select>
      <select value={condition} onChange={(e) => setCondition(e.target.value)}>
        {CONDITIONS.map((item) => <option key={item} value={item}>{t(`tasks.learningPath.conditions.${item}`)}</option>)}
      </select>
      <Button
        type="button"
        variant="outline"
        className="btn--sm"
        onClick={() => {
          if (!taskId || (!prereqTaskId && !stageId)) return;
          onAdd({
            task_id: taskId,
            prerequisite_task_id: prereqTaskId || null,
            prerequisite_stage_id: stageId || null,
            condition,
          });
        }}
      >
        {t('tasks.learningPath.addPrerequisite')}
      </Button>
    </div>
  );
}
