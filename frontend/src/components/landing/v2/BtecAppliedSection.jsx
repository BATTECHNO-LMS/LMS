import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { FiInfo, FiCheck } from 'react-icons/fi';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';
import { TRAINING_APPLICATION_PATH } from '../../../constants/publicRoutes.js';

const TRACKS = [
  { key: 'it', accent: 'from-bat-primary to-bat-primary-light', ring: 'border-bat-primary/25', category: 'BTEC_IT' },
  { key: 'business', accent: 'from-bat-accent-hover to-bat-accent', ring: 'border-bat-accent/50', category: 'BTEC_BUSINESS' },
];
const POINT_KEYS = ['one', 'two', 'three'];

export function BtecAppliedSection() {
  const { t } = useTranslation('landing');
  const { staggerContainer, staggerItem } = useLandingMotion();

  return (
    <LandingSection variant="trust" id="btec">
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('btec.eyebrow')}
          title={t('btec.title')}
          subtitle={t('btec.subtitle')}
          wide
        />

        {/* Boundary notice: always visible, not hidden in a tooltip */}
        <div
          role="note"
          className="landing-after-header mx-auto flex max-w-4xl items-start gap-3 rounded-2xl border border-bat-accent/60 bg-bat-accent-soft/70 p-4 sm:p-5"
        >
          <FiInfo className="mt-0.5 shrink-0 text-bat-accent-hover" size={20} aria-hidden />
          <p className="text-sm leading-relaxed text-bat-text sm:text-base">
            <strong className="font-extrabold text-bat-ink">{t('btec.disclaimer.title')}: </strong>
            {t('btec.disclaimer.body')}
          </p>
        </div>

        <motion.div
          variants={staggerContainer(MOTION_STAGGER.normal, 0.08)}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT_CARD}
          className="mt-8 grid gap-6 md:grid-cols-2"
        >
          {TRACKS.map(({ key, accent, ring, category }) => (
            <motion.article
              key={key}
              variants={staggerItem(20)}
              className={`relative overflow-hidden rounded-3xl border ${ring} bg-white p-6 shadow-[0_20px_50px_-30px_rgba(19,45,74,0.4)] sm:p-8`}
            >
              <span className={`absolute inset-x-0 top-0 h-1.5 bg-gradient-to-r ${accent}`} aria-hidden />

              <p className="relative text-xs font-bold uppercase tracking-[0.2em] text-bat-accent-hover">BTEC</p>
              <h3 className="relative mt-1 text-2xl font-extrabold text-bat-ink">{t(`btec.${key}.title`)}</h3>
              <p className="relative mt-2 text-sm leading-relaxed text-bat-muted sm:text-base">
                {t(`btec.${key}.desc`)}
              </p>

              <ul className="relative m-0 mt-5 grid list-none gap-3 p-0">
                {POINT_KEYS.map((point) => (
                  <li key={point} className="flex items-start gap-3 text-sm font-semibold text-bat-text sm:text-base">
                    <span className="mt-0.5 inline-flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-bat-primary text-white">
                      <FiCheck size={12} aria-hidden />
                    </span>
                    {t(`btec.${key}.points.${point}`)}
                  </li>
                ))}
              </ul>
              <Link
                to={`${TRAINING_APPLICATION_PATH}?category=${category}`}
                className="relative mt-6 inline-flex items-center justify-center rounded-full bg-bat-primary px-4 py-2 text-sm font-bold text-white"
              >
                {t('admission.applyCta', { defaultValue: 'قدّم طلب تدريب' })}
              </Link>
            </motion.article>
          ))}
        </motion.div>

        <div className="mt-6 rounded-2xl border border-bat-border/80 bg-white/80 p-4 text-center sm:p-5">
          <p className="text-sm leading-relaxed text-bat-muted sm:text-base">
            <strong className="font-extrabold text-bat-ink">{t('btec.dual.title')}: </strong>
            {t('btec.dual.body')}
          </p>
        </div>
      </LandingSectionContent>
    </LandingSection>
  );
}
