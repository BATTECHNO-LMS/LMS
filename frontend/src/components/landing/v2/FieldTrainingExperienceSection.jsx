import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import {
  FiClipboard,
  FiCalendar,
  FiCheckSquare,
  FiEdit3,
  FiVideo,
  FiUserCheck,
  FiFileText,
  FiBarChart2,
  FiTarget,
} from 'react-icons/fi';
import { Link } from 'react-router-dom';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';
import { TRAINING_APPLICATION_PATH } from '../../../constants/publicRoutes.js';

/** Real field training capabilities → landing.fieldTraining.capabilities.<key> */
const CAPABILITIES = [
  { key: 'applications', Icon: FiClipboard },
  { key: 'sessions', Icon: FiCalendar },
  { key: 'attendance', Icon: FiCheckSquare },
  { key: 'tasks', Icon: FiEdit3 },
  { key: 'lectures', Icon: FiVideo },
  { key: 'eligibility', Icon: FiUserCheck },
  { key: 'templates', Icon: FiFileText },
  { key: 'reports', Icon: FiBarChart2 },
];

/** Grade distribution: attendance 20 / post 20 / tasks 40 / professional 20 (total 100). */
const GRADING = [
  { key: 'attendance', weight: 20, tone: 1 },
  { key: 'post', weight: 20, tone: 2 },
  { key: 'tasks', weight: 40, tone: 3 },
  { key: 'professional', weight: 20, tone: 4 },
];

export function FieldTrainingExperienceSection() {
  const { t } = useTranslation('landing');
  const { staggerContainer, staggerItem } = useLandingMotion();

  return (
    <LandingSection variant="features" id="field-training">
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('fieldTraining.eyebrow')}
          title={t('fieldTraining.title')}
          subtitle={t('fieldTraining.subtitle')}
          wide
        />

        <div className="landing-after-header grid gap-8 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)] lg:gap-12">
          {/* Capabilities as an index list (not a card grid) */}
          <div>
            <h3 className="text-sm font-bold uppercase tracking-[0.16em] text-bat-accent-hover">
              {t('fieldTraining.capabilitiesTitle')}
            </h3>
            <motion.ul
              variants={staggerContainer(MOTION_STAGGER.tight, 0.05)}
              initial="hidden"
              whileInView="show"
              viewport={VIEWPORT_CARD}
              className="m-0 mt-3 grid list-none gap-x-8 p-0 sm:grid-cols-2"
            >
              {CAPABILITIES.map(({ key, Icon }) => (
                <motion.li
                  key={key}
                  variants={staggerItem(12)}
                  className="flex gap-3 border-b border-bat-border/70 py-4"
                >
                  <span className="mt-0.5 inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-bat-primary text-white">
                    <Icon size={16} aria-hidden />
                  </span>
                  <div>
                    <p className="text-base font-bold leading-snug text-bat-ink">
                      {t(`fieldTraining.capabilities.${key}.title`)}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-bat-muted">
                      {t(`fieldTraining.capabilities.${key}.desc`)}
                    </p>
                  </div>
                </motion.li>
              ))}
            </motion.ul>
          </div>

          {/* Policy panel */}
          <div className="flex flex-col gap-5 lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-3xl border border-bat-accent/50 bg-gradient-to-br from-white to-bat-accent-soft/60 p-5 sm:p-6">
              <div className="flex items-center gap-3">
                <span className="inline-flex h-11 min-w-11 items-center justify-center rounded-xl bg-bat-accent px-2 text-sm font-extrabold tracking-wider text-bat-primary-dark">
                  {t('fieldTraining.diagnostic.badge')}
                </span>
                <h3 className="text-lg font-extrabold text-bat-ink">{t('fieldTraining.diagnostic.title')}</h3>
              </div>
              <p className="mt-3 text-sm leading-relaxed text-bat-muted">{t('fieldTraining.diagnostic.desc')}</p>
            </div>

            <div className="rounded-3xl border border-bat-border/80 bg-white p-5 shadow-[0_16px_40px_-28px_rgba(19,45,74,0.35)] sm:p-6">
              <div className="flex items-center gap-2">
                <FiTarget className="text-bat-accent-hover" aria-hidden />
                <h3 className="text-lg font-extrabold text-bat-ink">{t('fieldTraining.grading.title')}</h3>
              </div>

              <div
                className="v2-grade mt-4"
                role="img"
                aria-label={GRADING.map(
                  ({ key, weight }) => `${t(`fieldTraining.grading.parts.${key}`)} ${weight}%`,
                ).join(', ')}
              >
                {GRADING.map(({ key, weight, tone }) => (
                  <span key={key} className={`v2-grade__seg v2-tone-${tone}`} style={{ width: `${weight}%` }}>
                    {weight}%
                  </span>
                ))}
              </div>

              <ul className="m-0 mt-4 grid list-none grid-cols-2 gap-x-4 gap-y-2 p-0">
                {GRADING.map(({ key, weight, tone }) => (
                  <li key={key} className="flex items-center gap-2 text-sm text-bat-text">
                    <span className={`h-3 w-3 shrink-0 rounded-sm v2-tone-${tone}`} aria-hidden />
                    <span className="font-semibold">{t(`fieldTraining.grading.parts.${key}`)}</span>
                    <span className="ms-auto font-extrabold text-bat-primary tabular-nums">{weight}</span>
                  </li>
                ))}
              </ul>
            </div>

            <p className="text-xs font-semibold leading-relaxed text-bat-muted">{t('fieldTraining.portalNote')}</p>
            <Link
              to={`${TRAINING_APPLICATION_PATH}?category=UNIVERSITY_FT`}
              className="mt-4 inline-flex items-center justify-center rounded-full bg-bat-primary px-5 py-2.5 text-sm font-bold text-white transition hover:bg-bat-primary-hover"
            >
              {t('admission.applyCta', { defaultValue: 'قدّم طلب تدريب' })}
            </Link>
          </div>
        </div>
      </LandingSectionContent>
    </LandingSection>
  );
}
