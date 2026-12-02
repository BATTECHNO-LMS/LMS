import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import {
  FiUsers,
  FiUserCheck,
  FiAward,
  FiHome,
  FiFileText,
  FiClock,
  FiLayers,
  FiCheckCircle,
} from 'react-icons/fi';
import { useLandingStatsContext } from '../../../features/landing/LandingStatsContext.jsx';
import { useCountUp } from '../../../features/landing/hooks/useCountUp.js';
import {
  FT_CONF_PARTNER_COUNT,
  FT_CONF_PARTNERS,
} from '../../../features/homepage/academicPartners.register.js';
import { SIGNED_AGREEMENTS_COUNT } from '../../../features/homepage/agreements.register.js';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';
import { usePartnerText } from './PartnerMark.jsx';

const EM_DASH = '—';

/**
 * Primary impact metrics. Omit unreliable keys (BTEC trainees, fabricated projects).
 * @see docs/homepage-v2/12_CONTENT_ARCHITECTURE_REVISION.md
 */
const METRICS = [
  { id: 'totalTrainees', valueKey: 'totalTraineesCount', Icon: FiUsers },
  { id: 'activeTrainees', valueKey: 'activeTraineesCount', Icon: FiUserCheck },
  { id: 'completedTrainees', valueKey: 'completedTraineesCount', Icon: FiCheckCircle },
  { id: 'activeUniversities', valueKey: 'activeUniversitiesCount', Icon: FiHome },
  { id: 'trainingHours', valueKey: 'completedTrainingHoursCount', Icon: FiClock },
  { id: 'completionDocs', valueKey: 'completionDocumentsCount', Icon: FiFileText },
  { id: 'completedPrograms', valueKey: 'completedProgramsCount', Icon: FiLayers },
  { id: 'certificates', valueKey: 'certificatesCount', Icon: FiAward },
];

function Metric({ id, rawValue, isLoading, Icon, suffix = '', variants }) {
  const { t } = useTranslation('landing');
  const hasValue = !isLoading && typeof rawValue === 'number' && rawValue > 0;
  const animated = useCountUp(rawValue, { enabled: hasValue });
  const display = hasValue ? `${animated.toLocaleString()}${suffix}` : EM_DASH;

  return (
    <motion.li
      variants={variants}
      className="relative flex min-h-[7.5rem] flex-col justify-between gap-2 bg-white p-4 sm:p-5"
    >
      <span className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-bat-accent/50 bg-bat-accent-soft text-bat-accent-hover">
        <Icon size={17} aria-hidden />
      </span>
      <div>
        <p className="text-3xl font-extrabold leading-none text-bat-primary tabular-nums sm:text-4xl">
          {display}
        </p>
        <p className="mt-2 text-sm font-bold leading-snug text-bat-ink">{t(`impact.items.${id}.label`)}</p>
        <p className="mt-0.5 text-xs leading-snug text-bat-muted">{t(`impact.items.${id}.hint`)}</p>
      </div>
    </motion.li>
  );
}

export function ImpactStatsSection() {
  const { t } = useTranslation('landing');
  const { stats, isLoading } = useLandingStatsContext();
  const { staggerContainer, staggerItem } = useLandingMotion();
  const text = usePartnerText();

  return (
    <LandingSection variant="trust" id="impact" compact>
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('impact.eyebrow')}
          title={t('impact.title')}
          subtitle={t('impact.subtitle')}
          wide
        />

        <div
          className="landing-after-header grid gap-5 lg:grid-cols-[minmax(0,4fr)_minmax(0,8fr)]"
          role="group"
          aria-label={t('impact.aria')}
        >
          <div className="relative overflow-hidden rounded-3xl bg-bat-primary p-6 text-white shadow-[0_24px_60px_-28px_rgba(19,45,74,0.6)] sm:p-8">
            <span
              className="pointer-events-none absolute -end-10 -top-10 h-40 w-40 rounded-full bg-bat-accent/25 blur-2xl"
              aria-hidden
            />
            <p className="relative text-[0.6875rem] font-bold uppercase tracking-[0.18em] text-bat-accent">
              {t('impact.registerCard.kicker')}
            </p>
            <div className="relative mt-5 grid grid-cols-2 gap-4">
              <div>
                <p className="text-5xl font-extrabold leading-none tabular-nums sm:text-6xl">
                  {FT_CONF_PARTNER_COUNT}
                </p>
                <p className="mt-2 text-sm font-bold leading-snug">{t('impact.registerCard.partners')}</p>
              </div>
              <div>
                <p className="text-5xl font-extrabold leading-none tabular-nums sm:text-6xl">
                  {SIGNED_AGREEMENTS_COUNT}
                </p>
                <p className="mt-2 text-sm font-bold leading-snug">{t('impact.registerCard.agreements')}</p>
              </div>
            </div>
            <ul className="relative mt-5 flex list-none flex-wrap gap-2 p-0">
              {FT_CONF_PARTNERS.map((p) => (
                <li
                  key={p.id}
                  className="rounded-full border border-white/25 bg-white/10 px-3 py-1 text-xs font-semibold"
                >
                  {text.name(p)}
                </li>
              ))}
            </ul>
            <p className="relative mt-5 text-xs leading-relaxed text-white/70">
              {t('impact.registerCard.hint')}
            </p>
          </div>

          <motion.ul
            variants={staggerContainer(MOTION_STAGGER.tight, 0.05)}
            initial="hidden"
            whileInView="show"
            viewport={VIEWPORT_CARD}
            className="m-0 grid list-none grid-cols-1 gap-px overflow-hidden rounded-3xl border border-bat-border/70 bg-bat-border/70 p-0 sm:grid-cols-2 xl:grid-cols-4"
          >
            {METRICS.map(({ id, valueKey, Icon, suffix }) => (
              <Metric
                key={id}
                id={id}
                rawValue={stats?.[valueKey]}
                isLoading={isLoading}
                Icon={Icon}
                suffix={suffix}
                variants={staggerItem(12)}
              />
            ))}
          </motion.ul>
        </div>

        <p className="mx-auto mt-5 max-w-3xl text-center text-xs leading-relaxed text-bat-muted sm:text-[0.8125rem]">
          {t('impact.footnote')}
        </p>
      </LandingSectionContent>
    </LandingSection>
  );
}
