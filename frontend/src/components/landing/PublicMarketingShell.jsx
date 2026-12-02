import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { useLocale } from '../../features/locale/index.js';
import { useDocumentTitle } from '../../hooks/useDocumentTitle.js';
import { HeroFloatingNav } from './hero/HeroFloatingNav.jsx';
import { HomeFooter } from './HomeFooter.jsx';
import '../../landing-tailwind.css';
import '../../landing-backgrounds.css';

/**
 * Shared chrome for public marketing archives (agreements / events / news).
 */
export function PublicMarketingShell({ title, children }) {
  const { t, i18n } = useTranslation('landing');
  const { dir } = useLocale();
  useDocumentTitle(title ? `${title} · ${t('brand')}` : t('brand'));

  return (
    <div id="battechno-landing" dir={dir} lang={i18n.language}>
      <div className="min-h-screen bg-bat-bg text-bat-ink">
        <HeroFloatingNav />
        <main id="main" tabIndex={-1} className="landing-container px-[var(--landing-container-pad)] py-10 sm:py-14">
          <p className="mb-6 text-sm font-semibold">
            <Link to="/" className="text-bat-primary hover:underline">
              {t('header.navHome')}
            </Link>
          </p>
          {children}
        </main>
        <HomeFooter />
      </div>
    </div>
  );
}
