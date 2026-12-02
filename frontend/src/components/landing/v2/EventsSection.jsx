import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { FiArrowLeft, FiArrowRight, FiMapPin } from 'react-icons/fi';
import { useLocale } from '../../../features/locale/index.js';
import { getRecentEvents, getUpcomingEvents } from '../../../features/homepage/events.register.js';
import { EVENTS_PATH } from '../../../constants/publicRoutes.js';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';
import { formatPressDate } from './formatPressDate.js';

function EventCard({ event, isArabic, t, variants }) {
  return (
    <motion.li variants={variants}>
      <Link
        to={`${EVENTS_PATH}/${event.id}`}
        className="block h-full rounded-2xl border border-bat-border/80 bg-white/95 p-4 transition hover:border-bat-accent/50 sm:p-5"
      >
        <p className="text-[0.6875rem] font-bold uppercase tracking-wide text-bat-accent-hover">
          {t(`events.categories.${event.category}`)}
        </p>
        <h3 className="mt-1 text-lg font-extrabold leading-snug text-bat-ink">
          {isArabic ? event.titleAr : event.titleEn}
        </h3>
        <p className="mt-2 text-sm leading-relaxed text-bat-muted">
          {isArabic ? event.summaryAr : event.summaryEn}
        </p>
        <div className="mt-3 flex flex-wrap gap-3 text-xs font-semibold text-bat-text">
          {event.date ? <time dateTime={event.date}>{formatPressDate(event.date, isArabic)}</time> : null}
          {(event.locationAr || event.locationEn) && (
            <span className="inline-flex items-center gap-1">
              <FiMapPin aria-hidden size={12} />
              {isArabic ? event.locationAr : event.locationEn}
            </span>
          )}
        </div>
      </Link>
    </motion.li>
  );
}

export function EventsSection() {
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const { staggerContainer, staggerItem } = useLandingMotion();
  const Arrow = isArabic ? FiArrowLeft : FiArrowRight;
  const recent = getRecentEvents(4);
  const upcoming = getUpcomingEvents(4);

  return (
    <LandingSection variant="journey" id="events" compact>
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('events.eyebrow')}
          title={t('events.title')}
          subtitle={t('events.subtitle')}
          wide
        />

        {upcoming.length > 0 ? (
          <div className="landing-after-header">
            <h3 className="text-sm font-extrabold text-bat-primary">{t('events.upcoming')}</h3>
            <motion.ul
              variants={staggerContainer(MOTION_STAGGER.tight, 0.05)}
              initial="hidden"
              whileInView="show"
              viewport={VIEWPORT_CARD}
              className="mt-3 m-0 grid list-none gap-4 p-0 md:grid-cols-2"
            >
              {upcoming.map((event) => (
                <EventCard key={event.id} event={event} isArabic={isArabic} t={t} variants={staggerItem(12)} />
              ))}
            </motion.ul>
          </div>
        ) : null}

        <div className={upcoming.length ? 'mt-8' : 'landing-after-header'}>
          <h3 className="text-sm font-extrabold text-bat-primary">{t('events.recent')}</h3>
          <motion.ul
            variants={staggerContainer(MOTION_STAGGER.tight, 0.05)}
            initial="hidden"
            whileInView="show"
            viewport={VIEWPORT_CARD}
            className="mt-3 m-0 grid list-none gap-4 p-0 md:grid-cols-2"
          >
            {recent.map((event) => (
              <EventCard key={event.id} event={event} isArabic={isArabic} t={t} variants={staggerItem(12)} />
            ))}
          </motion.ul>
        </div>

        <div className="mt-6 flex justify-center">
          <Link
            to={EVENTS_PATH}
            className="inline-flex items-center gap-2 rounded-full border border-bat-border bg-white px-5 py-2.5 text-sm font-bold text-bat-primary transition hover:border-bat-accent"
          >
            {t('events.viewAll')}
            <Arrow aria-hidden size={16} />
          </Link>
        </div>
      </LandingSectionContent>
    </LandingSection>
  );
}
