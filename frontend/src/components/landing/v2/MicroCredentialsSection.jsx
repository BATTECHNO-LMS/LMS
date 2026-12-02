import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { FiClock } from 'react-icons/fi';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';

/** Platform-confirmed flow: track → micro-credential → cohort → assessment → certificate. */
const STEP_KEYS = ['design', 'cohort', 'assess', 'certificate'];

export function MicroCredentialsSection() {
  const { t } = useTranslation('landing');
  const { staggerContainer, staggerItem } = useLandingMotion();

  return (
    <LandingSection variant="journey" id="micro-credentials">
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('microCredentials.eyebrow')}
          title={t('microCredentials.title')}
          subtitle={t('microCredentials.subtitle')}
          wide
        />

        <div className="landing-after-header grid gap-8 lg:grid-cols-2 lg:gap-12">
          <div className="rounded-3xl bg-bat-primary p-6 text-white shadow-[0_24px_60px_-30px_rgba(19,45,74,0.65)] sm:p-8">
            <h3 className="text-2xl font-extrabold">{t('microCredentials.showcase.title')}</h3>
            <p className="mt-3 text-base leading-relaxed text-white/85">{t('microCredentials.showcase.desc')}</p>
            <p className="mt-5 border-t border-white/20 pt-4 text-sm leading-relaxed text-bat-accent">
              {t('microCredentials.showcase.notice')}
            </p>
          </div>

          <div>
            <h3 className="text-sm font-bold uppercase tracking-[0.16em] text-bat-accent-hover">
              {t('microCredentials.journeyTitle')}
            </h3>
            <motion.ol
              variants={staggerContainer(MOTION_STAGGER.tight, 0.06)}
              initial="hidden"
              whileInView="show"
              viewport={VIEWPORT_CARD}
              className="v2-journey mt-4"
            >
              {STEP_KEYS.map((key, index) => (
                <motion.li key={key} variants={staggerItem(14)} className="v2-journey__item">
                  <span className="v2-journey__node" aria-hidden>
                    {index + 1}
                  </span>
                  <div>
                    <p className="text-base font-bold text-bat-ink">{t(`microCredentials.steps.${key}.title`)}</p>
                    <p className="mt-0.5 text-sm leading-relaxed text-bat-muted">
                      {t(`microCredentials.steps.${key}.desc`)}
                    </p>
                  </div>
                </motion.li>
              ))}
            </motion.ol>
          </div>
        </div>

        {/* Skills Passport: clearly a future concept */}
        <div className="v2-dashed mt-8 flex flex-col gap-3 rounded-3xl p-5 sm:flex-row sm:items-center sm:gap-6 sm:p-6">
          <span className="inline-flex w-fit items-center gap-1.5 rounded-full border border-bat-primary/30 bg-white px-3 py-1.5 text-xs font-extrabold text-bat-primary">
            <FiClock aria-hidden size={13} />
            {t('microCredentials.passport.badge')}
          </span>
          <div>
            <h3 className="text-lg font-extrabold text-bat-ink">{t('microCredentials.passport.title')}</h3>
            <p className="mt-1 text-sm leading-relaxed text-bat-muted">{t('microCredentials.passport.desc')}</p>
          </div>
        </div>
      </LandingSectionContent>
    </LandingSection>
  );
}
