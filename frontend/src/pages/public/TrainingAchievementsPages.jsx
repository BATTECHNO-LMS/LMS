import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocale } from '../../features/locale/index.js';
import {
  useTrainingAchievements,
  useUniversityAchievement,
} from '../../features/homepage/useTrainingAchievements.js';
import { FT_CONF_PARTNERS, getPartnerById } from '../../features/homepage/academicPartners.register.js';
import { getPublishedNews } from '../../features/homepage/news.register.js';
import { getPublishedEvents } from '../../features/homepage/events.register.js';
import { getPublishedGallery } from '../../features/homepage/gallery.register.js';
import { ACHIEVEMENTS_PATH, NEWS_PATH, EVENTS_PATH } from '../../constants/publicRoutes.js';
import { PublicMarketingShell } from '../../components/landing/PublicMarketingShell.jsx';

function logoFor(uni) {
  const match = FT_CONF_PARTNERS.find(
    (p) =>
      p.nameAr === uni.nameAr ||
      (uni.nameEn && p.nameEn?.toLowerCase() === String(uni.nameEn).toLowerCase())
  );
  return match?.logoImport || uni.logoUrl || null;
}

function partnerFor(uni) {
  return (
    FT_CONF_PARTNERS.find(
      (p) =>
        p.nameAr === uni.nameAr ||
        (uni.nameEn && p.nameEn?.toLowerCase() === String(uni.nameEn).toLowerCase())
    ) || null
  );
}

