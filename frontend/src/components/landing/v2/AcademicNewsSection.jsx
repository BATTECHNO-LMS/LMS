import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { FiArrowLeft, FiArrowRight, FiCalendar, FiFileText } from 'react-icons/fi';
import { useLocale } from '../../../features/locale/index.js';
import { getLatestNews, resolveNewsPartner } from '../../../features/homepage/news.register.js';
import { NEWS_PATH } from '../../../constants/publicRoutes.js';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';
import { PartnerMark } from './PartnerMark.jsx';
import { formatPressDate } from './formatPressDate.js';

export function AcademicNewsSection() {
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const { staggerContainer, staggerItem } = useLandingMotion();
  const Arrow = isArabic ? FiArrowLeft : FiArrowRight;
  const items = getLatestNews(4);

  return (
    <LandingSection variant="journey" id="news" compact>
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('news.eyebrow')}
          title={t('news.title')}
          subtitle={t('news.subtitle')}
          wide
        />

        <motion.ul
          variants={staggerContainer(MOTION_STAGGER.tight, 0.06)}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT_CARD}
          className="landing-after-header m-0 grid list-none gap-5 p-0 md:grid-cols-2"
        >
          {items.map((article) => {
            const partner = resolveNewsPartner(article);
            return (
              <motion.li key={article.id} variants={staggerItem(16)}>
                <Link
                  to={`${NEWS_PATH}/${article.id}`}
                  className={`flex h-full gap-4 rounded-2xl border bg-white/95 p-4 transition hover:border-bat-accent/50 sm:p-5 ${
                    article.featured
                      ? 'border-bat-accent/60 shadow-[0_16px_40px_-26px_rgba(19,45,74,0.4)]'
                      : 'border-bat-border/80'
                  }`}
                >
                  {partner ? <PartnerMark partner={partner} className="w-24 shrink-0 sm:w-28" /> : null}
                  <article className="min-w-0">
                    <p className="inline-flex items-center gap-1.5 text-xs font-bold text-bat-accent-hover">
                      {article.publishedAt ? (
                        <>
                          <FiCalendar aria-hidden size={13} />
                          <time dateTime={article.publishedAt}>
                            {formatPressDate(article.publishedAt, isArabic)}
                          </time>
                        </>
                      ) : (
                        <span className="text-bat-muted">{t('news.undated')}</span>
                      )}
                    </p>
                    <h3 className="mt-1 text-lg font-extrabold leading-snug text-bat-ink">
                      {isArabic ? article.titleAr : article.titleEn}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-bat-muted">
                      {isArabic ? article.summaryAr : article.summaryEn}
                    </p>
                    <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-bat-muted">
                      <FiFileText aria-hidden size={12} />
                      {isArabic ? article.sourceLabelAr : article.sourceLabelEn}
                    </p>
                  </article>
                </Link>
              </motion.li>
            );
          })}
        </motion.ul>

        <div className="mt-6 flex justify-center">
          <Link
            to={NEWS_PATH}
            className="inline-flex items-center gap-2 rounded-full border border-bat-border bg-white px-5 py-2.5 text-sm font-bold text-bat-primary transition hover:border-bat-accent"
          >
            {t('news.viewAll')}
            <Arrow aria-hidden size={16} />
          </Link>
        </div>
      </LandingSectionContent>
    </LandingSection>
  );
}
