import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import {
  FiUsers,
  FiHome,
  FiBookOpen,
  FiAward,
  FiTrendingUp,
  FiCalendar,
  FiBriefcase,
  FiBarChart2,
} from 'react-icons/fi';
import { FEATURE_KEYS } from '../home.constants.js';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';

const ICONS = {
  usersRoles: FiUsers,
  universities: FiHome,
  trainingCourses: FiBookOpen,
  microCredentials: FiAward,
  gradesAssessments: FiTrendingUp,
  attendance: FiCalendar,
  fieldTraining: FiBriefcase,
  reportsAnalytics: FiBarChart2,
};

/** Adapts the existing `features.*` content into a numbered index layout (reuses i18n). */
export function PlatformCapabilitiesSection() {
  const { t } = useTranslation('landing');
  const { staggerContainer, staggerItem } = useLandingMotion();

  return (
    <LandingSection variant="features" id="capabilities">
      <LandingSectionContent>
        <div className="grid gap-8 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)] lg:gap-14">
          <div className="lg:sticky lg:top-24 lg:self-start">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-bat-muted sm:text-[0.8125rem]">
              {t('features.eyebrow')}
            </p>
            <h2 className="mt-2 text-[length:var(--landing-title-section)] font-bold leading-tight tracking-tight text-bat-ink">
              {t('features.title')}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-bat-muted sm:text-lg">{t('features.subtitle')}</p>
          </div>

          <motion.ol
            variants={staggerContainer(MOTION_STAGGER.tight, 0.05)}
            initial="hidden"
            whileInView="show"
            viewport={VIEWPORT_CARD}
            className="m-0 grid list-none gap-x-8 p-0 sm:grid-cols-2"
          >
            {FEATURE_KEYS.map((key, index) => {
              const Icon = ICONS[key] ?? FiBookOpen;
              return (
                <motion.li
                  key={key}
                  variants={staggerItem(12)}
                  className="flex gap-4 border-b border-bat-border/70 py-5"
                >
                  <span className="text-2xl font-extrabold leading-none text-bat-accent-hover/70 tabular-nums" aria-hidden>
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-base font-extrabold text-bat-ink">
                      <Icon className="shrink-0 text-bat-primary" size={16} aria-hidden />
                      {t(`features.list.${key}.title`)}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-bat-muted">{t(`features.list.${key}.desc`)}</p>
                  </div>
                </motion.li>
              );
            })}
          </motion.ol>
        </div>
      </LandingSectionContent>
    </LandingSection>
  );
}
