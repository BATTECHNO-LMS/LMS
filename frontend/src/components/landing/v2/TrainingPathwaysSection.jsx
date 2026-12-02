import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { FiArrowRight } from 'react-icons/fi';
import { useLocale } from '../../../features/locale/index.js';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';

/** Pathway bands → landing.pathways.items.<key>; `href` targets the detail section below. */
const PATHWAYS = [
  { key: 'fieldTraining', href: '#field-training', band: 'var(--color-accent)' },
  { key: 'btecIt', href: '#btec', band: 'var(--color-primary)' },
  { key: 'btecBusiness', href: '#btec', band: 'var(--color-accent-hover)' },
  { key: 'microCredentials', href: '#micro-credentials', band: 'var(--color-primary-light)' },
];

export function TrainingPathwaysSection() {
  const { t } = useTranslation('landing');
  const { dir } = useLocale();
  const { staggerContainer, staggerItem } = useLandingMotion();

  return (
    <LandingSection variant="journey" id="pathways">
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('pathways.eyebrow')}
          title={t('pathways.title')}
          subtitle={t('pathways.subtitle')}
          wide
        />

        <motion.ol
          variants={staggerContainer(MOTION_STAGGER.normal, 0.08)}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT_CARD}
          className="landing-after-header m-0 flex list-none flex-col gap-4 p-0"
        >
          {PATHWAYS.map(({ key, href, band }, index) => (
            <motion.li
              key={key}
              variants={staggerItem(18)}
              className="v2-pathway"
              style={{ '--v2-band': band }}
            >
              <span className="v2-pathway__num" aria-hidden>
                {String(index + 1).padStart(2, '0')}
              </span>

              <div className="min-w-0">
                <h3 className="text-xl font-extrabold text-bat-ink sm:text-2xl">{t(`pathways.items.${key}.title`)}</h3>
                <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-bat-muted sm:text-base">
                  {t(`pathways.items.${key}.desc`)}
                </p>
                <p className="mt-3 inline-flex rounded-full border border-bat-border bg-white/80 px-3 py-1 text-xs font-semibold text-bat-primary">
                  {t(`pathways.items.${key}.audience`)}
                </p>
              </div>

              <a
                href={href}
                className="inline-flex items-center gap-2 text-sm font-bold text-bat-primary hover:text-bat-primary-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-bat-accent"
              >
                {t(`pathways.items.${key}.cta`)}
                <FiArrowRight className={dir === 'rtl' ? 'rotate-180' : ''} aria-hidden />
              </a>
            </motion.li>
          ))}
        </motion.ol>
      </LandingSectionContent>
    </LandingSection>
  );
}
