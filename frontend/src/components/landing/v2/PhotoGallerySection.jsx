import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { FiX } from 'react-icons/fi';
import { useLocale } from '../../../features/locale/index.js';
import { getPublishedGallery } from '../../../features/homepage/gallery.register.js';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import {
  useLandingMotion,
  LandingSectionHeader,
  MOTION_STAGGER,
  VIEWPORT_CARD,
} from '../motion/index.js';

export function PhotoGallerySection() {
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const { staggerContainer, staggerItem } = useLandingMotion();
  const items = getPublishedGallery();
  const [activeId, setActiveId] = useState(null);
  const titleId = useId();
  const active = items.find((i) => i.id === activeId) || null;

  return (
    <LandingSection variant="features" id="gallery" compact>
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('gallery.eyebrow')}
          title={t('gallery.title')}
          subtitle={t('gallery.subtitle')}
          wide
        />

        <motion.ul
          variants={staggerContainer(MOTION_STAGGER.tight, 0.05)}
          initial="hidden"
          whileInView="show"
          viewport={VIEWPORT_CARD}
          className="landing-after-header m-0 grid list-none gap-3 p-0 sm:grid-cols-2 lg:grid-cols-3"
        >
          {items.map((item) => (
            <motion.li key={item.id} variants={staggerItem(10)}>
              <button
                type="button"
                onClick={() => setActiveId(item.id)}
                className="group block w-full overflow-hidden rounded-2xl border border-bat-border/70 bg-bat-surface-light text-start focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bat-accent"
              >
                <img
                  src={item.imageImport}
                  alt={isArabic ? item.altAr : item.altEn}
                  className="aspect-[4/3] w-full object-cover transition duration-500 group-hover:scale-[1.03]"
                  loading="lazy"
                />
                <span className="block px-3 py-2 text-xs font-bold text-bat-ink">
                  {isArabic ? item.titleAr : item.titleEn}
                </span>
              </button>
            </motion.li>
          ))}
        </motion.ul>

        <p className="mx-auto mt-4 max-w-2xl text-center text-xs text-bat-muted">{t('gallery.footnote')}</p>
      </LandingSectionContent>

      <AnimatePresence>
        {active ? (
          <motion.div
            className="fixed inset-0 z-[80] flex items-center justify-center bg-bat-primary/80 p-4 backdrop-blur-sm"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            onClick={() => setActiveId(null)}
          >
            <motion.div
              className="relative max-h-[90vh] w-full max-w-3xl overflow-auto rounded-2xl bg-white p-3 shadow-2xl"
              initial={{ y: 24, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 16, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
            >
              <button
                type="button"
                className="absolute end-3 top-3 z-10 rounded-full bg-white/90 p-2 text-bat-ink shadow"
                onClick={() => setActiveId(null)}
                aria-label={t('gallery.close')}
              >
                <FiX size={18} />
              </button>
              <img
                src={active.imageImport}
                alt={isArabic ? active.altAr : active.altEn}
                className="w-full rounded-xl object-contain"
              />
              <h3 id={titleId} className="mt-3 px-1 text-base font-extrabold text-bat-ink">
                {isArabic ? active.titleAr : active.titleEn}
              </h3>
              <p className="px-1 pb-1 text-xs text-bat-muted">{t(`gallery.categories.${active.category}`)}</p>
            </motion.div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </LandingSection>
  );
}
