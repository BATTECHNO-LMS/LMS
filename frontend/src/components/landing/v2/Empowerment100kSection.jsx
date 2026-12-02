import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { FiExternalLink } from 'react-icons/fi';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import { useLandingMotion, MOTION_DURATION } from '../motion/index.js';

/** Verified initiative page (docs/homepage-v2/01 §3). Narrative only: never bound to platform stats. */
const INITIATIVE_URL = 'https://battechno.com/ar/100k';
const TARGET = 100000;

export function Empowerment100kSection() {
  const { t, i18n } = useTranslation('landing');
  const { fadeUp, transition } = useLandingMotion();
  const formatted = TARGET.toLocaleString(i18n.language.startsWith('ar') ? 'ar-JO' : 'en-US');

  return (
    <LandingSection variant="cta" id="initiative-100k" compact>
      <LandingSectionContent>
        <motion.div
          variants={fadeUp(20)}
          initial="hidden"
          whileInView="show"
          viewport={{ once: true, margin: '-60px' }}
          transition={transition(MOTION_DURATION.medium)}
          className="mx-auto grid max-w-5xl gap-8 rounded-3xl border border-bat-accent/50 bg-white/90 p-6 shadow-[0_24px_60px_-32px_rgba(19,45,74,0.4)] sm:p-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center"
        >
          <div>
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-bat-muted">{t('empowerment.eyebrow')}</p>
            <h2 className="mt-2 text-[length:var(--landing-title-section)] font-bold leading-tight tracking-tight text-bat-ink">
              {t('empowerment.title')}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-bat-muted">{t('empowerment.body')}</p>
            <a
              href={INITIATIVE_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-5 inline-flex items-center gap-1.5 text-sm font-bold text-bat-primary hover:underline"
            >
              {t('empowerment.cta')}
              <FiExternalLink aria-hidden size={14} />
            </a>
          </div>

          {/* Empty track on purpose: this is a target, not progress */}
          <div className="v2-dashed rounded-2xl p-6 text-center">
            <span className="inline-flex rounded-full border border-bat-primary/30 bg-white px-3 py-1 text-xs font-extrabold text-bat-primary">
              {t('empowerment.badge')}
            </span>
            <p className="mt-4 text-5xl font-extrabold leading-none text-bat-primary tabular-nums sm:text-6xl">{formatted}</p>
            <p className="mt-3 text-sm font-semibold text-bat-text">{t('empowerment.numberLabel')}</p>
            <div className="mx-auto mt-5 h-2 max-w-xs rounded-full border border-dashed border-bat-primary/35 bg-white/60" aria-hidden />
            <p className="mt-4 text-xs leading-relaxed text-bat-muted">{t('empowerment.disclaimer')}</p>
          </div>
        </motion.div>
      </LandingSectionContent>
    </LandingSection>
  );
}
