import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../components/common/Button.jsx';
import { FormInput } from '../../../components/forms/FormInput.jsx';
import { FormTextarea } from '../../../components/forms/FormTextarea.jsx';
import { apiClient } from '../../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../../services/apiHelpers.js';
import { endpoints } from '../../../services/endpoints.js';
import {
  TaskTypeAndSubmissionFields,
  emptySubmissionForm,
  submissionFormFromTask,
  submissionPayloadFromForm,
} from './components/TaskTypeAndSubmissionFields.jsx';

const FT = endpoints.adminFieldTraining;

const EMPTY_FORM = {
  title: '',
  description: '',
  category: '',
  tags: '',
  difficulty: 'BEGINNER',
  estimated_hours: '',
  assignment_mode: 'ALL_SPECIALIZATIONS',
  is_required: true,
  grading_mode: 'MANUAL',
  rubric_ref: '',
  model_answer_ref: '',
  instruction_file_path: '',
  instruction_file_name: '',
  submission: emptySubmissionForm(),
};

export function AdminFieldTrainingTaskLibraryPage() {
  const { t, i18n } = useTranslation('fieldTraining');
  const isAr = i18n.language?.startsWith('ar');
  const [templates, setTemplates] = useState([]);
  const [categories, setCategories] = useState([]);
  const [pathways, setPathways] = useState([]);
  const [groups, setGroups] = useState([]);
  const [opportunities, setOpportunities] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, pageSize: 12, total: 0, pageCount: 1 });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [view, setView] = useState('table');
  const [query, setQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState([]);
  const [previewRow, setPreviewRow] = useState(null);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [categoryCode, setCategoryCode] = useState('');
  const [categoryName, setCategoryName] = useState('');
  const [pathwayTitle, setPathwayTitle] = useState('');
  const [pathwayDescription, setPathwayDescription] = useState('');
  const [pathwayFinal, setPathwayFinal] = useState('');
  const [selectedTemplates, setSelectedTemplates] = useState([]);
  const [groupCode, setGroupCode] = useState('');
  const [groupName, setGroupName] = useState('');
  const [opportunityId, setOpportunityId] = useState('');
  const [startDate, setStartDate] = useState('');
  const [asDraft, setAsDraft] = useState(true);
  const [bulkPreview, setBulkPreview] = useState(null);
  const [mapGroupId, setMapGroupId] = useState('');
  const [mapUniversitySpecialtyId, setMapUniversitySpecialtyId] = useState('');

  const categoryLabel = (row) => (isAr ? row.name_ar : row.name_en || row.name_ar);

  async function reload(nextPage = page) {
    const params = new URLSearchParams({ page: String(nextPage), pageSize: '12' });
    if (query) params.set('q', query);
    if (categoryFilter) params.set('category', categoryFilter);
    if (difficultyFilter) params.set('difficulty', difficultyFilter);
    const [tpl, pth, grp, opp, cats] = await Promise.all([
      apiClient.get(`${FT}/task-templates?${params.toString()}`),
      apiClient.get(`${FT}/pathways`),
      apiClient.get(`${FT}/specialization-groups`),
      apiClient.get(`${FT}?page_size=50`),
      apiClient.get(`${FT}/task-library/categories`),
    ]);
    const data = unwrapApiData(tpl) || {};
    setTemplates(data.templates || []);
    setPagination(data.pagination || { page: nextPage, pageSize: 12, total: 0, pageCount: 1 });
    setCategories(unwrapApiData(cats)?.categories || data.categories || []);
    setPathways(unwrapApiData(pth)?.pathways || []);
    setGroups(unwrapApiData(grp)?.groups || []);
    setOpportunities(unwrapApiData(opp)?.opportunities || []);
  }

  useEffect(() => {
    reload(1).catch((err) => setError(getApiErrorMessage(err)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectedSet = useMemo(() => new Set(selected), [selected]);

  function toggleSelected(id) {
    setSelected((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  }

  function fillForm(row) {
    setEditingId(row.id);
    setForm({
      title: row.title || '',
      description: row.description || '',
      category: row.category || '',
      tags: Array.isArray(row.tags) ? row.tags.join(', ') : '',
      difficulty: row.difficulty || 'BEGINNER',
      estimated_hours: row.estimated_hours ?? '',
      assignment_mode: row.assignment_mode || 'ALL_SPECIALIZATIONS',
      is_required: row.is_required !== false,
      grading_mode: row.grading_mode || 'MANUAL',
      rubric_ref: row.rubric_ref || '',
      model_answer_ref: row.model_answer_ref || '',
      instruction_file_path: row.instruction_file_path || '',
      instruction_file_name: row.instruction_file_name || '',
      submission: submissionFormFromTask(row),
    });
  }

  async function saveTemplate(e) {
    e.preventDefault();
    setError('');
    setNotice('');
    const payload = {
      ...form,
      tags: form.tags.split(',').map((item) => item.trim()).filter(Boolean),
      estimated_hours: form.estimated_hours === '' ? null : Number(form.estimated_hours),
      ...submissionPayloadFromForm(form.submission || emptySubmissionForm()),
    };
    delete payload.submission;
    try {
      if (editingId) await apiClient.patch(`${FT}/task-templates/${editingId}`, payload);
      else await apiClient.post(`${FT}/task-templates`, payload);
      setForm(EMPTY_FORM);
      setEditingId(null);
      setNotice(t('tasks.assignment.templateSaved'));
      await reload(page);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function runSearch(e) {
    e.preventDefault();
    setPage(1);
    try {
      await reload(1);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function previewBulk() {
    setError('');
    try {
      const res = await apiClient.post(`${FT}/${opportunityId}/task-templates/bulk-preview`, {
        template_ids: selected,
        start_date: startDate || null,
        as_draft: asDraft,
      });
      setBulkPreview(unwrapApiData(res));
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function applyBulk() {
    setError('');
    try {
      const res = await apiClient.post(`${FT}/${opportunityId}/task-templates/bulk-apply`, {
        template_ids: selected,
        start_date: startDate || null,
        as_draft: asDraft,
        skip_duplicates: true,
      });
      const data = unwrapApiData(res) || {};
      setNotice(t('tasks.assignment.bulkApplied', { created: data.created?.length || 0, skipped: data.skipped?.length || 0 }));
      setBulkPreview(data.preview || bulkPreview);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  return (
    <div className="ft-page ft-library">
      <header className="ft-hero">
        <h1>{t('tasks.assignment.libraryTitle')}</h1>
        <p>{t('tasks.assignment.librarySubtitle')}</p>
        <Link to="/admin/field-training">{t('backToList')}</Link>
        {' · '}
        <Link to="/admin/field-training/skills">{t('skills.pageTitle')}</Link>
      </header>
      {error ? <p className="form-field__error">{error}</p> : null}
      {notice ? <p className="ft-library__notice">{notice}</p> : null}

      <section className="ft-assign">
        <h2>{t('tasks.assignment.templates')}</h2>
        <form className="ft-library__filters" onSubmit={runSearch}>
          <FormInput label={t('tasks.assignment.search')} value={query} onChange={(e) => setQuery(e.target.value)} />
          <label>
            {t('tasks.assignment.category')}
            <select value={categoryFilter} onChange={(e) => setCategoryFilter(e.target.value)}>
              <option value="">{t('tasks.assignment.allCategories')}</option>
              {categories.map((row) => (
                <option key={row.id} value={row.code}>{categoryLabel(row)}</option>
              ))}
            </select>
          </label>
          <label>
            {t('tasks.assignment.difficulty')}
            <select value={difficultyFilter} onChange={(e) => setDifficultyFilter(e.target.value)}>
              <option value="">{t('tasks.assignment.allDifficulties')}</option>
              <option value="BEGINNER">{t('tasks.assignment.difficultyBeginner')}</option>
              <option value="INTERMEDIATE">{t('tasks.assignment.difficultyIntermediate')}</option>
              <option value="ADVANCED">{t('tasks.assignment.difficultyAdvanced')}</option>
            </select>
          </label>
          <div className="ft-library__view-toggle">
            <Button type="button" variant={view === 'table' ? 'primary' : 'outline'} onClick={() => setView('table')}>
              {t('tasks.assignment.tableView')}
            </Button>
            <Button type="button" variant={view === 'cards' ? 'primary' : 'outline'} onClick={() => setView('cards')}>
              {t('tasks.assignment.cardView')}
            </Button>
          </div>
          <Button type="submit" variant="primary">{t('tasks.assignment.searchAction')}</Button>
        </form>

        <form className="ft-manage-form" onSubmit={saveTemplate}>
          <FormInput label={t('tasks.taskTitle')} value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} required />
          <FormTextarea label={t('tasks.description')} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
          <label>
            {t('tasks.assignment.category')}
            <select value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
              <option value="">{t('tasks.assignment.allCategories')}</option>
              {categories.map((row) => (
                <option key={row.id} value={row.code}>{categoryLabel(row)}</option>
              ))}
            </select>
          </label>
          <FormInput label={t('tasks.assignment.tags')} value={form.tags} onChange={(e) => setForm({ ...form, tags: e.target.value })} />
          <label>
            {t('tasks.assignment.difficulty')}
            <select value={form.difficulty} onChange={(e) => setForm({ ...form, difficulty: e.target.value })}>
              <option value="BEGINNER">{t('tasks.assignment.difficultyBeginner')}</option>
              <option value="INTERMEDIATE">{t('tasks.assignment.difficultyIntermediate')}</option>
              <option value="ADVANCED">{t('tasks.assignment.difficultyAdvanced')}</option>
            </select>
          </label>
          <FormInput label={t('tasks.assignment.hours')} value={form.estimated_hours} onChange={(e) => setForm({ ...form, estimated_hours: e.target.value })} />
          <FormInput label={t('tasks.assignment.rubricRef')} value={form.rubric_ref} onChange={(e) => setForm({ ...form, rubric_ref: e.target.value })} />
          <FormInput label={t('tasks.assignment.modelAnswerRef')} value={form.model_answer_ref} onChange={(e) => setForm({ ...form, model_answer_ref: e.target.value })} />
          <FormInput label={t('tasks.assignment.instructionPath')} value={form.instruction_file_path} onChange={(e) => setForm({ ...form, instruction_file_path: e.target.value })} />
          <FormInput label={t('tasks.assignment.instructionName')} value={form.instruction_file_name} onChange={(e) => setForm({ ...form, instruction_file_name: e.target.value })} />
          <TaskTypeAndSubmissionFields
            value={form.submission || emptySubmissionForm()}
            onChange={(submission) => setForm({ ...form, submission })}
          />
          <Button type="submit" variant="primary">
            {editingId ? t('tasks.assignment.updateTemplate') : t('tasks.assignment.saveTemplate')}
          </Button>
        </form>

        {view === 'table' ? (
          <div className="ft-assign__table-wrap">
            <table className="ft-assign__table">
              <thead>
                <tr>
                  <th>{t('tasks.assignment.select')}</th>
                  <th>{t('tasks.assignment.code')}</th>
                  <th>{t('tasks.taskTitle')}</th>
                  <th>{t('tasks.assignment.category')}</th>
                  <th>{t('tasks.assignment.difficulty')}</th>
                  <th>{t('tasks.assignment.hours')}</th>
                  <th>{t('tasks.assignment.version')}</th>
                  <th>{t('tasks.assignment.actions')}</th>
                </tr>
              </thead>
              <tbody>
                {templates.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <input type="checkbox" checked={selectedSet.has(row.id)} onChange={() => toggleSelected(row.id)} />
                    </td>
                    <td>{row.code || '—'}</td>
                    <td>{row.title}</td>
                    <td>{row.category || '—'}</td>
                    <td>{row.difficulty || '—'}</td>
                    <td>{row.estimated_hours ?? '—'}</td>
                    <td>{row.current_version || 1}</td>
                    <td className="ft-library__actions">
                      <Button type="button" variant="outline" className="btn--sm" onClick={() => setPreviewRow(row)}>{t('tasks.assignment.previewTemplate')}</Button>
                      <Button type="button" variant="outline" className="btn--sm" onClick={() => fillForm(row)}>{t('tasks.assignment.editTemplate')}</Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="btn--sm"
                        onClick={async () => {
                          try {
                            await apiClient.post(`${FT}/task-templates/${row.id}/duplicate`, {});
                            await reload(page);
                          } catch (err) {
                            setError(getApiErrorMessage(err));
                          }
                        }}
                      >
                        {t('tasks.assignment.duplicateTemplate')}
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        className="btn--sm"
                        onClick={async () => {
                          try {
                            await apiClient.patch(`${FT}/task-templates/${row.id}`, { archived: true });
                            await reload(page);
                          } catch (err) {
                            setError(getApiErrorMessage(err));
                          }
                        }}
                      >
                        {t('tasks.assignment.archiveTemplate')}
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="ft-library__cards">
            {templates.map((row) => (
              <article key={row.id} className="ft-library__card">
                <label>
                  <input type="checkbox" checked={selectedSet.has(row.id)} onChange={() => toggleSelected(row.id)} />
                  <strong>{row.title}</strong>
                </label>
                <p>{row.description || '—'}</p>
                <span>{row.category || '—'} · {row.difficulty || '—'} · v{row.current_version || 1}</span>
                <div className="ft-library__actions">
                  <Button type="button" variant="outline" className="btn--sm" onClick={() => setPreviewRow(row)}>{t('tasks.assignment.previewTemplate')}</Button>
                  <Button type="button" variant="outline" className="btn--sm" onClick={() => fillForm(row)}>{t('tasks.assignment.editTemplate')}</Button>
                </div>
              </article>
            ))}
          </div>
        )}

        <div className="ft-library__pager">
          <Button type="button" variant="outline" disabled={page <= 1} onClick={async () => { const next = page - 1; setPage(next); await reload(next); }}>
            {t('tasks.assignment.prevPage')}
          </Button>
          <span>{t('tasks.assignment.pageStatus', { page: pagination.page, pageCount: pagination.pageCount, total: pagination.total })}</span>
          <Button type="button" variant="outline" disabled={page >= pagination.pageCount} onClick={async () => { const next = page + 1; setPage(next); await reload(next); }}>
            {t('tasks.assignment.nextPage')}
          </Button>
        </div>
      </section>

      {previewRow ? (
        <section className="ft-assign">
          <h2>{t('tasks.assignment.previewTemplate')}</h2>
          <p><strong>{previewRow.title}</strong> · {previewRow.code}</p>
          <p>{previewRow.description || '—'}</p>
          <p>{t('tasks.assignment.hours')}: {previewRow.estimated_hours ?? '—'}</p>
          <p>{t('tasks.assignment.correctionMethod')}: {previewRow.grading_mode}</p>
          <p>{t('tasks.assignment.instructionName')}: {previewRow.instruction_file_name || previewRow.instruction_file_path || '—'}</p>
          <Button type="button" variant="outline" onClick={() => setPreviewRow(null)}>{t('tasks.assignment.closePreview')}</Button>
        </section>
      ) : null}

      <section className="ft-assign">
        <h2>{t('tasks.assignment.categoriesTitle')}</h2>
        <form
          className="ft-manage-form"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiClient.post(`${FT}/task-library/categories`, { code: categoryCode, name_ar: categoryName, name_en: categoryCode });
              setCategoryCode('');
              setCategoryName('');
              await reload(page);
            } catch (err) {
              setError(getApiErrorMessage(err));
            }
          }}
        >
          <FormInput label={t('tasks.assignment.categoryCode')} value={categoryCode} onChange={(e) => setCategoryCode(e.target.value)} required />
          <FormInput label={t('tasks.assignment.categoryName')} value={categoryName} onChange={(e) => setCategoryName(e.target.value)} required />
          <Button type="submit" variant="primary">{t('tasks.assignment.saveCategory')}</Button>
        </form>
      </section>

      <section className="ft-assign">
        <h2>{t('tasks.assignment.bulkAssign')}</h2>
        <label>
          {t('tasks.assignment.opportunity')}
          <select value={opportunityId} onChange={(e) => setOpportunityId(e.target.value)}>
            <option value="">{t('tasks.assignment.chooseOpportunity')}</option>
            {opportunities.map((row) => (
              <option key={row.id} value={row.id}>{row.title}</option>
            ))}
          </select>
        </label>
        <FormInput label={t('tasks.assignment.startDate')} type="date" value={startDate} onChange={(e) => setStartDate(e.target.value)} />
        <label className="ft-library__draft">
          <input type="checkbox" checked={asDraft} onChange={(e) => setAsDraft(e.target.checked)} />
          {t('tasks.assignment.saveAsDraft')}
        </label>
        <div className="ft-library__actions">
          <Button type="button" variant="outline" disabled={!opportunityId || !selected.length} onClick={previewBulk}>
            {t('tasks.assignment.previewBulk')}
          </Button>
          <Button type="button" variant="primary" disabled={!opportunityId || !selected.length || !bulkPreview} onClick={applyBulk}>
            {t('tasks.assignment.applyBulk')}
          </Button>
          <Button
            type="button"
            variant="outline"
            disabled={!opportunityId}
            onClick={async () => {
              try {
                await apiClient.post(`${FT}/${opportunityId}/tasks/publish-drafts`, {});
                setNotice(t('tasks.assignment.draftsPublished'));
              } catch (err) {
                setError(getApiErrorMessage(err));
              }
            }}
          >
            {t('tasks.assignment.publishDrafts')}
          </Button>
        </div>
        {bulkPreview ? (
          <div className="ft-assign__summary">
            <div><strong>{bulkPreview.total_tasks}</strong>{t('tasks.assignment.totalTasks')}</div>
            <div><strong>{bulkPreview.duplicates}</strong>{t('tasks.assignment.duplicateTasks')}</div>
            <div><strong>{bulkPreview.estimated_student_workload}</strong>{t('tasks.assignment.estimatedWorkload')}</div>
          </div>
        ) : null}
        {bulkPreview?.items?.length ? (
          <ul className="ft-assign__students">
            {bulkPreview.items.map((item) => (
              <li key={item.template_id}>
                <span>{item.title}</span>
                <span>{item.due_date || '—'}</span>
                <span>{item.duplicate_task_id ? t('tasks.assignment.duplicate') : t('tasks.assignment.ready')}</span>
              </li>
            ))}
          </ul>
        ) : null}
      </section>

      <section className="ft-assign">
        <h2>{t('tasks.assignment.pathways')}</h2>
        <form
          className="ft-manage-form"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiClient.post(`${FT}/pathways`, {
                title: pathwayTitle,
                description: pathwayDescription,
                final_project_requirements: pathwayFinal,
                template_ids: selectedTemplates,
                status: 'draft',
              });
              setPathwayTitle('');
              setPathwayDescription('');
              setPathwayFinal('');
              setSelectedTemplates([]);
              await reload(page);
            } catch (err) {
              setError(getApiErrorMessage(err));
            }
          }}
        >
          <FormInput label={t('tasks.assignment.pathwayTitle')} value={pathwayTitle} onChange={(e) => setPathwayTitle(e.target.value)} required />
          <FormTextarea label={t('tasks.description')} value={pathwayDescription} onChange={(e) => setPathwayDescription(e.target.value)} />
          <FormTextarea label={t('tasks.assignment.finalProject')} value={pathwayFinal} onChange={(e) => setPathwayFinal(e.target.value)} />
          <div className="ft-assign__students">
            {templates.map((row) => (
              <label key={row.id}>
                <input
                  type="checkbox"
                  checked={selectedTemplates.includes(row.id)}
                  onChange={(e) =>
                    setSelectedTemplates((prev) =>
                      e.target.checked ? [...prev, row.id] : prev.filter((id) => id !== row.id)
                    )
                  }
                />
                {row.title}
              </label>
            ))}
          </div>
          <Button type="submit" variant="primary">{t('tasks.assignment.savePathway')}</Button>
        </form>
        <ul>
          {pathways.map((row) => (
            <li key={row.id}>
              {row.title} ({row.tasks?.length || 0}) · {row.status || 'draft'}
              <Button
                type="button"
                variant="outline"
                className="btn--sm"
                disabled={!opportunityId}
                onClick={async () => {
                  try {
                    const preview = await apiClient.get(`${FT}/${opportunityId}/pathways/${row.id}/preview`);
                    setBulkPreview(unwrapApiData(preview));
                  } catch (err) {
                    setError(getApiErrorMessage(err));
                  }
                }}
              >
                {t('tasks.assignment.previewBulk')}
              </Button>
              <Button
                type="button"
                variant="outline"
                className="btn--sm"
                disabled={!opportunityId}
                onClick={async () => {
                  try {
                    await apiClient.post(`${FT}/${opportunityId}/pathways/${row.id}/apply`, { as_draft: asDraft, start_date: startDate || null });
                    setNotice(t('tasks.assignment.pathwayApplied'));
                  } catch (err) {
                    setError(getApiErrorMessage(err));
                  }
                }}
              >
                {t('tasks.assignment.applyPathway')}
              </Button>
            </li>
          ))}
        </ul>
      </section>

      <section className="ft-assign">
        <h2>{t('tasks.assignment.groups')}</h2>
        <form
          className="ft-manage-form"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiClient.post(`${FT}/specialization-groups`, { code: groupCode, name_ar: groupName, name_en: groupCode });
              setGroupCode('');
              setGroupName('');
              await reload(page);
            } catch (err) {
              setError(getApiErrorMessage(err));
            }
          }}
        >
          <FormInput label={t('tasks.assignment.groupCode')} value={groupCode} onChange={(e) => setGroupCode(e.target.value)} required />
          <FormInput label={t('tasks.assignment.groupName')} value={groupName} onChange={(e) => setGroupName(e.target.value)} required />
          <Button type="submit" variant="primary">{t('tasks.assignment.saveGroup')}</Button>
        </form>
        <ul>
          {groups.map((row) => (
            <li key={row.id}>{row.name_ar} · {row.code}</li>
          ))}
        </ul>
        <form
          className="ft-manage-form"
          onSubmit={async (e) => {
            e.preventDefault();
            try {
              await apiClient.post(`${FT}/specialization-groups/members`, {
                group_id: mapGroupId,
                university_specialty_id: mapUniversitySpecialtyId,
              });
              setMapUniversitySpecialtyId('');
            } catch (err) {
              setError(getApiErrorMessage(err));
            }
          }}
        >
          <FormInput label={t('tasks.assignment.groupId')} value={mapGroupId} onChange={(e) => setMapGroupId(e.target.value)} />
          <FormInput
            label={t('tasks.assignment.universitySpecialtyId')}
            value={mapUniversitySpecialtyId}
            onChange={(e) => setMapUniversitySpecialtyId(e.target.value)}
          />
          <Button type="submit" variant="primary">{t('tasks.assignment.mapMember')}</Button>
        </form>
      </section>
    </div>
  );
}
