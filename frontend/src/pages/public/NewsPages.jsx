import { useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocale } from '../../features/locale/index.js';
import {
  getPublishedNews,
  getNewsById,
  getRelatedNews,
} from '../../features/homepage/news.register.js';
import { NEWS_PATH } from '../../constants/publicRoutes.js';
import { PublicMarketingShell } from '../../components/landing/PublicMarketingShell.jsx';
import { formatPressDate } from '../../components/landing/v2/formatPressDate.js';

const CATEGORIES = ['all', 'partnership', 'platform', 'training', 'institutional', 'achievement'];

export function NewsArchivePage() {
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const [category, setCategory] = useState('all');
  const [page, setPage] = useState(1);
  const pageSize = 6;

  const filtered = useMemo(() => {
    const all = getPublishedNews();
    return category === 'all' ? all : all.filter((n) => n.category === category);
  }, [category]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const pageItems = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <PublicMarketingShell title={t('news.title')}>
      <h1 className="text-3xl font-extrabold text-bat-primary sm:text-4xl">{t('news.title')}</h1>
      <p className="mt-2 max-w-3xl text-bat-muted">{t('news.subtitle')}</p>

      <div className="mt-6 flex flex-wrap gap-2">
        {CATEGORIES.map((c) => (
          <button
            key={c}
            type="button"
            onClick={() => {
              setCategory(c);
              setPage(1);
            }}
            className={`rounded-full px-3 py-1.5 text-xs font-bold ${
              category === c
                ? 'bg-bat-primary text-white'
                : 'border border-bat-border bg-white text-bat-ink'
            }`}
          >
            {t(`news.categories.${c}`)}
          </button>
        ))}
      </div>

      <ul className="mt-8 m-0 grid list-none gap-4 p-0 md:grid-cols-2">
        {pageItems.map((article) => (
          <li key={article.id}>
            <Link
              to={`${NEWS_PATH}/${article.id}`}
              className="block h-full rounded-2xl border border-bat-border/80 bg-white p-5 hover:border-bat-accent/50"
            >
              {article.publishedAt ? (
                <time className="text-xs font-bold text-bat-accent-hover" dateTime={article.publishedAt}>
                  {formatPressDate(article.publishedAt, isArabic)}
                </time>
              ) : null}
              <h2 className="mt-1 text-lg font-extrabold text-bat-ink">
                {isArabic ? article.titleAr : article.titleEn}
              </h2>
              <p className="mt-2 text-sm text-bat-muted">
                {isArabic ? article.summaryAr : article.summaryEn}
              </p>
            </Link>
          </li>
        ))}
      </ul>

      {totalPages > 1 ? (
        <div className="mt-8 flex items-center justify-center gap-3">
          <button
            type="button"
            disabled={page <= 1}
            onClick={() => setPage((p) => Math.max(1, p - 1))}
            className="rounded-lg border border-bat-border px-3 py-1.5 text-sm font-semibold disabled:opacity-40"
          >
            {t('news.prev')}
          </button>
          <span className="text-sm text-bat-muted">
            {page} / {totalPages}
          </span>
          <button
            type="button"
            disabled={page >= totalPages}
            onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            className="rounded-lg border border-bat-border px-3 py-1.5 text-sm font-semibold disabled:opacity-40"
          >
            {t('news.next')}
          </button>
        </div>
      ) : null}
    </PublicMarketingShell>
  );
}

export function NewsDetailPage() {
  const { id } = useParams();
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const article = getNewsById(id);
  const related = article ? getRelatedNews(article.id) : [];

  if (!article) {
    return (
      <PublicMarketingShell title={t('news.title')}>
        <p>{t('news.notFound')}</p>
        <Link to={NEWS_PATH} className="mt-4 inline-block text-bat-primary hover:underline">
          {t('news.viewAll')}
        </Link>
      </PublicMarketingShell>
    );
  }

  return (
    <PublicMarketingShell title={isArabic ? article.titleAr : article.titleEn}>
      <p className="text-xs font-bold text-bat-accent-hover">{t(`news.categories.${article.category}`)}</p>
      <h1 className="mt-2 text-3xl font-extrabold text-bat-primary sm:text-4xl">
        {isArabic ? article.titleAr : article.titleEn}
      </h1>
      {article.publishedAt ? (
        <time className="mt-2 block text-sm text-bat-muted" dateTime={article.publishedAt}>
          {formatPressDate(article.publishedAt, isArabic)}
        </time>
      ) : null}
      <p className="mt-6 max-w-3xl text-base leading-relaxed text-bat-text whitespace-pre-line">
        {isArabic ? article.bodyAr : article.bodyEn}
      </p>
      <p className="mt-4 text-xs text-bat-muted">
        {isArabic ? article.sourceLabelAr : article.sourceLabelEn}
      </p>

      {related.length > 0 ? (
        <section className="mt-12">
          <h2 className="text-lg font-extrabold text-bat-ink">{t('news.related')}</h2>
          <ul className="mt-4 m-0 grid list-none gap-3 p-0 md:grid-cols-3">
            {related.map((r) => (
              <li key={r.id}>
                <Link
                  to={`${NEWS_PATH}/${r.id}`}
                  className="block rounded-xl border border-bat-border/70 bg-white p-3 text-sm font-bold text-bat-primary hover:border-bat-accent"
                >
                  {isArabic ? r.titleAr : r.titleEn}
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ) : null}

      <Link to={NEWS_PATH} className="mt-8 inline-block font-semibold text-bat-primary hover:underline">
        {t('news.viewAll')}
      </Link>
    </PublicMarketingShell>
  );
}
