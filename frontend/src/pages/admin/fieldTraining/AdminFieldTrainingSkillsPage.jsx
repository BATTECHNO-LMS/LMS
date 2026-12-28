import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../components/common/Button.jsx';
import { FormInput } from '../../../components/forms/FormInput.jsx';
import { FormTextarea } from '../../../components/forms/FormTextarea.jsx';
import { apiClient } from '../../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../../services/apiHelpers.js';
import { I18nNamespaceGate } from '../../../i18n/index.js';
import { SkillsMatrix } from '../../shared/fieldTraining/SkillsMatrix.jsx';

const EMPTY = {
  code: '',
  name_en: '',
  name_ar: '',
  category: 'frontend',
  description_en: '',
  description_ar: '',
  related_specialization_ids: '',
  related_skill_ids: '',
};

function AdminFieldTrainingSkillsBody({ apiScope = 'admin', canManageCatalog = true }) {
  const { t, i18n } = useTranslation('fieldTraining');
  const isAr = i18n.language?.startsWith('ar');
  const base =
    apiScope === 'instructor'
      ? '/api/v1/instructor/field-training'
      : apiScope === 'academic'
        ? '/api/v1/academic/field-training'
        : '/api/v1/admin/field-training';
  const [skills, setSkills] = useState([]);
  const [form, setForm] = useState(EMPTY);
  const [filters, setFilters] = useState({
    student_id: '',
    university_id: '',
    specialization_id: '',
    opportunity_id: '',
    skill_id: '',
    competency: '',
    cohort_id: '',
  });
  const [report, setReport] = useState(null);
  const [profile, setProfile] = useState(null);
  const [evidence, setEvidence] = useState(null);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  async function reloadSkills() {
    const res = await apiClient.get(`${base}/skills`, { params: { include_archived: canManageCatalog ? 'true' : 'false' } });
    setSkills(unwrapApiData(res).skills || []);
  }

  useEffect(() => {
    reloadSkills().catch((err) => setError(getApiErrorMessage(err)));
  }, [base, canManageCatalog]);

  async function saveSkill(event) {
    event.preventDefault();
    setError('');
    setMessage('');
    try {
      await apiClient.post(`${base}/skills`, {
        ...form,
        related_specialization_ids: form.related_specialization_ids
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean),
        related_skill_ids: form.related_skill_ids
          .split(',')
          .map((value) => value.trim())
          .filter(Boolean),
      });
      setForm(EMPTY);
      setMessage(t('skills.saved'));
      await reloadSkills();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function archiveSkill(skillId) {
    setError('');
    try {
      await apiClient.post(`${base}/skills/${skillId}/archive`);
      await reloadSkills();
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function loadReport(event) {
    event?.preventDefault();
    setError('');
    try {
      const params = Object.fromEntries(Object.entries(filters).filter(([, value]) => value));
      const res = await apiClient.get(`${base}/competencies/report`, { params });
      setReport(unwrapApiData(res));
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function inspect(row) {
    setError('');
    try {
      const res = await apiClient.get(`${base}/competencies/students/${row.student_id || profile?.student_id}`);
      setProfile(unwrapApiData(res));
      const skillId = row.skill?.id || row.skill_id;
      const studentId = row.student_id || profile?.student_id;
      if (skillId && studentId) {
        const evidenceRes = await apiClient.get(`${base}/competencies/students/${studentId}/skills/${skillId}/evidence`);
        setEvidence(unwrapApiData(evidenceRes));
      }
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  return (
    <div className="ft-skills-page">
      <header className="ft-skills-page__head">
        <h1>{t('skills.pageTitle')}</h1>
        <p>{t('skills.pageHelp')}</p>
        <Link to={apiScope === 'instructor' ? '/instructor/field-training/task-analytics' : apiScope === 'academic' ? '/academic/field-training/task-analytics' : '/admin/field-training/task-analytics'}>
          {t('analytics.pageTitle')}
        </Link>
      </header>
      {error ? <p className="form-error">{error}</p> : null}
      {message ? <p>{message}</p> : null}

      {canManageCatalog ? (
        <section className="ft-assign">
          <h2>{t('skills.catalogTitle')}</h2>
          <form className="ft-manage-form" onSubmit={saveSkill}>
            <FormInput label={t('skills.code')} value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
            <FormInput label={t('skills.nameEn')} value={form.name_en} onChange={(e) => setForm({ ...form, name_en: e.target.value })} required />
            <FormInput label={t('skills.nameAr')} value={form.name_ar} onChange={(e) => setForm({ ...form, name_ar: e.target.value })} required />
            <FormInput label={t('skills.category')} value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })} required />
            <FormTextarea label={t('skills.descriptionEn')} value={form.description_en} onChange={(e) => setForm({ ...form, description_en: e.target.value })} />
            <FormTextarea label={t('skills.descriptionAr')} value={form.description_ar} onChange={(e) => setForm({ ...form, description_ar: e.target.value })} />
            <FormInput
              label={t('skills.specializations')}
              value={form.related_specialization_ids}
              onChange={(e) => setForm({ ...form, related_specialization_ids: e.target.value })}
            />
            <FormInput
              label={t('skills.relatedSkills')}
              value={form.related_skill_ids}
              onChange={(e) => setForm({ ...form, related_skill_ids: e.target.value })}
            />
            <Button type="submit" variant="primary">
              {t('skills.create')}
            </Button>
          </form>
        </section>
      ) : null}

      <section className="ft-assign">
        <h2>{t('skills.catalogList')}</h2>
        <ul className="ft-skills-page__list">
          {skills.map((skill) => (
            <li key={skill.id}>
              <strong>{isAr ? skill.name_ar : skill.name_en}</strong> · {skill.category} · {skill.status}
              {canManageCatalog && skill.status === 'active' ? (
                <Button type="button" variant="outline" onClick={() => archiveSkill(skill.id)}>
                  {t('skills.archive')}
                </Button>
              ) : null}
            </li>
          ))}
        </ul>
      </section>

      <section className="ft-assign">
        <h2>{t('skills.reportTitle')}</h2>
        <form className="ft-skills-page__filters" onSubmit={loadReport}>
          <FormInput label={t('skills.filterStudent')} value={filters.student_id} onChange={(e) => setFilters({ ...filters, student_id: e.target.value })} />
          <FormInput label={t('skills.filterUniversity')} value={filters.university_id} onChange={(e) => setFilters({ ...filters, university_id: e.target.value })} />
          <FormInput
            label={t('skills.filterSpecialization')}
            value={filters.specialization_id}
            onChange={(e) => setFilters({ ...filters, specialization_id: e.target.value })}
          />
          <FormInput
            label={t('skills.filterOpportunity')}
            value={filters.opportunity_id}
            onChange={(e) => setFilters({ ...filters, opportunity_id: e.target.value })}
          />
          <FormInput label={t('skills.filterSkill')} value={filters.skill_id} onChange={(e) => setFilters({ ...filters, skill_id: e.target.value })} />
          <FormInput label={t('skills.filterCohort')} value={filters.cohort_id} onChange={(e) => setFilters({ ...filters, cohort_id: e.target.value })} />
          <label>
            {t('skills.filterCompetency')}
            <select value={filters.competency} onChange={(e) => setFilters({ ...filters, competency: e.target.value })}>
              <option value="">{t('skills.anyLevel')}</option>
              {['NOT_ASSESSED', 'DEVELOPING', 'DEMONSTRATED', 'PROFICIENT', 'ADVANCED'].map((level) => (
                <option key={level} value={level}>
                  {t(`skills.levels.${level}`)}
                </option>
              ))}
            </select>
          </label>
          <Button type="submit" variant="primary">
            {t('skills.runReport')}
          </Button>
        </form>
        <p className="ft-skills-matrix__disclaimer">{t('skills.disclaimer')}</p>
        <div className="ft-skills-matrix__table-wrap">
          <table className="ft-skills-matrix__table">
            <thead>
              <tr>
                <th>{t('skills.student')}</th>
                <th>{t('skills.skill')}</th>
                <th>{t('skills.level')}</th>
                <th>{t('skills.percentage')}</th>
                <th>{t('skills.inspect')}</th>
              </tr>
            </thead>
            <tbody>
              {(report?.rows || []).map((row) => (
                <tr key={`${row.student_id}-${row.skill_id}`}>
                  <td>{row.student_name}</td>
                  <td>{isAr ? row.skill_name_ar : row.skill_name_en}</td>
                  <td>{t(`skills.levels.${row.level}`)}</td>
                  <td>{row.percentage == null ? t('skills.noPercentage') : `${row.percentage}%`}</td>
                  <td>
                    <Button type="button" variant="outline" onClick={() => inspect(row)}>
                      {t('skills.inspect')}
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {profile ? (
        <SkillsMatrix
          profile={profile}
          onInspect={(row) =>
            inspect({ student_id: profile.student_id, skill_id: row.skill.id, skill: row.skill })
          }
        />
      ) : null}

      {evidence ? (
        <section className="ft-assign" aria-labelledby="ft-skill-evidence-title">
          <h2 id="ft-skill-evidence-title">{t('skills.evidenceTitle')}</h2>
          <p>
            {t(`skills.levels.${evidence.mandatory?.level || 'NOT_ASSESSED'}`)} ·{' '}
            {evidence.mandatory?.percentage == null ? t('skills.noPercentage') : `${evidence.mandatory.percentage}%`}
          </p>
          <ul>
            {(evidence.mandatory?.evidence || []).map((item) => (
              <li key={`${item.mapping_id}-${item.submission_id}`}>
                {item.task_title || item.task_id} · {item.result_percent}% · {item.submission_id}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}

export function AdminFieldTrainingSkillsPage(props) {
  return (
    <I18nNamespaceGate ns={['fieldTraining']}>
      <AdminFieldTrainingSkillsBody {...props} />
    </I18nNamespaceGate>
  );
}
