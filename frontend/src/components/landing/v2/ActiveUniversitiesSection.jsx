import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { FiCheckCircle } from 'react-icons/fi';
import { useLocale } from '../../../features/locale/index.js';
import { useLandingStatsContext } from '../../../features/landing/LandingStatsContext.jsx';
import { FT_CONF_PARTNERS } from '../../../features/homepage/academicPartners.register.js';
import { resolveUniversityLogo } from '../../../features/homepage/universityLogos.register.js';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';
import { usePartnerText } from './PartnerMark.jsx';
import { UniversityLogoMark } from './UniversityLogoMark.jsx';
import { UniversityCard } from './UniversityCard.jsx';

/**
 * Active universities on the platform (API criterion) with logo enrichment from
 * the centralized university logo register (+ FT-CONF partner metadata when matched).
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
    const logoSrc = resolveUniversityLogo(uni) || match?.logoImport || null;
    return { ...uni, partner: match || null, logoSrc };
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
            className="landing-after-header uni-card-grid"
          >
            {(isLoading ? Array.from({ length: 3 }, (_, i) => ({ id: `sk-${i}`, skeleton: true })) : enriched).map(
              (item) => (
                <motion.li key={item.id} variants={staggerItem(12)} className="h-full">
                  {item.skeleton ? (
                    <div className="uni-card">
                      <div className="h-[8.75rem] animate-pulse rounded-xl bg-bat-surface-light" />
                      <div className="mt-3 h-4 w-3/4 animate-pulse rounded bg-bat-surface-light" />
                      <div className="mt-2 h-3 w-1/2 animate-pulse rounded bg-bat-surface-light" />
                    </div>
                  ) : (
                    <UniversityCard
                      as="div"
                      className="h-full"
                      logo={
                        <UniversityLogoMark
                          uni={item}
                          src={item.logoSrc}
                          alt={isArabic ? item.nameAr : item.nameEn || item.nameAr}
                          fallbackLabel={isArabic ? item.nameAr : item.nameEn || item.nameAr}
                          size="lg"
                        />
                      }
                      title={isArabic ? item.nameAr : item.nameEn || item.nameAr}
                      subtitle={isArabic ? item.nameEn || '' : item.nameAr}
                      subtitleLang={isArabic ? 'en' : 'ar'}
                      status={
                        <>
                          <FiCheckCircle aria-hidden size={13} />
                          {t('activeUniversities.status')}
                        </>
                      }
                      meta={
                        item.partner?.programs?.length ? (
                          <ul className="m-0 flex list-none flex-wrap gap-1.5 p-0">
                            {item.partner.programs.map((program) => (
                              <li
                                key={program}
                                className="rounded-md bg-bat-surface-light px-2 py-0.5 text-[0.6875rem] font-semibold text-bat-primary"
                              >
                                {t(`academicPartners.programs.${program}`)}
                              </li>
                            ))}
                          </ul>
                        ) : null
                      }
                      footer={
                        item.partner ? (
                          <p className="m-0 text-[0.6875rem] text-bat-muted">
                            {text.name(item.partner)} · {t('activeUniversities.alsoPartner')}
                          </p>
                        ) : null
                      }
                    />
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
