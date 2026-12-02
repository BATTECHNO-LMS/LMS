import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { FiCalendar, FiFileText } from 'react-icons/fi';
import { useLocale } from '../../../features/locale/index.js';
import { getPartnerById } from '../../../features/homepage/academicPartners.register.js';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';
import { PartnerMark } from './PartnerMark.jsx';
import { formatPressDate } from './formatPressDate.js';

/**
 * Only publicly sourced items (docs/homepage-v2/02 §7). Dates come from the register;
 * undated items stay undated. No photos: real signing photos can be added once approved.
 */
const NEWS = [
  { id: 'aau', source: 'sourceAddustour', featured: true },
  { id: 'isra', source: 'sourceAddustour', featured: true },
  { id: 'ttu', source: 'sourceBattechno' },
  { id: 'mutah', source: 'sourceBattechno' },
];

export function AcademicNewsSection() {
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const { staggerContainer, staggerItem } = useLandingMotion();

  const items = NEWS.map((item) => ({ ...item, partner: getPartnerById(item.id) })).filter((item) => item.partner);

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
          {items.map(({ id, source, featured, partner }) => (
            <motion.li
              key={id}
              variants={staggerItem(16)}
              className={`flex gap-4 rounded-2xl border bg-white/95 p-4 sm:p-5 ${
                featured
                  ? 'border-bat-accent/60 shadow-[0_16px_40px_-26px_rgba(19,45,74,0.4)]'
                  : 'border-bat-border/80'
              }`}
            >
              <PartnerMark partner={partner} className="w-24 shrink-0 sm:w-28" />
              <article className="min-w-0">
                <p className="inline-flex items-center gap-1.5 text-xs font-bold text-bat-accent-hover">
                  {partner.agreementDatePublic ? (
                    <>
                      <FiCalendar aria-hidden size={13} />
                      <time dateTime={partner.agreementDatePublic}>
                        {formatPressDate(partner.agreementDatePublic, isArabic)}
                      </time>
                    </>
                  ) : (
                    <span className="text-bat-muted">{t('news.undated')}</span>
                  )}
                </p>
                <h3 className="mt-1 text-lg font-extrabold leading-snug text-bat-ink">{t(`news.items.${id}.title`)}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-bat-muted">{t(`news.items.${id}.body`)}</p>
                <p className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-bat-muted">
                  <FiFileText aria-hidden size={12} />
                  {t('news.source', { name: t(`news.${source}`) })}
                </p>
              </article>
            </motion.li>
          ))}
        </motion.ul>
      </LandingSectionContent>
    </LandingSection>
  );
}
