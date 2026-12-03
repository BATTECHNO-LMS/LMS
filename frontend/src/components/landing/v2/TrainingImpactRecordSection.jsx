import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import {
  FiUsers,
  FiUserCheck,
  FiCheckCircle,
  FiFileText,
  FiClock,
  FiHome,
  FiLayers,
  FiArrowLeft,
  FiArrowRight,
} from 'react-icons/fi';
import { useLocale } from '../../../features/locale/index.js';
import { useCountUp } from '../../../features/landing/hooks/useCountUp.js';
import { useTrainingAchievements } from '../../../features/homepage/useTrainingAchievements.js';
import { resolveUniversityLogo } from '../../../features/homepage/universityLogos.register.js';
import { ACHIEVEMENTS_PATH } from '../../../constants/publicRoutes.js';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';
import { UniversityLogoMark } from './UniversityLogoMark.jsx';

const EM = '—';

const GLOBAL_METRICS = [
  { id: 'totalTrainees', key: 'totalTrainees', Icon: FiUsers },
  { id: 'activeTrainees', key: 'activeTrainees', Icon: FiUserCheck },
  { id: 'completedTrainees', key: 'completedTrainees', Icon: FiCheckCircle },
  { id: 'issuedLetters', key: 'issuedLetters', Icon: FiFileText },
  { id: 'completedHours', key: 'completedHours', Icon: FiClock },
  { id: 'participatingUniversities', key: 'participatingUniversities', Icon: FiHome },
  { id: 'participatingInstitutions', key: 'participatingInstitutions', Icon: FiHome },
  { id: 'completedPrograms', key: 'completedPrograms', Icon: FiLayers },
];

function Counter({ value, enabled, unavailable }) {
  const numeric = typeof value === 'number' && Number.isFinite(value) ? value : null;
  const n = useCountUp(numeric ?? 0, { enabled: Boolean(enabled && numeric != null && numeric > 0) });
  if (unavailable) return EM;
  if (numeric == null) return EM;
  if (numeric === 0) return '0';
  return n.toLocaleString();
}

function enrichLogo(uni) {
  return resolveUniversityLogo(uni);
}

/**
 * Training Impact Record — major Homepage 2.0 achievement section.
 */
