import { useTranslation } from 'react-i18next';
import { motion } from 'framer-motion';
import { FiExternalLink } from 'react-icons/fi';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';
// Optimized 480px WebP derivatives of the 4k PNG originals in the same folder.
// TODO(assets): keep the `*-4k.png` masters out of the app bundle; only these `-sm.webp` files are imported.
import eprojectoLogo from '../../../assets/ecosystem/eprojecto-sm.webp';
import studyzhouseLogo from '../../../assets/ecosystem/studyzhouse-sm.webp';
import bildazoLogo from '../../../assets/ecosystem/bildazo-sm.webp';
import orderzhouseLogo from '../../../assets/ecosystem/orderzhouse-sm.webp';
import gigzhouseLogo from '../../../assets/ecosystem/gigzhouse-sm.webp';

const BATTECHNO_URL = 'https://battechno.com';

/** Names are brand names (not translated). Roles come from i18n and stay generic where unverified. */
const PLATFORMS = [
  { id: 'eprojecto', name: 'EPROJECTO', logo: eprojectoLogo, current: true },
  { id: 'studyzhouse', name: 'STUDYZHOUSE', logo: studyzhouseLogo },
  { id: 'bildazo', name: 'BILDAZO', logo: bildazoLogo },
  { id: 'orderzhouse', name: 'ORDERZHOUSE', logo: orderzhouseLogo },
  { id: 'gigzhouse', name: 'GIGZHOUSE', logo: gigzhouseLogo },
];

export function EcosystemSection() {
  const { t } = useTranslation('landing');
  const { staggerContainer, staggerItem } = useLandingMotion();

  return (
    <LandingSection variant="partners" id="ecosystem" compact>
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('ecosystem.eyebrow')}
          title={t('ecosystem.title')}
          subtitle={t('ecosystem.subtitle')}
          wide
        />

        <motion.ul
          variants={staggerContainer(MOTION_STAGGER.tight, 0.06)}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT_CARD}
          className="landing-after-header m-0 grid list-none gap-4 p-0 sm:grid-cols-2 lg:grid-cols-5"
        >
          {PLATFORMS.map(({ id, name, logo, current }) => (
            <motion.li
              key={id}
              variants={staggerItem(14)}
              className={`flex flex-col rounded-2xl border p-4 ${
                current
                  ? 'border-bat-accent bg-bat-accent-soft/60 shadow-[0_14px_36px_-24px_rgba(19,45,74,0.4)]'
                  : 'border-bat-border/80 bg-white/90'
              }`}
            >
              <div className="flex h-14 items-center">
                <img
                  src={logo}
                  alt={name}
                  loading="lazy"
                  decoding="async"
                  className="max-h-12 w-auto max-w-full object-contain"
                />
              </div>
              <p className="mt-3 text-sm leading-relaxed text-bat-muted">{t(`ecosystem.platforms.${id}`)}</p>
              {current ? (
                <span className="mt-3 inline-flex w-fit rounded-full bg-bat-primary px-2.5 py-1 text-[0.6875rem] font-bold text-white">
                  {t('ecosystem.current')}
                </span>
              ) : null}
            </motion.li>
          ))}
        </motion.ul>

        <p className="mx-auto mt-5 max-w-3xl text-center text-xs leading-relaxed text-bat-muted sm:text-[0.8125rem]">
          {t('ecosystem.disclaimer')}
        </p>
        <p className="mt-3 text-center">
          <a
            href={BATTECHNO_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 text-sm font-bold text-bat-primary hover:underline"
          >
            {t('ecosystem.visit')}
            <FiExternalLink aria-hidden size={14} />
          </a>
        </p>
      </LandingSectionContent>
    </LandingSection>
  );
}
