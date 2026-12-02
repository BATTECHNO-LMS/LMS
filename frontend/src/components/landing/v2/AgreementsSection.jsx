import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { FiArrowLeft, FiArrowRight, FiCalendar } from 'react-icons/fi';
import { useLocale } from '../../../features/locale/index.js';
import { getFeaturedAgreements } from '../../../features/homepage/agreements.register.js';
import { AGREEMENTS_PATH } from '../../../constants/publicRoutes.js';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';
import { formatPressDate } from './formatPressDate.js';

export function AgreementsSection() {
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const { staggerContainer, staggerItem } = useLandingMotion();
  const Arrow = isArabic ? FiArrowLeft : FiArrowRight;
  const items = getFeaturedAgreements(4);

  return (
    <LandingSection variant="trust" id="agreements" compact>
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('agreements.eyebrow')}
          title={t('agreements.title')}
          subtitle={t('agreements.subtitle')}
          wide
        />

        <motion.ul
          variants={staggerContainer(MOTION_STAGGER.tight, 0.06)}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT_CARD}
          className="landing-after-header m-0 grid list-none gap-4 p-0 md:grid-cols-2"
        >
          {items.map((item) => (
            <motion.li key={item.id} variants={staggerItem(14)}>
              <Link
                to={`${AGREEMENTS_PATH}/${item.id}`}
                className="group flex h-full gap-4 rounded-2xl border border-bat-border/80 bg-white/95 p-4 transition hover:border-bat-accent/50 sm:p-5"
              >
                <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-bat-surface-light p-2">
                  {item.coverImport || item.logoImport ? (
                    <img
                      src={item.coverImport || item.logoImport}
                      alt=""
                      className="max-h-full max-w-full object-contain"
                      loading="lazy"
                    />
                  ) : (
                    <span className="text-xs font-bold text-bat-primary">MoU</span>
                  )}
                </div>
                <div className="min-w-0">
                  <p className="text-xs font-bold text-bat-accent-hover">
                    {t(`agreements.categories.${item.category}`)}
                  </p>
                  <h3 className="mt-1 text-base font-extrabold leading-snug text-bat-ink group-hover:text-bat-primary">
                    {isArabic ? item.titleAr : item.titleEn}
                  </h3>
                  <p className="mt-1 text-sm text-bat-muted">
                    {isArabic ? item.institutionAr : item.institutionEn}
                  </p>
                  {item.agreementDate ? (
                    <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-semibold text-bat-text">
                      <FiCalendar aria-hidden size={12} />
                      {formatPressDate(item.agreementDate, isArabic)}
                    </p>
                  ) : (
                    <p className="mt-2 text-xs text-bat-muted">{t('agreements.undated')}</p>
                  )}
                </div>
              </Link>
            </motion.li>
          ))}
        </motion.ul>

        <div className="mt-6 flex justify-center">
          <Link
            to={AGREEMENTS_PATH}
            className="inline-flex items-center gap-2 rounded-full border border-bat-primary/20 bg-bat-primary px-5 py-2.5 text-sm font-bold text-white transition hover:bg-bat-primary/90"
          >
            {t('agreements.viewAll')}
            <Arrow aria-hidden size={16} />
          </Link>
        </div>
      </LandingSectionContent>
    </LandingSection>
  );
}