export function TrainingAchievementsArchivePage() {
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const { data, isLoading } = useTrainingAchievements();
  const universities = data?.universities || [];
  const platform = data?.platform || {};

  return (
    <PublicMarketingShell title={t('trainingImpact.title')}>
      <h1 className="text-3xl font-extrabold text-bat-primary sm:text-4xl">{t('trainingImpact.title')}</h1>
      <p className="mt-2 max-w-3xl text-bat-muted">{t('trainingImpact.subtitle')}</p>

      <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {['totalTrainees', 'activeTrainees', 'completedTrainees', 'issuedLetters'].map((key) => (
          <div key={key} className="rounded-2xl border border-bat-border/70 bg-white p-4">
            <p className="text-2xl font-extrabold tabular-nums text-bat-primary">
              {isLoading ? '—' : Number(platform[key] || 0).toLocaleString()}
            </p>
            <p className="mt-1 text-xs font-bold text-bat-ink">{t(`trainingImpact.metrics.${key}`)}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-10 text-xl font-extrabold text-bat-ink">{t('trainingImpact.universitiesTitle')}</h2>
      <ul className="mt-4 m-0 grid list-none gap-3 p-0 md:grid-cols-2">
        {universities.map((uni) => (
          <li key={uni.id}>
            <Link
              to={`${ACHIEVEMENTS_PATH}/universities/${uni.id}`}
              className="flex gap-3 rounded-2xl border border-bat-border/80 bg-white p-4 hover:border-bat-accent/50"
            >
              {logoFor(uni) ? (
                <img src={logoFor(uni)} alt="" className="h-14 w-14 object-contain" loading="lazy" />
              ) : null}
              <div>
                <p className="font-extrabold text-bat-ink">{isArabic ? uni.nameAr : uni.nameEn || uni.nameAr}</p>
                <p className="text-xs text-bat-muted">
                  {t('trainingImpact.uni.total')}: {uni.totalTrainees.toLocaleString()} ·{' '}
                  {t('trainingImpact.uni.letters')}: {uni.issuedLetters.toLocaleString()}
                </p>
              </div>
            </Link>
          </li>
        ))}
      </ul>
    </PublicMarketingShell>
  );
}

export function UniversityAchievementPage() {
  const { universityId } = useParams();
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const { data, isLoading, error } = useUniversityAchievement(universityId);
  const uni = data?.university;
  const partner = uni ? partnerFor(uni) : null;

  const relatedNews = uni
    ? getPublishedNews().filter((n) => {
        const p = n.partnerId ? getPartnerById(n.partnerId) : null;
        return (
          p &&
          (p.nameAr === uni.nameAr ||
            (uni.nameEn && p.nameEn?.toLowerCase() === String(uni.nameEn).toLowerCase()))
        );
      })
    : [];
  const relatedEvents = uni
    ? getPublishedEvents().filter(
        (e) =>
          e.institutionAr === uni.nameAr ||
          (uni.nameEn && e.institutionEn?.toLowerCase() === String(uni.nameEn).toLowerCase())
      )
    : [];
  const relatedPhotos = getPublishedGallery().slice(0, 6);

  if (error || (!isLoading && !uni)) {
    return (
      <PublicMarketingShell title={t('trainingImpact.title')}>
        <p>{t('trainingImpact.notFound')}</p>
        <Link to={ACHIEVEMENTS_PATH} className="mt-4 inline-block text-bat-primary hover:underline">
          {t('trainingImpact.viewAll')}
        </Link>
      </PublicMarketingShell>
    );
  }

  return (
    <PublicMarketingShell title={uni ? (isArabic ? uni.nameAr : uni.nameEn || uni.nameAr) : t('trainingImpact.title')}>
      {isLoading || !uni ? (
        <p className="text-bat-muted">{t('trainingImpact.loading')}</p>
      ) : (
        <>
          <div className="flex flex-wrap items-start gap-5">
            {logoFor(uni) ? (
              <img src={logoFor(uni)} alt="" className="h-24 w-24 object-contain rounded-2xl bg-white p-3 border border-bat-border/60" />
            ) : null}
            <div>
              <h1 className="text-3xl font-extrabold text-bat-primary sm:text-4xl">
                {isArabic ? uni.nameAr : uni.nameEn || uni.nameAr}
              </h1>
              <p className="mt-1 text-bat-muted" lang={isArabic ? 'en' : 'ar'}>
                {isArabic ? uni.nameEn : uni.nameAr}
              </p>
              {partner ? (
                <p className="mt-2 text-sm font-semibold text-bat-accent-hover">
                  {t(`academicPartners.categories.${partner.category}`)}
                </p>
              ) : (
                <p className="mt-2 text-sm text-bat-muted">{t('trainingImpact.participationOnly')}</p>
              )}
            </div>
          </div>

          <div className="mt-8 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
            {[
              ['totalTrainees', uni.totalTrainees],
              ['activeTrainees', uni.activeTrainees],
              ['completedTrainees', uni.completedTrainees],
              ['issuedLetters', uni.issuedLetters],
              ['uniqueLetterRecipients', uni.uniqueLetterRecipients],
              ['completedHours', uni.completedHours],
            ].map(([key, val]) => (
              <div key={key} className="rounded-2xl border border-bat-border/70 bg-white p-4">
                <p className="text-xl font-extrabold tabular-nums text-bat-primary">{Number(val || 0).toLocaleString()}</p>
                <p className="mt-1 text-[0.7rem] font-bold text-bat-ink">{t(`trainingImpact.metrics.${key}`)}</p>
              </div>
            ))}
          </div>

          {uni.annualBreakdown?.length ? (
            <section className="mt-10">
              <h2 className="text-lg font-extrabold text-bat-ink">{t('trainingImpact.annual')}</h2>
              <ul className="mt-3 m-0 space-y-2 list-none p-0">
                {uni.annualBreakdown.map((row) => (
                  <li key={row.year} className="flex items-center gap-3 rounded-xl border border-bat-border/60 bg-white px-4 py-3">
                    <span className="w-14 font-extrabold text-bat-primary">{row.year}</span>
                    <div className="min-w-0 flex-1">
                      <div className="h-2 rounded-full bg-bat-surface-light">
                        <div
                          className="h-full rounded-full bg-bat-accent"
                          style={{
                            width: `${Math.min(100, (row.trainees / Math.max(uni.totalTrainees, 1)) * 100)}%`,
                          }}
                        />
                      </div>
                    </div>
                    <span className="text-xs text-bat-muted whitespace-nowrap">
                      {row.trainees} / {row.completed} · {row.hours}h
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {uni.specializations?.length ? (
            <section className="mt-10">
              <h2 className="text-lg font-extrabold text-bat-ink">{t('trainingImpact.specializations')}</h2>
              <ul className="mt-3 flex flex-wrap gap-2">
                {uni.specializations.map((s) => (
                  <li
                    key={`${s.nameAr}-${s.nameEn}`}
                    className="rounded-full border border-bat-border bg-white px-3 py-1.5 text-xs font-semibold"
                  >
                    {isArabic ? s.nameAr : s.nameEn} ({s.trainees})
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {uni.programs?.length ? (
            <section className="mt-10">
              <h2 className="text-lg font-extrabold text-bat-ink">{t('trainingImpact.programs')}</h2>
              <ul className="mt-3 m-0 space-y-2 list-none p-0">
                {uni.programs.map((p) => (
                  <li key={p.id} className="rounded-xl border border-bat-border/60 bg-white px-4 py-3 text-sm">
                    <span className="font-bold text-bat-ink">{p.title}</span>
                    <span className="ms-2 text-bat-muted">
                      {p.status} · {p.trainees}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {data.historical?.length ? (
            <section className="mt-10">
              <h2 className="text-lg font-extrabold text-bat-ink">{t('trainingImpact.historical.title')}</h2>
              <ul className="mt-3 m-0 space-y-2 list-none p-0">
                {data.historical.map((rec) => (
                  <li key={rec.id} className="rounded-xl border border-bat-accent/40 bg-bat-accent-soft/30 p-4 text-sm">
                    {rec.year} — {isArabic ? rec.programNameAr : rec.programNameEn} · {rec.trainees}{' '}
                    {t('trainingImpact.uni.total')}
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {relatedNews.length ? (
            <section className="mt-10">
              <h2 className="text-lg font-extrabold text-bat-ink">{t('news.title')}</h2>
              <ul className="mt-3 m-0 space-y-2 list-none p-0">
                {relatedNews.map((n) => (
                  <li key={n.id}>
                    <Link to={`${NEWS_PATH}/${n.id}`} className="text-sm font-semibold text-bat-primary hover:underline">
                      {isArabic ? n.titleAr : n.titleEn}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {relatedEvents.length ? (
            <section className="mt-10">
              <h2 className="text-lg font-extrabold text-bat-ink">{t('events.title')}</h2>
              <ul className="mt-3 m-0 space-y-2 list-none p-0">
                {relatedEvents.map((e) => (
                  <li key={e.id}>
                    <Link to={`${EVENTS_PATH}/${e.id}`} className="text-sm font-semibold text-bat-primary hover:underline">
                      {isArabic ? e.titleAr : e.titleEn}
                    </Link>
                  </li>
                ))}
              </ul>
            </section>
          ) : null}

          {relatedPhotos.length ? (
            <section className="mt-10">
              <h2 className="text-lg font-extrabold text-bat-ink">{t('gallery.title')}</h2>
              <div className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {relatedPhotos.map((g) => (
                  <img
                    key={g.id}
                    src={g.imageImport}
                    alt={isArabic ? g.altAr : g.altEn}
                    className="aspect-[4/3] w-full rounded-xl object-cover"
                    loading="lazy"
                  />
                ))}
              </div>
            </section>
          ) : null}

          <p className="mt-10 text-xs text-bat-muted">{t('trainingImpact.privacy')}</p>
          <Link to={ACHIEVEMENTS_PATH} className="mt-4 inline-block font-semibold text-bat-primary hover:underline">
            {t('trainingImpact.viewAll')}
          </Link>
        </>
      )}
    </PublicMarketingShell>
  );
}
