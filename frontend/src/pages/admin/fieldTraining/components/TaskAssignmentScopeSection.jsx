import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../../components/common/Button.jsx';
import { apiClient } from '../../../../services/apiClient.js';
import { unwrapApiData } from '../../../../services/apiHelpers.js';
import { endpoints } from '../../../../services/endpoints.js';

const MODES = ['ALL_SPECIALIZATIONS', 'SELECTED_SPECIALIZATIONS', 'SELECTED_STUDENTS'];
const REQUIREMENTS = ['MANDATORY', 'OPTIONAL', 'NOT_APPLICABLE'];

function emptyAssignment() {
  return {
    assignment_mode: 'ALL_SPECIALIZATIONS',
    is_required: true,
    category: '',
    estimated_hours: '',
    specialization_rules: [],
    student_assignments: [],
    student_overrides: [],
    assignment_change_reason: '',
    confirm_published_assignment_change: false,
  };
}

export function assignmentPayload(state) {
  return {
    assignment_mode: state.assignment_mode,
    is_required: state.assignment_mode === 'ALL_SPECIALIZATIONS' ? state.is_required !== false : undefined,
    category: state.category || null,
    estimated_hours: state.estimated_hours === '' ? null : Number(state.estimated_hours),
    specialization_rules: state.specialization_rules,
    student_assignments: state.student_assignments,
    student_overrides: (state.student_overrides || []).filter((row) => row.student_id && String(row.reason || '').trim()),
    assignment_change_reason: state.assignment_change_reason || null,
    confirm_published_assignment_change: state.confirm_published_assignment_change === true,
  };
}

export function assignmentFromTask(task) {
  if (!task) return emptyAssignment();
  return {
    task_id: task.id || null,
    assignment_mode: task.assignment_mode || 'ALL_SPECIALIZATIONS',
    is_required: task.is_required !== false,
    category: task.category || '',
    estimated_hours: task.estimated_hours ?? '',
    specialization_rules: (task.specialization_rules || []).map((row) => ({
      specialty_id: row.specialty_id || null,
      university_specialty_id: row.university_specialty_id || null,
      group_id: row.group_id || null,
      requirement: row.requirement,
    })),
    student_assignments: (task.student_assignments || [])
      .filter((row) => row.kind !== 'ADMIN_OVERRIDE')
      .map((row) => ({ student_id: row.student_id, requirement: row.requirement })),
    student_overrides: (task.student_assignments || [])
      .filter((row) => row.kind === 'ADMIN_OVERRIDE')
      .map((row) => ({
        student_id: row.student_id,
        requirement: row.requirement,
        reason: row.reason || '',
      })),
    assignment_change_reason: '',
    confirm_published_assignment_change: false,
  };
}

