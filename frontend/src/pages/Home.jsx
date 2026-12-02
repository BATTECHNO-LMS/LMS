import { useTranslation } from 'react-i18next';
import { useLocale } from '../features/locale/index.js';
import { useDocumentTitle } from '../hooks/useDocumentTitle.js';
import { LandingStatsProvider } from '../features/landing/LandingStatsContext.jsx';
import { HeroFloatingNav } from '../components/landing/hero/HeroFloatingNav.jsx';
import { HomeHero } from '../components/landing/HomeHero.jsx';
import { EntryPortalsSection } from '../components/landing/EntryPortalsSection.jsx';
import { SectionTransition } from '../components/landing/SectionTransition.jsx';
import { HomeFooter } from '../components/landing/HomeFooter.jsx';
import {
  ImpactStatsSection,
  AcademicPartnersSection,
  TrainingPathwaysSection,
  FieldTrainingExperienceSection,
  BtecAppliedSection,
  MicroCredentialsSection,
  CertificationsSection,
  StudentJourneySection,
  PlatformCapabilitiesSection,
  SolutionsSection,
  EcosystemSection,
  Empowerment100kSection,
  AcademicNewsSection,
  PartnershipCtaSection,
  FaqSection,
} from '../components/landing/v2/index.js';
import '../landing-tailwind.css';
import '../landing-backgrounds.css';
import '../phone-device.css';

export function Home() {
  const { t, i18n } = useTranslation('landing');
  const { dir } = useLocale();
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
          <HomeHero />
          <SectionTransition variant="from-hero" />
          <ImpactStatsSection />
          <SectionTransition />
          <EntryPortalsSection />
          <SectionTransition variant="to-warm" />
          <AcademicPartnersSection />
          <SectionTransition />
          <TrainingPathwaysSection />
          <SectionTransition />
          <FieldTrainingExperienceSection />
          <SectionTransition />
          <BtecAppliedSection />
          <SectionTransition />
          <MicroCredentialsSection />
          <SectionTransition variant="to-warm" />
          <CertificationsSection />
          <SectionTransition />
          <StudentJourneySection />
          <SectionTransition />
          <PlatformCapabilitiesSection />
          <SectionTransition />
          <SolutionsSection />
          <SectionTransition variant="to-warm" />
          <EcosystemSection />
          <SectionTransition />
          <Empowerment100kSection />
          <SectionTransition />
          <AcademicNewsSection />
          <SectionTransition variant="to-warm" />
          <PartnershipCtaSection />
          <SectionTransition />
          <FaqSection />
          <SectionTransition variant="to-surface" />
          <HomeFooter />
        </div>
      </div>
    </div>
    </LandingStatsProvider>
  );
}
