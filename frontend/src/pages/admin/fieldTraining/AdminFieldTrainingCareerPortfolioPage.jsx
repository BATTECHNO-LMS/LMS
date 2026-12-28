import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Button } from '../../../components/common/Button.jsx';
import { FormInput } from '../../../components/forms/FormInput.jsx';
import { apiClient } from '../../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../../services/apiHelpers.js';
import { I18nNamespaceGate } from '../../../i18n/index.js';
import '../../../features/fieldTraining/styles/ensureFieldTrainingStyles.js';

function homePath(apiScope) {
  if (apiScope === 'instructor') return '/instructor/field-training';
  if (apiScope === 'academic') return '/academic/field-training/reports';
  return '/admin/field-training/task-analytics';
}

function AdminCareerPortfolioBody({ apiScope = 'admin' }) {
  const { t, i18n } = useTranslation('fieldTraining');
  const ar = i18n.language === 'ar';
  const base =
    apiScope === 'instructor'
      ? '/api/v1/instructor/field-training'
      : apiScope === 'academic'
        ? '/api/v1/academic/field-training'
        : '/api/v1/admin/field-training';
  const readOnly = apiScope === 'academic';
  const [students, setStudents] = useState([]);
  const [rules, setRules] = useState([]);
  const [selected, setSelected] = useState(null);
  const [ruleForm, setRuleForm] = useState({
    activity_code: 'CV_DEVELOPMENT',
    name_en: '',
    name_ar: '',
    mapped_task_ids: '',
  });
  const [error, setError] = useState('');

  async function load() {
    setError('');
    try {
      const [listRes, rulesRes] = await Promise.all([
        apiClient.get(`${base}/career-portfolio`),
        apiClient.get(`${base}/career-portfolio/rules`),
      ]);
      setStudents(unwrapApiData(listRes).students || []);
      setRules(unwrapApiData(rulesRes).rules || []);
    } catch (err) {
      setStudents([]);
      setRules([]);
      setError(getApiErrorMessage(err));
    }
  }

  useEffect(() => {
    load();
  }, [apiScope]);

  return (
    <div className="ft-career-portfolio">
      <header>
        <Link to={homePath(apiScope)}>{t('careerPortfolio.back')}</Link>
        <h1>{t('careerPortfolio.pageTitle')}</h1>
        <p>{t('careerPortfolio.pageHelp')}</p>
        <p>{t('careerPortfolio.noScore')}</p>
      </header>
      {error ? <p role="alert">{error}</p> : null}
      <section className="ft-career-portfolio__card">
        <h2>{t('careerPortfolio.studentsTitle')}</h2>
        <ul className="ft-career-portfolio__list">
          {students.map((row) => (
            <li key={row.student_id}>
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={async () => {
                  const res = await apiClient.get(`${base}/career-portfolio/students/${row.student_id}`);
                  setSelected(unwrapApiData(res));
                }}
              >
                {row.name}
              </button>
              {' · '}
              {row.share_enabled ? t('careerPortfolio.shareOn') : t('careerPortfolio.shareOff')}
            </li>
          ))}
        </ul>
      </section>
      {selected ? (
        <section className="ft-career-portfolio__card">
          <h2>{selected.student?.name}</h2>
          <p className="ft-career-portfolio__claim">{t('careerPortfolio.claimNotice')}</p>
          <p>{selected.claims?.professional_introduction}</p>
          <p className="ft-career-portfolio__verified">{t('careerPortfolio.verifiedNotice')}</p>
          <ul className="ft-career-portfolio__list">
            {(selected.verified?.passed_assignments || []).map((item) => (
              <li key={item.id}>{item.title}</li>
            ))}
          </ul>
          <ul className="ft-career-portfolio__list">
            {(selected.readiness || []).map((item) => (
              <li key={item.activity_code}>
                {(ar ? item.name_ar : item.name_en) || item.name_en} ·{' '}
                {item.complete ? t('careerPortfolio.completeEvidence') : t('careerPortfolio.incomplete')}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      <section className="ft-career-portfolio__card">
        <h2>{t('careerPortfolio.rulesTitle')}</h2>
        <ul className="ft-career-portfolio__list">
          {rules.map((rule) => (
            <li key={rule.id}>
              {rule.activity_code} · {(ar ? rule.name_ar : rule.name_en) || rule.name_en}
            </li>
          ))}
        </ul>
        {!readOnly ? (
          <form
            className="ft-career-portfolio__form"
            onSubmit={async (event) => {
              event.preventDefault();
              await apiClient.put(`${base}/career-portfolio/rules`, {
                ...ruleForm,
                mapped_task_ids: ruleForm.mapped_task_ids
                  .split(',')
                  .map((item) => item.trim())
                  .filter(Boolean),
              });
              await load();
            }}
          >
            <FormInput
              label={t('careerPortfolio.activityCode')}
              value={ruleForm.activity_code}
              onChange={(e) => setRuleForm({ ...ruleForm, activity_code: e.target.value })}
            />
            <FormInput
              label={t('careerPortfolio.nameEn')}
              value={ruleForm.name_en}
              onChange={(e) => setRuleForm({ ...ruleForm, name_en: e.target.value })}
            />
            <FormInput
              label={t('careerPortfolio.nameAr')}
              value={ruleForm.name_ar}
              onChange={(e) => setRuleForm({ ...ruleForm, name_ar: e.target.value })}
            />
            <FormInput
              label={t('careerPortfolio.mappedTasks')}
              value={ruleForm.mapped_task_ids}
              onChange={(e) => setRuleForm({ ...ruleForm, mapped_task_ids: e.target.value })}
            />
            <Button type="submit">{t('careerPortfolio.saveRule')}</Button>
          </form>
        ) : null}
      </section>
    </div>
  );
}

export function AdminFieldTrainingCareerPortfolioPage(props) {
  return (
    <I18nNamespaceGate ns={['fieldTraining']}>
      <AdminCareerPortfolioBody {...props} />
    </I18nNamespaceGate>
  );
}
