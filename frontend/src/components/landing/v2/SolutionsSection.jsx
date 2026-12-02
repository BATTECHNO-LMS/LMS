import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { FiCheck } from 'react-icons/fi';
import { useLocale } from '../../../features/locale/index.js';
import { PORTAL_SELECTION_PATH } from '../../../constants/portalConfig.js';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  LandingCtaButton,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';

const POINT_KEYS = ['one', 'two', 'three'];

const SOLUTIONS = [
  {
    key: 'universities',
    to: PORTAL_SELECTION_PATH,
    variant: 'primary',
    panel: 'bg-bat-primary text-white',
    muted: 'text-white/80',
    check: 'bg-bat-accent text-bat-primary-dark',
  },
  {
    key: 'institutions',
    to: '/institutions/register',
    variant: 'secondary',
    panel: 'border border-bat-accent/50 bg-gradient-to-br from-white to-bat-accent-soft/70 text-bat-ink',
    muted: 'text-bat-muted',
    check: 'bg-bat-primary text-white',
  },
];

export function SolutionsSection() {
  const { t } = useTranslation('landing');
  const { dir } = useLocale();
  const { staggerContainer, staggerItem } = useLandingMotion();

  return (
    <LandingSection variant="trust" id="solutions" compact>
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('solutions.eyebrow')}
          title={t('solutions.title')}
          subtitle={t('solutions.subtitle')}
          wide
        />

        <motion.div
          variants={staggerContainer(MOTION_STAGGER.normal, 0.08)}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT_CARD}
          className="landing-after-header grid gap-6 md:grid-cols-2"
        >
          {SOLUTIONS.map(({ key, to, variant, panel, muted, check }) => (
            <motion.article
              key={key}
              variants={staggerItem(18)}
              className={`flex flex-col rounded-3xl p-6 shadow-[0_20px_50px_-30px_rgba(19,45,74,0.45)] sm:p-8 ${panel}`}
            >
              <h3 className="text-2xl font-extrabold">{t(`solutions.${key}.title`)}</h3>
              <p className={`mt-2 text-base leading-relaxed ${muted}`}>{t(`solutions.${key}.desc`)}</p>
              <ul className="m-0 mt-5 grid list-none gap-2.5 p-0">
                {POINT_KEYS.map((point) => (
                  <li key={point} className="flex items-center gap-3 text-sm font-semibold sm:text-base">
                    <span className={`inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full ${check}`}>
                      <FiCheck size={12} aria-hidden />
                    </span>
                    {t(`solutions.${key}.points.${point}`)}
                  </li>
                ))}
              </ul>
              <div className="mt-auto pt-7">
                <LandingCtaButton to={to} variant={variant === 'primary' ? 'secondary' : 'primary'} showArrow rtl={dir === 'rtl'}>
                  {t(`solutions.${key}.cta`)}
                </LandingCtaButton>
              </div>
            </motion.article>
          ))}
        </motion.div>
      </LandingSectionContent>
    </LandingSection>
  );
}
