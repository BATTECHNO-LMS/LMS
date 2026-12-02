import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { FiAward, FiBookOpen, FiAlertCircle, FiExternalLink } from 'react-icons/fi';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';

const BATTECHNO_URL = 'https://battechno.com';

const CARDS = [
  { key: 'platform', Icon: FiAward },
  { key: 'prep', Icon: FiBookOpen },
  { key: 'boundary', Icon: FiAlertCircle },
];

export function CertificationsSection() {
  const { t } = useTranslation('landing');
  const { staggerContainer, staggerItem } = useLandingMotion();

  return (
    <LandingSection variant="features" id="certifications" compact>
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('certifications.eyebrow')}
          title={t('certifications.title')}
          subtitle={t('certifications.subtitle')}
          wide
        />

        <div className="landing-after-header overflow-hidden rounded-3xl bg-bat-primary text-white shadow-[0_24px_60px_-30px_rgba(19,45,74,0.65)]">
          <div className="grid gap-6 p-6 sm:p-8 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)] lg:items-center">
            <div>
              <span className="inline-flex items-center rounded-full border border-bat-accent/60 bg-bat-accent/15 px-3 py-1 text-xs font-bold tracking-wide text-bat-accent">
                {t('certifications.certiport.badge')}
              </span>
              <h3 className="mt-3 text-2xl font-extrabold sm:text-3xl">{t('certifications.certiport.title')}</h3>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-white/85 sm:text-base">
                {t('certifications.certiport.body')}
              </p>
            </div>
            <div className="lg:justify-self-end">
              <a
                href={BATTECHNO_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex min-h-[3rem] items-center gap-2 rounded-xl border border-bat-accent bg-bat-accent px-6 text-sm font-bold text-bat-primary-dark transition hover:bg-bat-accent-hover focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
              >
                {t('certifications.link')}
                <FiExternalLink aria-hidden size={15} />
              </a>
            </div>
          </div>
        </div>

        <motion.ul
          variants={staggerContainer(MOTION_STAGGER.tight, 0.06)}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT_CARD}
          className="m-0 mt-6 grid list-none gap-4 p-0 md:grid-cols-3"
        >
          {CARDS.map(({ key, Icon }) => (
            <motion.li
              key={key}
              variants={staggerItem(14)}
              className="rounded-2xl border border-bat-border/80 bg-white/90 p-5"
            >
              <span className="inline-flex h-10 w-10 items-center justify-center rounded-xl bg-bat-accent-soft text-bat-accent-hover">
                <Icon size={18} aria-hidden />
              </span>
              <h4 className="mt-3 text-base font-extrabold text-bat-ink">{t(`certifications.cards.${key}.title`)}</h4>
              <p className="mt-1.5 text-sm leading-relaxed text-bat-muted">{t(`certifications.cards.${key}.desc`)}</p>
            </motion.li>
          ))}
        </motion.ul>
      </LandingSectionContent>
    </LandingSection>
  );
}
