import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { FiExternalLink } from 'react-icons/fi';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import { useLandingMotion, MOTION_DURATION, LandingCtaButton } from '../motion/index.js';

/** No form on purpose: contact goes through the corporate website. */
const BATTECHNO_URL = 'https://battechno.com';

export function PartnershipCtaSection() {
  const { t } = useTranslation('landing');
  const { fadeUp, transition } = useLandingMotion();

  return (
    <LandingSection variant="cta" id="partnership" compact>
      <LandingSectionContent>
        <motion.div
          variants={fadeUp(20)}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-60px' }}
          transition={transition(MOTION_DURATION.medium)}
          className="relative mx-auto max-w-4xl overflow-hidden rounded-3xl bg-bat-primary p-8 text-center text-white shadow-[0_28px_70px_-34px_rgba(19,45,74,0.7)] sm:p-12"
        >
          <span
            className="pointer-events-none absolute -start-16 -top-16 h-56 w-56 rounded-full bg-bat-accent/20 blur-3xl"
            aria-hidden
          />
          <p className="relative text-xs font-bold uppercase tracking-[0.2em] text-bat-accent">{t('partnershipCta.eyebrow')}</p>
          <h2 className="relative mt-2 text-[length:var(--landing-title-section)] font-bold leading-tight tracking-tight">
            {t('partnershipCta.title')}
          </h2>
          <p className="relative mx-auto mt-3 max-w-2xl text-base leading-relaxed text-white/85">{t('partnershipCta.body')}</p>

          <div className="relative mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <a
              href={BATTECHNO_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex min-h-[3rem] w-full items-center justify-center gap-2 rounded-xl border border-bat-accent bg-bat-accent px-8 text-base font-bold text-bat-primary-dark transition hover:bg-bat-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white sm:w-auto"
            >
              {t('partnershipCta.primary')}
              <FiExternalLink aria-hidden size={16} />
            </a>
            <LandingCtaButton to="/institutions/register" variant="secondary">
              {t('partnershipCta.secondary')}
            </LandingCtaButton>
          </div>
          <p className="relative mt-5 text-xs text-white/65">{t('partnershipCta.note')}</p>
        </motion.div>
      </LandingSectionContent>
    </LandingSection>
  );
}
