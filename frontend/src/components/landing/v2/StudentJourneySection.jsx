import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { PORTAL_SELECTION_PATH } from '../../../constants/portalConfig.js';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';

/** Real learner steps. Only the first two link to public routes. */
const STEPS = [
  { key: 'portal', to: PORTAL_SELECTION_PATH },
  { key: 'account', to: '/register' },
  { key: 'apply' },
  { key: 'diagnostic' },
  { key: 'train' },
  { key: 'evaluate' },
];

export function StudentJourneySection() {
  const { t } = useTranslation('landing');
  const { staggerContainer, staggerItem } = useLandingMotion();

  return (
    <LandingSection variant="journey" id="journey">
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('studentJourney.eyebrow')}
          title={t('studentJourney.title')}
          subtitle={t('studentJourney.subtitle')}
          wide
        />

        <motion.ol
          variants={staggerContainer(MOTION_STAGGER.tight, 0.06)}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT_CARD}
          className="v2-journey v2-journey--row landing-after-header"
        >
          {STEPS.map(({ key, to }, index) => (
            <motion.li key={key} variants={staggerItem(16)} className="v2-journey__item">
              <span className="v2-journey__node" aria-hidden>
                {index + 1}
              </span>
              <div>
                <h3 className="text-base font-extrabold text-bat-ink">{t(`studentJourney.steps.${key}.title`)}</h3>
                <p className="mt-1 text-sm leading-relaxed text-bat-muted">{t(`studentJourney.steps.${key}.desc`)}</p>
                {to ? (
                  <Link
                    to={to}
                    className="mt-2 inline-flex text-sm font-bold text-bat-primary underline-offset-4 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bat-accent"
                  >
                    {t(`studentJourney.steps.${key}.cta`)}
                  </Link>
                ) : null}
              </div>
            </motion.li>
          ))}
        </motion.ol>
      </LandingSectionContent>
    </LandingSection>
  );
}
