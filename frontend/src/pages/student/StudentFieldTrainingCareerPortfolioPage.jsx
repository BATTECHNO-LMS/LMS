import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../components/common/Button.jsx';
import { FormInput } from '../../components/forms/FormInput.jsx';
import { FormTextarea } from '../../components/forms/FormTextarea.jsx';
import { apiClient } from '../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../services/apiHelpers.js';
import { I18nNamespaceGate } from '../../i18n/index.js';
import '../../features/fieldTraining/styles/ensureFieldTrainingStyles.js';

const EMPTY_PROJECT = {
  name: '',
  description: '',
  technologies: '',
  individual_contribution: '',
  screenshot_names: '',
  demonstration_url: '',
  repository_url: '',
  team_project_id: '',
  verified_evidence_json: [],
};

const SHARE_SECTIONS = ['name', 'introduction', 'academic', 'interests', 'links', 'verified', 'projects', 'readiness'];

function StudentCareerPortfolioBody() {
  const { t, i18n } = useTranslation('fieldTraining');
  const ar = i18n.language === 'ar';
  const [portfolio, setPortfolio] = useState(null);
  const [claims, setClaims] = useState({});
  const [project, setProject] = useState(EMPTY_PROJECT);
  const [shareSections, setShareSections] = useState(['name', 'verified', 'projects']);
  const [preview, setPreview] = useState(null);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  async function load() {
    setError('');
    try {
      const res = await apiClient.get('/api/v1/student/field-training/career-portfolio');
      const data = unwrapApiData(res);
      setPortfolio(data);
      setClaims({
        professional_introduction: data.claims?.professional_introduction || '',
        academic_background: data.claims?.academic_background || '',
        career_interests: data.claims?.career_interests || '',
        github_url: data.claims?.github_url || '',
        portfolio_url: data.claims?.portfolio_url || '',
        cv_url: data.claims?.cv_url || '',
        linkedin_url: data.claims?.linkedin_url || '',
        selected_achievement_ids: data.selected_achievement_ids || [],
      });
      setShareSections(data.share_sections_json?.length ? data.share_sections_json : ['name', 'verified', 'projects']);
    } catch (err) {
      setPortfolio(null);
      setError(getApiErrorMessage(err));
    }
  }

  useEffect(() => {
    load();
  }, []);

  async function saveClaims() {
    setError('');
    try {
      const res = await apiClient.put('/api/v1/student/field-training/career-portfolio', claims);
      setPortfolio(unwrapApiData(res));
      setNotice(t('careerPortfolio.saved'));
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function saveProject() {
    setError('');
    try {
      const res = await apiClient.post('/api/v1/student/field-training/career-portfolio/projects', {
        ...project,
        verified_evidence_json: project.verified_evidence_json,
      });
      setPortfolio(unwrapApiData(res));
      setProject(EMPTY_PROJECT);
    } catch (err) {
      setError(getApiErrorMessage(err));
    }
  }

  async function downloadPdf(locale) {
    const res = await apiClient.get('/api/v1/student/field-training/career-portfolio/pdf', {
      params: { locale, sections: 'introduction,verified,projects,readiness,links' },
      responseType: 'blob',
      timeout: 120000,
    });
    const url = URL.createObjectURL(res.data);
    const a = document.createElement('a');
    a.href = url;
    a.download = locale === 'ar' ? 'ملف-مهني.pdf' : 'career-portfolio.pdf';
    a.click();
    URL.revokeObjectURL(url);
  }

  if (!portfolio && !error) return <p>{t('careerPortfolio.loading')}</p>;

  const achievements = portfolio?.available_achievements || {};
  const selected = new Set(claims.selected_achievement_ids || []);

  function toggleAchievement(id) {
    const next = new Set(selected);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    setClaims({ ...claims, selected_achievement_ids: [...next] });
  }

  return (
    <div className="ft-career-portfolio">
      <header>
        <Link to="/student/field-training">{t('careerPortfolio.back')}</Link>
        <h1>{t('careerPortfolio.studentTitle')}</h1>
        <p>{t('careerPortfolio.studentHelp')}</p>
        <p>{t('careerPortfolio.noScore')}</p>
      </header>
      {error ? <p role="alert">{error}</p> : null}
      {notice ? <p role="status">{notice}</p> : null}

      <section className="ft-career-portfolio__card">
        <h2>{t('careerPortfolio.claimsTitle')}</h2>
        <p className="ft-career-portfolio__claim">{t('careerPortfolio.claimNotice')}</p>
        <FormTextarea
          id="career-introduction"
          label={t('careerPortfolio.introduction')}
          value={claims.professional_introduction || ''}
          onChange={(e) => setClaims({ ...claims, professional_introduction: e.target.value })}
        />
        <FormTextarea
          id="career-academic"
          label={t('careerPortfolio.academic')}
          value={claims.academic_background || ''}
          onChange={(e) => setClaims({ ...claims, academic_background: e.target.value })}
        />
        <FormTextarea
          id="career-interests"
          label={t('careerPortfolio.interests')}
          value={claims.career_interests || ''}
          onChange={(e) => setClaims({ ...claims, career_interests: e.target.value })}
        />
        {['github_url', 'portfolio_url', 'cv_url', 'linkedin_url'].map((field) => (
          <FormInput
            key={field}
            label={t(`careerPortfolio.${field}`)}
            value={claims[field] || ''}
            onChange={(e) => setClaims({ ...claims, [field]: e.target.value })}
          />
        ))}
        <Button type="button" onClick={saveClaims}>
          {t('careerPortfolio.saveClaims')}
        </Button>
      </section>

      <section className="ft-career-portfolio__card">
        <h2>{t('careerPortfolio.verifiedTitle')}</h2>
        <p className="ft-career-portfolio__verified">{t('careerPortfolio.verifiedNotice')}</p>
        {[
          ['training_programs', 'title'],
          ['passed_assignments', 'title'],
          ['verified_projects', 'title'],
          ['certificates', 'certificate_no'],
          ['completion_letters', 'letter_no'],
        ].map(([key, label]) => (
          <ul key={key} className="ft-career-portfolio__list">
            {(achievements[key] || []).map((item) => (
              <li key={item.id}>
                <label>
                  <input type="checkbox" checked={selected.has(item.id)} onChange={() => toggleAchievement(item.id)} />
                  {item[label]} · {t('careerPortfolio.platformVerified')}
                </label>
              </li>
            ))}
          </ul>
        ))}
        <ul className="ft-career-portfolio__list">
          {(achievements.competencies || []).map((item) => (
            <li key={item.skill_id}>
              {(ar ? item.name_ar : item.name_en) || item.name_en} · {item.level} · {t('careerPortfolio.platformVerified')}
            </li>
          ))}
        </ul>
      </section>

      <section className="ft-career-portfolio__card">
        <h2>{t('careerPortfolio.projectsTitle')}</h2>
        <FormInput label={t('careerPortfolio.projectName')} value={project.name} onChange={(e) => setProject({ ...project, name: e.target.value })} />
        <FormTextarea
          id="career-project-description"
          label={t('careerPortfolio.projectDescription')}
          value={project.description}
          onChange={(e) => setProject({ ...project, description: e.target.value })}
        />
        <FormInput label={t('careerPortfolio.technologies')} value={project.technologies} onChange={(e) => setProject({ ...project, technologies: e.target.value })} />
        <FormTextarea
          id="career-project-contribution"
          label={t('careerPortfolio.contribution')}
          value={project.individual_contribution}
          onChange={(e) => setProject({ ...project, individual_contribution: e.target.value })}
        />
        <FormInput label={t('careerPortfolio.screenshots')} value={project.screenshot_names} onChange={(e) => setProject({ ...project, screenshot_names: e.target.value })} />
        <FormInput label={t('careerPortfolio.demoUrl')} value={project.demonstration_url} onChange={(e) => setProject({ ...project, demonstration_url: e.target.value })} />
        <FormInput label={t('careerPortfolio.repoUrl')} value={project.repository_url} onChange={(e) => setProject({ ...project, repository_url: e.target.value })} />
        {(achievements.verified_projects || []).length ? (
          <label className="form-field">
            <span className="form-field__label">{t('careerPortfolio.relatedTeamProject')}</span>
            <select
              className="form-field__control"
              value={project.team_project_id}
              onChange={(e) => setProject({ ...project, team_project_id: e.target.value })}
            >
              <option value="">{t('careerPortfolio.noRelatedTeamProject')}</option>
              {(achievements.verified_projects || []).map((item) => (
                <option key={item.team_project_id || item.id} value={item.team_project_id || ''}>
                  {item.title}
                </option>
              ))}
            </select>
          </label>
        ) : null}
        <p>{t('careerPortfolio.teamPrivacy')}</p>
        <Button type="button" onClick={saveProject}>
          {t('careerPortfolio.saveProject')}
        </Button>
        <ul className="ft-career-portfolio__list">
          {(portfolio?.projects || []).map((item) => (
            <li key={item.id}>
              <strong>{item.name}</strong> · {t('careerPortfolio.studentClaim')}
              <p>{item.individual_contribution}</p>
            </li>
          ))}
        </ul>
      </section>

      <section className="ft-career-portfolio__card">
        <h2>{t('careerPortfolio.readinessTitle')}</h2>
        <p>
          {t('careerPortfolio.readinessProgress', {
            complete: portfolio?.readiness_complete_count || 0,
            total: portfolio?.readiness_total_count || 0,
          })}
        </p>
        <ul className="ft-career-portfolio__list">
          {(portfolio?.readiness || []).map((item) => (
            <li key={item.activity_code}>
              {(ar ? item.name_ar : item.name_en) || item.name_en} ·{' '}
              {item.complete ? t('careerPortfolio.completeEvidence') : t('careerPortfolio.incomplete')}
              {item.evidence?.length ? ` · ${item.evidence.map((row) => row.title).join(', ')}` : ''}
            </li>
          ))}
        </ul>
      </section>

      <section className="ft-career-portfolio__card">
        <h2>{t('careerPortfolio.exportTitle')}</h2>
        <Button type="button" variant="outline" onClick={() => downloadPdf('en')}>
          {t('careerPortfolio.exportEn')}
        </Button>
        <Button type="button" variant="outline" onClick={() => downloadPdf('ar')}>
          {t('careerPortfolio.exportAr')}
        </Button>
      </section>

      <section className="ft-career-portfolio__card">
        <h2>{t('careerPortfolio.shareTitle')}</h2>
        <p>{portfolio?.share_enabled ? t('careerPortfolio.shareOn') : t('careerPortfolio.shareOff')}</p>
        {SHARE_SECTIONS.map((section) => (
          <label key={section}>
            <input
              type="checkbox"
              checked={shareSections.includes(section)}
              onChange={() =>
                setShareSections((current) =>
                  current.includes(section) ? current.filter((item) => item !== section) : [...current, section]
                )
              }
            />
            {t(`careerPortfolio.sections.${section}`)}
          </label>
        ))}
        <div className="ft-career-portfolio__actions">
          <Button
            type="button"
            onClick={async () => {
              const res = await apiClient.put('/api/v1/student/field-training/career-portfolio/share', {
                share_enabled: true,
                share_sections_json: shareSections,
                allow_indexing: false,
              });
              setPortfolio(unwrapApiData(res));
            }}
          >
            {t('careerPortfolio.enableShare')}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              const res = await apiClient.get('/api/v1/student/field-training/career-portfolio/share/preview');
              setPreview(unwrapApiData(res));
            }}
          >
            {t('careerPortfolio.previewShare')}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={async () => {
              const res = await apiClient.post('/api/v1/student/field-training/career-portfolio/share/revoke');
              setPortfolio(unwrapApiData(res));
              setPreview(null);
            }}
          >
            {t('careerPortfolio.revokeShare')}
          </Button>
        </div>
        {portfolio?.share_enabled && portfolio?.share_token ? (
          <p>
            {t('careerPortfolio.shareLink')}: /portfolio/share/{portfolio.share_token}
          </p>
        ) : null}
        {preview ? (
          <article className="ft-career-portfolio__preview" aria-live="polite">
            <h3>{t('careerPortfolio.previewShare')}</h3>
            {preview.display_name ? <p>{preview.display_name}</p> : null}
            {preview.professional_introduction ? <p>{preview.professional_introduction}</p> : null}
            {preview.academic_background ? <p>{preview.academic_background}</p> : null}
            {preview.career_interests ? <p>{preview.career_interests}</p> : null}
            {preview.links ? (
              <ul className="ft-career-portfolio__list">
                {Object.entries(preview.links)
                  .filter(([, value]) => value)
                  .map(([key, value]) => (
                    <li key={key}>{value}</li>
                  ))}
              </ul>
            ) : null}
            {preview.verified ? (
              <ul className="ft-career-portfolio__list">
                {(preview.verified.passed_assignments || []).map((item) => (
                  <li key={item.id}>
                    {item.title} · {t('careerPortfolio.platformVerified')}
                  </li>
                ))}
              </ul>
            ) : null}
            {preview.projects ? (
              <ul className="ft-career-portfolio__list">
                {preview.projects.map((item) => (
                  <li key={item.id}>
                    {item.name} · {t('careerPortfolio.studentClaim')}
                  </li>
                ))}
              </ul>
            ) : null}
            <p>{t('careerPortfolio.claimNotice')}</p>
            <p>{t('careerPortfolio.noScore')}</p>
          </article>
        ) : null}
      </section>
    </div>
  );
}

export function StudentFieldTrainingCareerPortfolioPage() {
  return (
    <I18nNamespaceGate ns={['fieldTraining']}>
      <StudentCareerPortfolioBody />
    </I18nNamespaceGate>
  );
}