export function TaskAssignmentScopeSection({
  opportunityId,
  apiScope = 'admin',
  value,
  onChange,
  isRequired,
  onRequiredChange,
  requireChangeConfirmation = false,
}) {
  const { t, i18n } = useTranslation('fieldTraining');
  const isAr = i18n.language?.startsWith('ar');
  const [directory, setDirectory] = useState(null);
  const [query, setQuery] = useState('');
  const [preview, setPreview] = useState(null);
  const [previewError, setPreviewError] = useState('');
  const base = apiScope === 'instructor' ? endpoints.instructorFieldTraining : endpoints.adminFieldTraining;

  useEffect(() => {
    let cancelled = false;
    apiClient
      .get(`${base}/${opportunityId}/assignment-directory`)
      .then((res) => {
        if (!cancelled) setDirectory(unwrapApiData(res));
      })
      .catch(() => {
        if (!cancelled) setDirectory({ university_specialties: [], specialties: [], students: [] });
      });
    return () => {
      cancelled = true;
    };
  }, [base, opportunityId]);

  const rows = useMemo(() => {
    const list = directory?.university_specialties?.length
      ? directory.university_specialties
      : directory?.specialties || [];
    const q = query.trim().toLowerCase();
    if (!q) return list;
    return list.filter((row) =>
      [row.name_ar, row.name_en, row.code].filter(Boolean).some((v) => String(v).toLowerCase().includes(q))
    );
  }, [directory, query]);

  function setMode(mode) {
    onChange({ ...value, assignment_mode: mode });
  }

  function requirementFor(row) {
    const key = row.university_id ? 'university_specialty_id' : 'specialty_id';
    const found = (value.specialization_rules || []).find((rule) => String(rule[key]) === String(row.id));
    return found?.requirement || 'NOT_APPLICABLE';
  }

  function setRequirement(row, requirement) {
    const key = row.university_id ? 'university_specialty_id' : 'specialty_id';
    const next = (value.specialization_rules || []).filter((rule) => String(rule[key]) !== String(row.id));
    next.push({
      specialty_id: key === 'specialty_id' ? row.id : row.specialty_id || null,
      university_specialty_id: key === 'university_specialty_id' ? row.id : null,
      group_id: row.mapped_group_id || null,
      requirement,
    });
    onChange({ ...value, specialization_rules: next });
  }

  function bulk(requirement) {
    const next = rows.map((row) => ({
      specialty_id: row.university_id ? row.specialty_id || null : row.id,
      university_specialty_id: row.university_id ? row.id : null,
      group_id: row.mapped_group_id || null,
      requirement,
    }));
    onChange({ ...value, specialization_rules: next });
  }

  function toggleStudent(studentId, requirement) {
    const next = (value.student_assignments || []).filter((row) => row.student_id !== studentId);
    next.push({ student_id: studentId, requirement });
    onChange({ ...value, student_assignments: next });
  }

  function setOverride(studentId, patch) {
    const current = (value.student_overrides || []).find((row) => row.student_id === studentId) || {
      student_id: studentId,
      requirement: 'MANDATORY',
      reason: '',
    };
    const next = (value.student_overrides || []).filter((row) => row.student_id !== studentId);
    next.push({ ...current, ...patch, student_id: studentId });
    onChange({ ...value, student_overrides: next });
  }

  async function runPreview() {
    setPreviewError('');
    try {
      const res = await apiClient.post(`${base}/${opportunityId}/tasks/preview`, {
        ...assignmentPayload(value),
        is_required: isRequired,
        task_id: value.task_id || undefined,
      });
      setPreview(unwrapApiData(res));
    } catch (err) {
      setPreviewError(err?.response?.data?.message || t('tasks.assignment.previewFailed'));
    }
  }

  return (
    <section className="ft-assign" aria-labelledby="ft-assign-title">
      <header className="ft-assign__head">
        <h3 id="ft-assign-title">{t('tasks.assignment.title')}</h3>
        <p>{t('tasks.assignment.subtitle')}</p>
      </header>

      <div className="ft-assign__modes" role="radiogroup" aria-label={t('tasks.assignment.mode')}>
        {MODES.map((mode) => (
          <button
            key={mode}
            type="button"
            role="radio"
            aria-checked={value.assignment_mode === mode}
            className={value.assignment_mode === mode ? 'is-active' : ''}
            onClick={() => setMode(mode)}
          >
            {t(`tasks.assignment.modes.${mode}`)}
          </button>
        ))}
      </div>

      <div className="ft-assign__meta">
        <label>
          {t('tasks.assignment.category')}
          <input
            value={value.category || ''}
            onChange={(e) => onChange({ ...value, category: e.target.value })}
          />
        </label>
        <label>
          {t('tasks.assignment.hours')}
          <input
            type="number"
            min="0"
            value={value.estimated_hours}
            onChange={(e) => onChange({ ...value, estimated_hours: e.target.value })}
          />
        </label>
      </div>

      {value.assignment_mode === 'ALL_SPECIALIZATIONS' ? (
        <label className="form-field form-field--checkbox">
          <input
            type="checkbox"
            checked={isRequired !== false}
            onChange={(e) => {
              onRequiredChange?.(e.target.checked);
              onChange({ ...value, is_required: e.target.checked });
            }}
          />
          <span>{t('tasks.requiredTask')}</span>
        </label>
      ) : null}

      {value.assignment_mode === 'SELECTED_SPECIALIZATIONS' ? (
        <div className="ft-assign__directory">
          <div className="ft-assign__toolbar">
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t('tasks.assignment.search')}
              aria-label={t('tasks.assignment.search')}
            />
            <Button type="button" variant="outline" className="btn--sm" onClick={() => bulk('MANDATORY')}>
              {t('tasks.assignment.allMandatory')}
            </Button>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => bulk('OPTIONAL')}>
              {t('tasks.assignment.allOptional')}
            </Button>
            <Button type="button" variant="outline" className="btn--sm" onClick={() => onChange({ ...value, specialization_rules: [] })}>
              {t('tasks.assignment.clear')}
            </Button>
          </div>
          <div className="ft-assign__table-wrap">
            <table className="ft-assign__table">
              <thead>
                <tr>
                  <th>{t('tasks.assignment.specialization')}</th>
                  <th>{t('tasks.assignment.students')}</th>
                  {REQUIREMENTS.map((req) => (
                    <th key={req}>{t(`tasks.assignment.req.${req}`)}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row.id}>
                    <td>{isAr ? row.name_ar : row.name_en || row.name_ar}</td>
                    <td>{row.student_count ?? '—'}</td>
                    {REQUIREMENTS.map((req) => (
                      <td key={req}>
                        <input
                          type="radio"
                          name={`spec-${row.id}`}
                          checked={requirementFor(row) === req}
                          onChange={() => setRequirement(row, req)}
                          aria-label={`${row.name_ar} ${req}`}
                        />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {directory?.unmapped_students?.length ? (
            <p className="ft-assign__warn">
              {t('tasks.assignment.unmapped', { count: directory.unmapped_students.length })}
            </p>
          ) : null}
        </div>
      ) : null}

      {value.assignment_mode === 'SELECTED_STUDENTS' ? (
        <ul className="ft-assign__students">
          {(directory?.students || []).map((student) => {
            const current =
              (value.student_assignments || []).find((row) => row.student_id === student.id)?.requirement ||
              'NOT_APPLICABLE';
            return (
              <li key={student.id}>
                <span>{student.full_name}</span>
                <select value={current} onChange={(e) => toggleStudent(student.id, e.target.value)}>
                  {REQUIREMENTS.filter((req) => req !== 'NOT_APPLICABLE').map((req) => (
                    <option key={req} value={req}>
                      {t(`tasks.assignment.req.${req}`)}
                    </option>
                  ))}
                  <option value="NOT_APPLICABLE">{t('tasks.assignment.req.NOT_APPLICABLE')}</option>
                </select>
              </li>
            );
          })}
        </ul>
      ) : null}

      <div className="ft-assign__overrides">
        <h4>{t('tasks.assignment.overridesTitle')}</h4>
        <p>{t('tasks.assignment.overridesHelp')}</p>
        <ul className="ft-assign__students">
          {(directory?.students || []).map((student) => {
            const current = (value.student_overrides || []).find((row) => row.student_id === student.id) || {};
            const unresolved = Boolean(student.mapping?.unresolved);
            return (
              <li key={`override-${student.id}`}>
                <span>
                  {student.full_name}
                  {unresolved ? ` · ${t('tasks.assignment.reviewRequired')}` : ''}
                </span>
                <select
                  value={current.requirement || ''}
                  onChange={(e) => setOverride(student.id, { requirement: e.target.value })}
                  aria-label={`${student.full_name} ${t('tasks.assignment.overridesTitle')}`}
                >
                  <option value="">{t('tasks.assignment.noOverride')}</option>
                  {REQUIREMENTS.map((req) => (
                    <option key={req} value={req}>
                      {t(`tasks.assignment.req.${req}`)}
                    </option>
                  ))}
                </select>
                <input
                  value={current.reason || ''}
                  onChange={(e) => setOverride(student.id, { reason: e.target.value })}
                  placeholder={t('tasks.assignment.overrideReason')}
                  aria-label={t('tasks.assignment.overrideReason')}
                />
              </li>
            );
          })}
        </ul>
        {directory?.unmapped_students?.length ? (
          <p className="ft-assign__warn">
            {t('tasks.assignment.reviewState', { count: directory.unmapped_students.length })}
          </p>
        ) : null}
      </div>

      <div className="ft-assign__preview-actions">
        <Button type="button" variant="outline" onClick={runPreview}>
          {t('tasks.assignment.preview')}
        </Button>
      </div>
      {previewError ? <p className="form-field__error">{previewError}</p> : null}
      {preview ? (
        <div className="ft-assign__summary">
          <div><strong>{preview.total_enrolled}</strong><span>{t('tasks.assignment.total')}</span></div>
          <div><strong>{preview.mandatory_count}</strong><span>{t('tasks.assignment.req.MANDATORY')}</span></div>
          <div><strong>{preview.optional_count}</strong><span>{t('tasks.assignment.req.OPTIONAL')}</span></div>
          <div><strong>{preview.not_applicable_count}</strong><span>{t('tasks.assignment.req.NOT_APPLICABLE')}</span></div>
          <div><strong>{preview.unresolved_count}</strong><span>{t('tasks.assignment.unresolved')}</span></div>
          {preview.newly_mandatory_count != null ? (
            <div><strong>{preview.newly_mandatory_count}</strong><span>{t('tasks.assignment.impactNewMandatory')}</span></div>
          ) : null}
          {preview.submitted_affected_count != null ? (
            <div><strong>{preview.submitted_affected_count}</strong><span>{t('tasks.assignment.impactSubmitted')}</span></div>
          ) : null}
          {preview.completed_protected_count != null ? (
            <div><strong>{preview.completed_protected_count}</strong><span>{t('tasks.assignment.impactCompleted')}</span></div>
          ) : null}
        </div>
      ) : null}
      {requireChangeConfirmation ? (
        <div className="ft-assign__confirm">
          <label>
            {t('tasks.assignment.changeReason')}
            <textarea
              value={value.assignment_change_reason || ''}
              onChange={(e) => onChange({ ...value, assignment_change_reason: e.target.value })}
              rows={2}
            />
          </label>
          <label className="form-field form-field--checkbox">
            <input
              type="checkbox"
              checked={value.confirm_published_assignment_change === true}
              onChange={(e) => onChange({ ...value, confirm_published_assignment_change: e.target.checked })}
            />
            <span>{t('tasks.assignment.confirmPublishedChange')}</span>
          </label>
        </div>
      ) : null}
      {preview ? (
        <details className="ft-assign__lists">
          <summary>{t('tasks.assignment.inspectStudents')}</summary>
          {['mandatory', 'optional', 'not_applicable', 'unresolved'].map((key) => (
            <div key={key}>
              <strong>{t(`tasks.assignment.req.${key === 'not_applicable' ? 'NOT_APPLICABLE' : key === 'unresolved' ? 'MANDATORY' : key.toUpperCase()}`) || key}</strong>
              <ul>
                {(preview[key] || []).map((row) => (
                  <li key={`${key}-${row.student_id}`}>{row.full_name || row.email || row.student_id}</li>
                ))}
              </ul>
            </div>
          ))}
        </details>
      ) : null}
    </section>
  );
}

export { emptyAssignment };