export function TrainingImpactRecordSection() {
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const [year, setYear] = useState('all');
  const [category, setCategory] = useState('all');
  const [uniFilter, setUniFilter] = useState('all');
  const { data, isLoading, error } = useTrainingAchievements({ year });
  const { staggerContainer, staggerItem } = useLandingMotion();
  const Arrow = isArabic ? FiArrowLeft : FiArrowRight;

  const visibility = data?.metricVisibility || {};
  const platform = data?.platform || {};
  const universities = data?.universities || [];
  const btec = data?.btec || {};
  const historical = data?.historical;
  const unavailable = Boolean(error) || (!isLoading && !data);

  const years = useMemo(() => {
    const set = new Set();
    for (const y of data?.years || []) set.add(String(y));
    for (const uni of universities) {
      for (const y of uni.years || []) set.add(String(y));
    }
    for (const rec of historical?.records || []) {
      if (rec.year) set.add(String(rec.year));
    }
    return ['all', ...[...set].sort((a, b) => Number(b) - Number(a))];
  }, [data?.years, universities, historical]);

  const filteredUnis = useMemo(() => {
    let list = universities;
    if (uniFilter !== 'all') list = list.filter((u) => u.id === uniFilter);
    if (category === 'btec_it' || category === 'btec_business') return [];
    if (year !== 'all') {
      list = list.filter((u) => (u.years || []).map(String).includes(String(year)));
    }
    return list;
  }, [universities, uniFilter, category, year]);

  const maxTrainees = Math.max(1, ...filteredUnis.map((u) => u.totalTrainees || 0));

  const showMetric = (id) => visibility[id] !== false;

  return (
    <LandingSection variant="trust" id="achievements" compact>
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('trainingImpact.eyebrow')}
          title={t('trainingImpact.title')}
          subtitle={t('trainingImpact.subtitle')}
          wide
        />

        <motion.ul
          variants={staggerContainer(MOTION_STAGGER.tight, 0.04)}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT_CARD}
          className="landing-after-header m-0 grid list-none grid-cols-2 gap-px overflow-hidden rounded-3xl border border-bat-border/70 bg-bat-border/70 p-0 sm:grid-cols-4"
        >
          {GLOBAL_METRICS.filter((m) => showMetric(m.id)).map(({ id, key, Icon }) => (
            <motion.li key={id} variants={staggerItem(10)} className="bg-white p-4 sm:p-5">
              <span className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-bat-accent/40 bg-bat-accent-soft text-bat-accent-hover">
                <Icon size={15} aria-hidden />
              </span>
              <p className="mt-3 text-2xl font-extrabold tabular-nums text-bat-primary sm:text-3xl">
                <Counter
                  value={isLoading ? null : platform[key]}
                  enabled={!isLoading && !unavailable}
                  unavailable={unavailable}
                />
              </p>
              <p className="mt-1 text-xs font-bold leading-snug text-bat-ink sm:text-sm">
                {t(`trainingImpact.metrics.${id}`)}
              </p>
            </motion.li>
          ))}
        </motion.ul>

        {unavailable ? (
          <p className="mt-4 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-semibold text-red-800" role="alert">
            {t('trainingImpact.loadError', {
              defaultValue: 'تعذر تحميل سجل الإنجازات التدريبية حاليًا. حاول تحديث الصفحة.',
            })}
          </p>
        ) : null}

        {(showMetric('btecIt') || showMetric('btecBusiness')) && (btec.it || btec.business) ? (
          <div className="mt-6 grid gap-4 md:grid-cols-2">
            {showMetric('btecIt') && btec.it ? (
              <div className="rounded-2xl border border-bat-border/70 bg-bat-primary p-5 text-white">
                <p className="text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-bat-accent">
                  BTEC IT
                </p>
                <p className="mt-2 text-3xl font-extrabold tabular-nums">
                  {(btec.it.totalTrainees || 0).toLocaleString()}
                </p>
                <p className="mt-1 text-sm font-semibold">{t('trainingImpact.btec.trained')}</p>
                <p className="mt-2 text-xs text-white/70">
                  {t('trainingImpact.btec.source', { source: btec.it.source })}
                </p>
                <p className="mt-3 text-xs text-white/60">{t('trainingImpact.btec.disclaimer')}</p>
              </div>
            ) : null}
            {showMetric('btecBusiness') && btec.business ? (
              <div className="rounded-2xl border border-bat-border/70 bg-white p-5">
                <p className="text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-bat-accent-hover">
                  BTEC Business
                </p>
                <p className="mt-2 text-3xl font-extrabold tabular-nums text-bat-primary">
                  {(btec.business.totalTrainees || 0).toLocaleString()}
                </p>
                <p className="mt-1 text-sm font-semibold text-bat-ink">{t('trainingImpact.btec.trained')}</p>
                <p className="mt-2 text-xs text-bat-muted">
                  {t('trainingImpact.btec.source', { source: btec.business.source })}
                </p>
                <p className="mt-3 text-xs text-bat-muted">{t('trainingImpact.btec.disclaimer')}</p>
              </div>
            ) : null}
          </div>
        ) : null}

        {showMetric('universityBreakdown') ? (
          <div className="mt-10">
            <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <h3 className="text-xl font-extrabold text-bat-primary">
                  {t('trainingImpact.universitiesTitle')}
                </h3>
                <p className="mt-1 text-sm text-bat-muted">{t('trainingImpact.universitiesSubtitle')}</p>
              </div>
              <div className="flex flex-wrap gap-2">
                <label className="text-xs font-bold text-bat-muted">
                  {t('trainingImpact.filters.year')}
                  <select
                    className="ms-2 rounded-lg border border-bat-border bg-white px-2 py-1.5 text-sm text-bat-ink"
                    value={year}
                    onChange={(e) => setYear(e.target.value)}
                  >
                    {years.map((y) => (
                      <option key={y} value={y}>
                        {y === 'all' ? t('trainingImpact.filters.allYears') : y}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="text-xs font-bold text-bat-muted">
                  {t('trainingImpact.filters.category')}
                  <select
                    className="ms-2 rounded-lg border border-bat-border bg-white px-2 py-1.5 text-sm text-bat-ink"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                  >
                    <option value="all">{t('trainingImpact.filters.allCategories')}</option>
                    <option value="field_training">{t('trainingImpact.filters.fieldTraining')}</option>
                    <option value="btec_it">BTEC IT</option>
                    <option value="btec_business">BTEC Business</option>
                  </select>
                </label>
                <label className="text-xs font-bold text-bat-muted">
                  {t('trainingImpact.filters.university')}
                  <select
                    className="ms-2 max-w-[12rem] rounded-lg border border-bat-border bg-white px-2 py-1.5 text-sm text-bat-ink"
                    value={uniFilter}
                    onChange={(e) => setUniFilter(e.target.value)}
                  >
                    <option value="all">{t('trainingImpact.filters.allUniversities')}</option>
                    {universities.map((u) => (
                      <option key={u.id} value={u.id}>
                        {isArabic ? u.nameAr : u.nameEn || u.nameAr}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            </div>

            {unavailable ? (
              <p className="mt-6 text-sm font-semibold text-red-800" role="alert">
                {t('trainingImpact.loadError', {
                  defaultValue: 'تعذر تحميل سجل الإنجازات التدريبية حاليًا. حاول تحديث الصفحة.',
                })}
              </p>
            ) : filteredUnis.length === 0 ? (
              <p className="mt-6 text-sm text-bat-muted">{t('trainingImpact.emptyUniversities')}</p>
            ) : (
              <ul className="mt-6 m-0 grid list-none gap-4 p-0 lg:grid-cols-2">
                {filteredUnis.map((uni) => {
                  const logo = enrichLogo(uni);
                  const pct = Math.round((uni.totalTrainees / maxTrainees) * 100);
                  return (
                    <li key={uni.id}>
                      <Link
                        to={`${ACHIEVEMENTS_PATH}/universities/${uni.id}`}
                        className="block rounded-2xl border border-bat-border/80 bg-white/95 p-4 transition hover:border-bat-accent/50 sm:p-5"
                      >
                        <div className="flex gap-4">
                          <UniversityLogoMark uni={uni} src={logo} alt="" size="sm" fallbackLabel="UNI" />
                          <div className="min-w-0 flex-1">
                            <h4 className="text-base font-extrabold text-bat-ink">
                              {isArabic ? uni.nameAr : uni.nameEn || uni.nameAr}
                            </h4>
                            <p className="text-xs text-bat-muted" lang={isArabic ? 'en' : 'ar'}>
                              {isArabic ? uni.nameEn : uni.nameAr}
                            </p>
                            <div className="mt-3 grid grid-cols-2 gap-2 text-xs sm:grid-cols-4">
                              <span>
                                <strong className="block text-sm tabular-nums text-bat-primary">
                                  {uni.totalTrainees.toLocaleString()}
                                </strong>
                                {t('trainingImpact.uni.total')}
                              </span>
                              <span>
                                <strong className="block text-sm tabular-nums text-bat-primary">
                                  {uni.activeTrainees.toLocaleString()}
                                </strong>
                                {t('trainingImpact.uni.active')}
                              </span>
                              <span>
                                <strong className="block text-sm tabular-nums text-bat-primary">
                                  {uni.completedTrainees.toLocaleString()}
                                </strong>
                                {t('trainingImpact.uni.completed')}
                              </span>
                              <span>
                                <strong className="block text-sm tabular-nums text-bat-primary">
                                  {uni.issuedLetters.toLocaleString()}
                                </strong>
                                {t('trainingImpact.uni.letters')}
                              </span>
                            </div>
                            <div
                              className="mt-3 h-2 overflow-hidden rounded-full bg-bat-surface-light"
                              role="img"
                              aria-label={`${pct}%`}
                            >
                              <div
                                className="h-full rounded-full bg-gradient-to-r from-bat-primary to-bat-accent"
                                style={{ width: `${pct}%` }}
                              />
                            </div>
                            <p className="mt-2 text-[0.6875rem] text-bat-muted">
                              {t('trainingImpact.uni.hours', {
                                hours: uni.completedHours.toLocaleString(),
                              })}
                            </p>
                          </div>
                        </div>
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        ) : null}

        {visibility.historicalSeparate !== false && historical?.records?.length ? (
          <div className="mt-10 rounded-3xl border border-bat-accent/40 bg-bat-accent-soft/40 p-5 sm:p-6">
            <h3 className="text-lg font-extrabold text-bat-primary">{t('trainingImpact.historical.title')}</h3>
            <p className="mt-1 text-sm text-bat-muted">{t('trainingImpact.historical.subtitle')}</p>
            <ul className="mt-4 m-0 grid list-none gap-3 p-0 md:grid-cols-2">
              {historical.records
                .filter((r) => (year === 'all' ? true : String(r.year) === year))
                .filter((r) => (category === 'all' ? true : r.category === category))
                .slice(0, 8)
                .map((rec) => (
                  <li key={rec.id} className="rounded-xl border border-bat-border/60 bg-white p-4">
                    <p className="text-xs font-bold text-bat-accent-hover">{rec.year}</p>
                    <p className="mt-1 font-extrabold text-bat-ink">
                      {isArabic ? rec.institutionNameAr : rec.institutionNameEn}
                    </p>
                    <p className="text-sm text-bat-muted">
                      {isArabic ? rec.programNameAr : rec.programNameEn}
                    </p>
                    <p className="mt-2 text-xs text-bat-text">
                      {t('trainingImpact.historical.counts', {
                        trainees: rec.trainees,
                        completed: rec.completedTrainees,
                        letters: rec.lettersIssued,
                      })}
                    </p>
                    <p className="mt-1 text-[0.6875rem] text-bat-muted">
                      {t('trainingImpact.historical.scope')}: {rec.countingScope}
                    </p>
                  </li>
                ))}
            </ul>
          </div>
        ) : null}

        <div className="mt-8 flex justify-center">
          <Link
            to={ACHIEVEMENTS_PATH}
            className="inline-flex items-center gap-2 rounded-full bg-bat-primary px-5 py-2.5 text-sm font-bold text-white transition hover:bg-bat-primary/90"
          >
            {t('trainingImpact.viewAll')}
            <Arrow aria-hidden size={16} />
          </Link>
        </div>

        <p className="mx-auto mt-5 max-w-3xl text-center text-xs text-bat-muted">
          {t('trainingImpact.footnote')}
        </p>
      </LandingSectionContent>
    </LandingSection>
  );
}

/** Keep legacy export name for Home.jsx catalog compatibility. */
export { TrainingImpactRecordSection as AchievementsSection };
