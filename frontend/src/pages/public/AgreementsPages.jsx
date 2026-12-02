import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocale } from '../../features/locale/index.js';
import {
  getPublishedAgreements,
  getAgreementById,
} from '../../features/homepage/agreements.register.js';
import { AGREEMENTS_PATH } from '../../constants/publicRoutes.js';
import { PublicMarketingShell } from '../../components/landing/PublicMarketingShell.jsx';
import { formatPressDate } from '../../components/landing/v2/formatPressDate.js';

export function AgreementsArchivePage() {
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const items = getPublishedAgreements();

  return (
    <PublicMarketingShell title={t('agreements.title')}>
      <h1 className="text-3xl font-extrabold text-bat-primary sm:text-4xl">{t('agreements.title')}</h1>
      <p className="mt-2 max-w-3xl text-bat-muted">{t('agreements.subtitle')}</p>
      <ul className="mt-8 m-0 grid list-none gap-4 p-0 md:grid-cols-2">
        {items.map((item) => (
          <li key={item.id}>
            <Link
              to={`${AGREEMENTS_PATH}/${item.id}`}
              className="flex h-full gap-4 rounded-2xl border border-bat-border/80 bg-white p-4 hover:border-bat-accent/50"
            >
              {(item.coverImport || item.logoImport) && (
                <img
                  src={item.coverImport || item.logoImport}
                  alt=""
                  className="h-20 w-20 rounded-xl object-contain bg-bat-surface-light p-2"
                  loading="lazy"
                />
              )}
              <div>
                <h2 className="text-lg font-extrabold text-bat-ink">
                  {isArabic ? item.titleAr : item.titleEn}
                </h2>
                <p className="mt-1 text-sm text-bat-muted">
                  {isArabic ? item.institutionAr : item.institutionEn}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </PublicMarketingShell>
  );
}

export function AgreementDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const item = getAgreementById(id);

  if (!item) {
    return (
      <PublicMarketingShell title={t('agreements.title')}>
        <p>{t('agreements.notFound')}</p>
        <Link to={AGREEMENTS_PATH} className="mt-4 inline-block text-bat-primary hover:underline">
          {t('agreements.viewAll')}
        </Link>
      </PublicMarketingShell>
    );
  }

  return (
    <PublicMarketingShell title={isArabic ? item.titleAr : item.titleEn}>
      <p className="text-xs font-bold text-bat-accent-hover">{t(`agreements.categories.${item.category}`)}</p>
      <h1 className="mt-2 text-3xl font-extrabold text-bat-primary sm:text-4xl">
        {isArabic ? item.titleAr : item.titleEn}
      </h1>
      <p className="mt-2 text-lg font-semibold text-bat-ink">
        {isArabic ? item.institutionAr : item.institutionEn}
      </p>
      {item.agreementDate ? (
        <p className="mt-2 text-sm text-bat-muted">{formatPressDate(item.agreementDate, isArabic)}</p>
      ) : (
        <p className="mt-2 text-sm text-bat-muted">{t('agreements.undated')}</p>
      )}
      {(item.coverImport || item.logoImport) && (
        <img
          src={item.coverImport || item.logoImport}
          alt=""
          className="mt-6 max-h-72 w-full max-w-xl rounded-2xl object-contain bg-white p-4 border border-bat-border/60"
        />
      )}
      <p className="mt-6 max-w-3xl text-base leading-relaxed text-bat-text">
        {isArabic ? item.summaryAr : item.summaryEn}
      </p>
      <ul className="mt-4 flex flex-wrap gap-2">
        {item.cooperationAreas.map((area) => (
          <li
            key={area}
            className="rounded-full border border-bat-accent/40 bg-bat-accent-soft px-3 py-1 text-xs font-bold text-bat-primary"
          >
            {t(`agreements.areas.${area}`, { defaultValue: area })}
          </li>
        ))}
      </ul>
      <p className="mt-8 text-xs text-bat-muted">{t('agreements.confidentialNote')}</p>
      <Link to={AGREEMENTS_PATH} className="mt-6 inline-block font-semibold text-bat-primary hover:underline">
        {t('agreements.viewAll')}
      </Link>
    </PublicMarketingShell>
  );
}
