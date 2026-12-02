import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocale } from '../../features/locale/index.js';
import { getPublishedEvents, getEventById } from '../../features/homepage/events.register.js';
import { EVENTS_PATH } from '../../constants/publicRoutes.js';
import { PublicMarketingShell } from '../../components/landing/PublicMarketingShell.jsx';
import { formatPressDate } from '../../components/landing/v2/formatPressDate.js';

export function EventsArchivePage() {
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const items = getPublishedEvents();

  return (
    <PublicMarketingShell title={t('events.title')}>
      <h1 className="text-3xl font-extrabold text-bat-primary sm:text-4xl">{t('events.title')}</h1>
      <p className="mt-2 max-w-3xl text-bat-muted">{t('events.subtitle')}</p>
      <ul className="mt-8 m-0 grid list-none gap-4 p-0 md:grid-cols-2">
        {items.map((event) => (
          <li key={event.id}>
            <Link
              to={`${EVENTS_PATH}/${event.id}`}
              className="block h-full rounded-2xl border border-bat-border/80 bg-white p-5 hover:border-bat-accent/50"
            >
              <p className="text-xs font-bold text-bat-accent-hover">
                {t(`events.categories.${event.category}`)}
              </p>
              <h2 className="mt-1 text-lg font-extrabold text-bat-ink">
                {isArabic ? event.titleAr : event.titleEn}
              </h2>
              <p className="mt-2 text-sm text-bat-muted">
                {isArabic ? event.summaryAr : event.summaryEn}
              </p>
            </Link>
          </li>
        ))}
      </ul>
    </PublicMarketingShell>
  );
}

export function EventDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const event = getEventById(id);

  if (!event) {
    return (
      <PublicMarketingShell title={t('events.title')}>
        <p>{t('events.notFound')}</p>
        <Link to={EVENTS_PATH} className="mt-4 inline-block text-bat-primary hover:underline">
          {t('events.viewAll')}
        </Link>
      </PublicMarketingShell>
    );
  }

  return (
    <PublicMarketingShell title={isArabic ? event.titleAr : event.titleEn}>
      <p className="text-xs font-bold text-bat-accent-hover">{t(`events.categories.${event.category}`)}</p>
      <h1 className="mt-2 text-3xl font-extrabold text-bat-primary sm:text-4xl">
        {isArabic ? event.titleAr : event.titleEn}
      </h1>
      {event.date ? (
        <p className="mt-2 text-sm text-bat-muted">{formatPressDate(event.date, isArabic)}</p>
      ) : null}
      <p className="mt-6 max-w-3xl text-base leading-relaxed text-bat-text">
        {isArabic ? event.summaryAr : event.summaryEn}
      </p>
      {(event.institutionAr || event.institutionEn) && (
        <p className="mt-4 text-sm font-semibold text-bat-ink">
          {isArabic ? event.institutionAr : event.institutionEn}
        </p>
      )}
      <Link to={EVENTS_PATH} className="mt-8 inline-block font-semibold text-bat-primary hover:underline">
        {t('events.viewAll')}
      </Link>
    </PublicMarketingShell>
  );
}
