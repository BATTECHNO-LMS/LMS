import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { FiExternalLink, FiCalendar } from 'react-icons/fi';
import { useLocale } from '../../../features/locale/index.js';
import {
  FT_CONF_PARTNERS,
  FT_CONF_PARTNER_COUNT,
  COLLABORATION_PARTNERS,
  MINISTRY_PARTNERS,
  STRATEGIC_PARTNERS,
} from '../../../features/homepage/academicPartners.register.js';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';
import { PartnerMark, usePartnerText } from './PartnerMark.jsx';
import { formatPressDate } from './formatPressDate.js';

/** Field-training partner: logo wall tile (name plate when no approved logo yet). */
function FieldTrainingPartnerTile({ partner }) {
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const text = usePartnerText();
  const name = text.name(partner);

  return (
    <article className="flex h-full flex-col rounded-2xl border border-bat-border/80 bg-white/95 p-4 shadow-[0_10px_32px_-20px_rgba(19,45,74,0.28)] sm:p-5">
      <PartnerMark partner={partner} />

      <h4 className="mt-4 text-lg font-extrabold leading-snug text-bat-ink">{name}</h4>
      <p className="text-xs font-semibold text-bat-muted" lang={isArabic ? 'en' : 'ar'}>
        {text.altName(partner)}
      </p>

      <span className="mt-3 inline-flex w-fit items-center rounded-full border border-bat-accent/60 bg-bat-accent-soft px-2.5 py-1 text-[0.6875rem] font-bold leading-tight text-bat-primary">
        {t(`academicPartners.categories.${partner.category}`)}
      </span>

      {partner.programs.length > 0 ? (
        <ul className="mt-3 flex flex-wrap gap-1.5">
          {partner.programs.map((program) => (
            <li
              key={program}
              className="rounded-md bg-bat-surface-light px-2 py-0.5 text-[0.6875rem] font-semibold text-bat-primary"
            >
              {t(`academicPartners.programs.${program}`)}
            </li>
          ))}
        </ul>
      ) : null}

      <div className="mt-auto flex flex-col gap-1.5 pt-4 text-xs text-bat-muted">
        {partner.agreementDatePublic ? (
          <p className="inline-flex items-center gap-1.5 font-semibold text-bat-text">
            <FiCalendar aria-hidden size={13} />
            {t('academicPartners.agreementDate', {
              date: formatPressDate(partner.agreementDatePublic, isArabic),
            })}
          </p>
        ) : null}
        {partner.website ? (
          <a
            href={partner.website}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={t('academicPartners.visitWebsite', { name })}
            className="inline-flex w-fit items-center gap-1 font-semibold text-bat-primary hover:underline"
          >
            {partner.website.replace(/^https?:\/\/(www\.)?/, '')}
            <FiExternalLink aria-hidden size={12} />
          </a>
        ) : null}
      </div>
    </article>
  );
}

/** Compact row item for collaboration / ministry partners. */
function CompactPartner({ partner }) {
  const { t } = useTranslation('landing');
  const text = usePartnerText();
  const name = text.name(partner);

  return (
    <li className="flex items-center gap-3 rounded-xl border border-bat-border/70 bg-white/80 p-3">
      <div className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-bat-border/60 bg-white p-1.5">
        {partner.logoImport ? (
          <img
            src={partner.logoImport}
            alt={name}
            width={56}
            height={56}
            loading="lazy"
            decoding="async"
            className="max-h-full max-w-full object-contain"
          />
        ) : (
          <span className="text-sm font-extrabold text-bat-primary" aria-hidden>
            {text.initials(partner)}
          </span>
        )}
      </div>
      <div className="min-w-0">
        <p className="text-sm font-bold leading-snug text-bat-ink">{name}</p>
        <p className="mt-0.5 text-[0.6875rem] font-semibold leading-snug text-bat-muted">
          {t(`academicPartners.categories.${partner.category}`)}
        </p>
      </div>
    </li>
  );
}

export function AcademicPartnersSection() {
  const { t } = useTranslation('landing');
  const { staggerContainer, staggerItem } = useLandingMotion();
  const text = usePartnerText();

  return (
    <LandingSection variant="partners" id="partners">
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('academicPartners.eyebrow')}
          title={t('academicPartners.title')}
          subtitle={t('academicPartners.subtitle')}
          wide
        />

        {/* 1 — Confirmed field training partners (logo wall) */}
        <div className="landing-after-header">
          <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
            <div>
              <h3 className="text-xl font-extrabold text-bat-ink">{t('academicPartners.ft.title')}</h3>
              <p className="mt-1 text-sm text-bat-muted">{t('academicPartners.ft.subtitle')}</p>
            </div>
            <span
              className="inline-flex h-11 min-w-11 items-center justify-center rounded-full bg-bat-primary px-4 text-lg font-extrabold text-white tabular-nums"
              aria-hidden
            >
              {FT_CONF_PARTNER_COUNT}
            </span>
          </div>

          <motion.ul
            variants={staggerContainer(MOTION_STAGGER.tight, 0.06)}
            initial="hidden"
            whileInView="show"
            viewport={VIEWPORT_CARD}
            className="grid list-none gap-4 p-0 sm:grid-cols-2 xl:grid-cols-4"
          >
            {FT_CONF_PARTNERS.map((partner) => (
              <motion.li key={partner.id} variants={staggerItem(16)} className="flex">
                <FieldTrainingPartnerTile partner={partner} />
              </motion.li>
            ))}
          </motion.ul>
        </div>

        {/* 2 — Collaboration, ministry, strategic */}
        <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,1fr)]">
          <div>
            <h3 className="text-lg font-extrabold text-bat-ink">{t('academicPartners.collab.title')}</h3>
            <p className="mt-1 text-sm text-bat-muted">{t('academicPartners.collab.subtitle')}</p>
            <ul className="mt-4 grid list-none gap-3 p-0 sm:grid-cols-2">
              {COLLABORATION_PARTNERS.map((partner) => (
                <CompactPartner key={partner.id} partner={partner} />
              ))}
            </ul>
            <p className="mt-3 text-xs leading-relaxed text-bat-muted">{t('academicPartners.collab.note')}</p>
          </div>

          <div className="flex flex-col gap-6">
            <div>
              <h3 className="text-lg font-extrabold text-bat-ink">{t('academicPartners.ministry.title')}</h3>
              <ul className="mt-4 grid list-none gap-3 p-0">
                {MINISTRY_PARTNERS.map((partner) => (
                  <CompactPartner key={partner.id} partner={partner} />
                ))}
              </ul>
            </div>

            {STRATEGIC_PARTNERS.map((partner) => (
              <div
                key={partner.id}
                className="rounded-2xl border border-bat-accent/50 bg-gradient-to-br from-bat-accent-soft/70 to-white p-4"
              >
                <p className="text-[0.6875rem] font-bold uppercase tracking-[0.16em] text-bat-accent-hover">
                  {t('academicPartners.strategic.title')}
                </p>
                <p className="mt-1.5 text-lg font-extrabold text-bat-ink">{text.name(partner)}</p>
                <p className="mt-1 text-xs font-semibold text-bat-muted">{text.altName(partner)}</p>
                <p className="mt-2 text-sm leading-relaxed text-bat-muted">
                  {t('academicPartners.strategic.subtitle')}
                </p>
              </div>
            ))}
          </div>
        </div>
      </LandingSectionContent>
    </LandingSection>
  );
}
