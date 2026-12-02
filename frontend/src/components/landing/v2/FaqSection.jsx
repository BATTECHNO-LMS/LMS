import { useId, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiPlus, FiMinus } from 'react-icons/fi';
import { LandingSection, LandingSectionContent } from '../LandingSection.jsx';
import { LandingSectionHeader } from '../motion/index.js';

const FAQ_KEYS = ['btec', 'microCredential', 'certiport', 'fieldTraining', 'partners', 'stats', 'initiative'];

/** Accessible accordion: native buttons, aria-expanded / aria-controls, region panels. */
export function FaqSection() {
  const { t } = useTranslation('landing');
  const baseId = useId();
  const [openKey, setOpenKey] = useState(null);

  return (
    <LandingSection variant="trust" id="faq" compact>
      <LandingSectionContent>
        <LandingSectionHeader
          eyebrow={t('faq.eyebrow')}
          title={t('faq.title')}
          subtitle={t('faq.subtitle')}
        />

        <div className="landing-after-header mx-auto max-w-3xl divide-y divide-bat-border/80 overflow-hidden rounded-2xl border border-bat-border/80 bg-white/95">
          {FAQ_KEYS.map((key) => {
            const isOpen = openKey === key;
            const buttonId = `${baseId}-${key}-btn`;
            const panelId = `${baseId}-${key}-panel`;
            return (
              <div key={key}>
                <h3 className="m-0">
                  <button
                    type="button"
                    id={buttonId}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() => setOpenKey(isOpen ? null : key)}
                    className="flex min-h-[3.5rem] w-full items-center justify-between gap-4 px-4 py-3 text-start text-base font-bold text-bat-ink transition hover:bg-bat-accent-soft/40 focus-visible:outline focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-bat-accent sm:px-5"
                  >
                    <span>{t(`faq.items.${key}.q`)}</span>
                    <span className="shrink-0 text-bat-accent-hover" aria-hidden>
                      {isOpen ? <FiMinus size={18} /> : <FiPlus size={18} />}
                    </span>
                  </button>
                </h3>
                <div
                  id={panelId}
                  role="region"
                  aria-labelledby={buttonId}
                  hidden={!isOpen}
                  className="px-4 pb-4 text-sm leading-relaxed text-bat-muted sm:px-5 sm:text-base"
                >
                  {t(`faq.items.${key}.a`)}
                </div>
              </div>
            );
          })}
        </div>
      </LandingSectionContent>
    </LandingSection>
  );
}
