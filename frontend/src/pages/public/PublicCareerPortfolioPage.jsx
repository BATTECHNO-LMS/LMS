import { useEffect, useState } from 'react';
import { useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { apiClient } from '../../services/apiClient.js';
import { getApiErrorMessage, unwrapApiData } from '../../services/apiHelpers.js';
import { I18nNamespaceGate } from '../../i18n/index.js';
import '../../features/fieldTraining/styles/ensureFieldTrainingStyles.js';

function PublicCareerPortfolioBody() {
  const { token } = useParams();
  const { t, i18n } = useTranslation('fieldTraining');
  const ar = i18n.language === 'ar';
  const [data, setData] = useState(null);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelled = false;
    async function load() {
      try {
        const res = await apiClient.get(`/api/v1/public/career-portfolios/${token}`);
        if (!cancelled) setData(unwrapApiData(res));
        const robots = unwrapApiData(res)?.allow_indexing ? 'index,follow' : 'noindex,nofollow';
        let tag = document.querySelector('meta[name="robots"]');
        if (!tag) {
          tag = document.createElement('meta');
          tag.setAttribute('name', 'robots');
          document.head.appendChild(tag);
        }
        tag.setAttribute('content', robots);
      } catch (err) {
        if (!cancelled) {
          setData(null);
          setError(getApiErrorMessage(err) || t('careerPortfolio.shareUnavailable'));
        }
      }
    }
    load();
    return () => {
      cancelled = true;
    };
  }, [token, t]);

  return (
    <div className="page page--public ft-career-portfolio" dir={ar ? 'rtl' : 'ltr'}>
      <h1>{t('careerPortfolio.publicTitle')}</h1>
      <p>{t('careerPortfolio.claimNotice')}</p>
      {error ? <p role="alert">{error}</p> : null}
      {data ? (
        <>
          {data.display_name ? <p>{data.display_name}</p> : null}
          {data.professional_introduction ? <p>{data.professional_introduction}</p> : null}
          {data.academic_background ? <p>{data.academic_background}</p> : null}
          {data.career_interests ? <p>{data.career_interests}</p> : null}
          {data.verified ? (
            <ul className="ft-career-portfolio__list">
              {(data.verified.passed_assignments || []).map((item) => (
                <li key={item.id}>{item.title} · {t('careerPortfolio.platformVerified')}</li>
              ))}
            </ul>
          ) : null}
          {data.projects ? (
            <ul className="ft-career-portfolio__list">
              {data.projects.map((item) => (
                <li key={item.id}>{item.name}</li>
              ))}
            </ul>
          ) : null}
          <p>{t('careerPortfolio.noScore')}</p>
        </>
      ) : null}
    </div>
  );
}

export function PublicCareerPortfolioPage() {
  return (
    <I18nNamespaceGate ns={['fieldTraining']}>
      <PublicCareerPortfolioBody />
    </I18nNamespaceGate>
  );
}
