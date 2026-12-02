import { useTranslation } from 'react-i18next';
import { useLocale } from '../features/locale/index.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { LandingStatsProvider } from '../features/landing/LandingStatsContext.jsx';
import { useHomepageCms } from '../features/homepage/useHomepageCms.js';
import { HeroFloatingNav } from '../components/landing/hero/HeroFloatingNav.jsx';
import { HomeHero } from '../components/landing/HomeHero.jsx';
import { SectionTransition } from '../components/landing/SectionTransition.jsx';
import { HomeFooter } from '../components/landing/HomeFooter.jsx';
import {
  ImpactStatsSection,
  ActiveUniversitiesSection,
  AcademicPartnersSection,
  AgreementsSection,
  EventsSection,
  TrainingPathwaysSection,
  FieldTrainingExperienceSection,
  BtecAppliedSection,
  MicroCredentialsSection,
  AcademicNewsSection,
  AchievementsSection,
  PhotoGallerySection,
  PartnershipCtaSection,
  FaqSection,
} from '../components/landing/v2/index.js';
import '../landing-tailwind.css';
import '../landing-backgrounds.css';
import '../phone-device.css';

function SectionBlock({ show, children, transition }) {
  if (!show) return null;
  return (
    <>
      {children}
      {transition ? <SectionTransition variant={transition === true ? undefined : transition} /> : null}
    </>
  );
}

/**
 * Homepage 2.0 — revised content architecture (docs/homepage-v2/12).
 */
export function Home() {
  const { t, i18n } = useTranslation('landing');
  const { dir } = useLocale();
  const { isVisible } = useHomepageCms();
  useDocumentTitle(t('brand'));

  return (
    <LandingStatsProvider>
      <div id="battechno-landing" dir={dir} lang={i18n.language}>
        <div className="min-h-screen bg-bat-bg text-bat-ink">
          <a
            href="#main"
            className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-[100] focus:rounded-lg focus:bg-bat-accent focus:px-3 focus:py-2 focus:text-bat-primary"
          >
            {t('a11y.skipToMain')}
          </a>

          <HeroFloatingNav />

          <div id="main" tabIndex={-1} className="overflow-x-hidden">
            <SectionBlock show={isVisible('hero')} transition="from-hero">
              <HomeHero />
            </SectionBlock>
            <SectionBlock show={isVisible('impact')} transition>
              <ImpactStatsSection />
            </SectionBlock>
            <SectionBlock show={isVisible('active-universities')} transition="to-warm">
              <ActiveUniversitiesSection />
            </SectionBlock>
            <SectionBlock show={isVisible('partners')} transition>
              <AcademicPartnersSection />
            </SectionBlock>
            <SectionBlock show={isVisible('agreements')} transition>
              <AgreementsSection />
            </SectionBlock>
            <SectionBlock show={isVisible('events')} transition="to-warm">
              <EventsSection />
            </SectionBlock>
            <SectionBlock show={isVisible('pathways')} transition>
              <TrainingPathwaysSection />
              <SectionTransition />
              <FieldTrainingExperienceSection />
            </SectionBlock>
            <SectionBlock show={isVisible('btec')} transition>
              <BtecAppliedSection />
            </SectionBlock>
            <SectionBlock show={isVisible('micro-credentials')} transition="to-warm">
              <MicroCredentialsSection />
            </SectionBlock>
            <SectionBlock show={isVisible('news')} transition>
              <AcademicNewsSection />
            </SectionBlock>
            <SectionBlock show={isVisible('achievements')} transition>
              <AchievementsSection />
            </SectionBlock>
            <SectionBlock show={isVisible('gallery')} transition="to-warm">
              <PhotoGallerySection />
            </SectionBlock>
            <SectionBlock show={isVisible('partnership-cta')} transition>
              <PartnershipCtaSection />
            </SectionBlock>
            <SectionBlock show={isVisible('faq')} transition="to-surface">
              <FaqSection />
            </SectionBlock>
            {isVisible('footer') ? <HomeFooter /> : null}
          </div>
        </div>
      </div>
    </LandingStatsProvider>
  );
}
