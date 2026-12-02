import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { FiCheckCircle } from 'react-icons/fi';
import { useLocale } from '../../../features/locale/index.js';
import { useLandingStatsContext } from '../../../features/landing/LandingStatsContext.jsx';
import { FT_CONF_PARTNERS } from '../../../features/homepage/academicPartners.register.js';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';
import { PartnerMark, usePartnerText } from './PartnerMark.jsx';

/**
 * Active universities on the platform (API criterion) with logo enrichment from FT-CONF register.
 * Distinct from confirmed partners and the registration directory.
 */
export function ActiveUniversitiesSection() {
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const { stats, isLoading } = useLandingStatsContext();
  const { staggerContainer, staggerItem } = useLandingMotion();
  const text = usePartnerText();

  const apiList = Array.isArray(stats?.activeUniversities) ? stats.activeUniversities : [];
  const enriched = apiList.map((uni) => {
    const match = FT_CONF_PARTNERS.find(
      (p) =>
        p.nameAr === uni.nameAr ||
        p.nameEn === uni.nameEn ||
        (uni.nameEn && p.nameEn?.toLowerCase() === uni.nameEn.toLowerCase())
    );
    return { ...uni, partner: match || null };
  });

  const showEmpty = !isLoading && enriched.length === 0;

  return (
    <LandingSection variant="partners" id="active-universities" compact>
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('activeUniversities.eyebrow')}
          title={t('activeUniversities.title')}
          subtitle={t('activeUniversities.subtitle')}
          wide
        />

        {showEmpty ? (
          <p className="landing-after-header mx-auto max-w-2xl text-center text-sm text-bat-muted">
            {t('activeUniversities.empty')}
          </p>
        ) : (
          <motion.ul
            variants={staggerContainer(MOTION_STAGGER.tight, 0.05)}
            initial="hidden"
            whileInView="show"
            viewport={VIEWPORT_CARD}
            className="landing-after-header m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-3"
          >
            {(isLoading ? Array.from({ length: 3 }, (_, i) => ({ id: `sk-${i}`, skeleton: true })) : enriched).map(
              (item) => (
                <motion.li
                  key={item.id}
                  variants={staggerItem(12)}
                  className="rounded-2xl border border-bat-border/70 bg-white/95 p-4 sm:p-5"
                >
                  {item.skeleton ? (
                    <div className="h-28 animate-pulse rounded-xl bg-bat-surface-light" />
                  ) : (
                    <>
                      {item.partner ? (
                        <PartnerMark partner={item.partner} className="w-full" />
                      ) : item.logoUrl ? (
                        <div className="flex h-20 items-center justify-center rounded-xl bg-bat-surface-light p-3">
                          <img
                            src={item.logoUrl}
                            alt=""
                            className="max-h-14 max-w-full object-contain"
                            loading="lazy"
                          />
                        </div>
                      ) : (
                        <div className="flex h-20 items-center justify-center rounded-xl bg-bat-primary/5 text-sm font-bold text-bat-primary">
                          {isArabic ? item.nameAr : item.nameEn || item.nameAr}
                        </div>
                      )}
                      <h3 className="mt-3 text-base font-extrabold text-bat-ink">
                        {isArabic ? item.nameAr : item.nameEn || item.nameAr}
                      </h3>
                      <p className="text-xs text-bat-muted" lang={isArabic ? 'en' : 'ar'}>
                        {isArabic ? item.nameEn || '' : item.nameAr}
                      </p>
                      <p className="mt-2 inline-flex items-center gap-1.5 text-xs font-bold text-bat-accent-hover">
                        <FiCheckCircle aria-hidden size={13} />
                        {t('activeUniversities.status')}
                      </p>
                      {item.partner?.programs?.length ? (
                        <ul className="mt-2 flex flex-wrap gap-1.5">
                          {item.partner.programs.map((program) => (
                            <li
                              key={program}
                              className="rounded-md bg-bat-surface-light px-2 py-0.5 text-[0.6875rem] font-semibold text-bat-primary"
                            >
                              {t(`academicPartners.programs.${program}`)}
                            </li>
                          ))}
                        </ul>
                      ) : null}
                      {item.partner ? (
                        <p className="mt-2 text-[0.6875rem] text-bat-muted">
                          {text.name(item.partner)} · {t('activeUniversities.alsoPartner')}
                        </p>
                      ) : null}
                    </>
                  )}
                </motion.li>
              )
            )}
          </motion.ul>
        )}

        <p className="mx-auto mt-5 max-w-3xl text-center text-xs text-bat-muted">
          {t('activeUniversities.footnote')}
        </p>
      </LandingSectionContent>
    </LandingSection>
  );
}
