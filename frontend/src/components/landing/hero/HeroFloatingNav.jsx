import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { motion, AnimatePresence } from 'framer-motion';
import { FiMenu, FiX } from 'react-icons/fi';
import { useLocale } from '../../../features/locale/index.js';
import { BrandLogo } from '../../common/BrandLogo.jsx';
import { PortalLoginMenu } from '../../portal/PortalLoginMenu.jsx';
import { PORTAL_ENTRIES, PORTAL_SELECTION_PATH } from '../../../constants/portalConfig.js';
import { INTERNSHIP_JOURNEY_PATH, TRAINING_APPLICATION_PATH } from '../../../constants/publicRoutes.js';

const NAV_LINKS = [
  { href: '#impact', key: 'header.navImpact' },
  { href: '#active-universities', key: 'header.navActiveUniversities' },
  { href: '#partners', key: 'header.navPartners' },
  { href: '#agreements', key: 'header.navAgreements' },
  { href: '#events', key: 'header.navEvents' },
  { href: '#news', key: 'header.navNews' },
  { href: '#achievements', key: 'header.navAchievements' },
];

/**
 * Floating pill navbar — reference-inspired, eprojecto theme.
 */
export function HeroFloatingNav() {
  const { t } = useTranslation('landing');
  const { isArabic, setLocale } = useLocale();
  const [open, setOpen] = useState(false);
  const nextLocale = isArabic ? 'en' : 'ar';
  const close = () => setOpen(false);

  const linkClass =
    'whitespace-nowrap rounded-lg px-2 py-1.5 text-xs font-semibold text-bat-text transition hover:bg-bat-accent-soft/50 hover:text-bat-primary sm:px-2.5 sm:text-[0.8125rem]';
  const activeLinkClass = 'bg-bat-accent-soft/50 text-bat-primary';
  const mobileLinkClass =
    'rounded-lg px-3 py-2.5 text-sm font-semibold text-bat-text hover:bg-bat-accent-soft/40';

  return (
    <header className="hero-floating-nav sticky top-0 z-50 w-full px-[var(--landing-container-pad)] pt-4 pb-2 sm:pt-5 sm:pb-2.5">
      <div className="mx-auto w-full max-w-7xl">
        <div className="hero-floating-nav__bar hero-floating-nav__bar--desktop hidden xl:flex items-center gap-3 px-3 py-2 sm:gap-4 sm:px-4 sm:py-2.5">
        <span className="hero-floating-nav__wave" aria-hidden />
        <span className="hero-floating-nav__glow" aria-hidden />
        <span className="hero-floating-nav__wave-edge" aria-hidden />
        <div className="hero-floating-nav__inner flex min-w-0 flex-1 items-center gap-3 sm:gap-4">
          <BrandLogo variant="header" alt={t('brand')} className="relative z-[1] shrink-0 ps-1" onNavigate={close} />

          <nav className="relative z-[1] flex min-w-0 flex-1 flex-wrap items-center justify-center gap-0.5" aria-label="Primary">
            {NAV_LINKS.map(({ href, key }) => (
              <a key={key} href={href} className={linkClass} onClick={close}>
                {t(key)}
              </a>
            ))}
            <NavLink
              to={INTERNSHIP_JOURNEY_PATH}
              className={({ isActive }) => `${linkClass}${isActive ? ` ${activeLinkClass}` : ''}`}
              onClick={close}
            >
              {t('header.navInternshipJourney')}
            </NavLink>
            <NavLink
              to={TRAINING_APPLICATION_PATH}
              className={({ isActive }) => `${linkClass}${isActive ? ` ${activeLinkClass}` : ''}`}
              onClick={close}
            >
              {t('admission.applyCta', { defaultValue: 'قدّم طلب تدريب' })}
            </NavLink>
          </nav>

          <div className="relative z-[1] flex shrink-0 items-center gap-1.5 sm:gap-2">
            <div className="hidden sm:block">
              <PortalLoginMenu label={t('header.login')} />
            </div>
            <Link
              to={PORTAL_SELECTION_PATH}
              className="hidden rounded-full border border-bat-accent bg-bat-accent-soft px-3 py-2 text-xs font-semibold text-bat-primary transition hover:bg-bat-accent 2xl:inline-flex"
            >
              {t('header.register')}
            </Link>
            <button
              type="button"
              className="rounded-full border border-bat-border/80 bg-bat-surface px-2.5 py-1.5 text-[10px] font-bold text-bat-ink sm:text-xs"
              onClick={() => setLocale(nextLocale)}
            >
              {isArabic ? 'EN' : 'عربي'}
            </button>
          </div>
        </div>
      </div>

      <div className="hero-floating-nav__bar hero-floating-nav__bar--mobile flex items-center justify-between gap-2 px-3 py-2 xl:hidden">
        <span className="hero-floating-nav__wave" aria-hidden />
        <span className="hero-floating-nav__glow" aria-hidden />
        <span className="hero-floating-nav__wave-edge" aria-hidden />
        <div className="hero-floating-nav__inner flex w-full items-center justify-between gap-2">
            <button
              type="button"
              className="relative z-[1] min-h-11 min-w-11 rounded-lg p-2 text-bat-ink focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-bat-accent"
            aria-expanded={open}
            aria-label={open ? t('header.menuClose') : t('header.menuOpen')}
            onClick={() => setOpen((v) => !v)}
          >
            {open ? <FiX size={20} /> : <FiMenu size={20} />}
          </button>
          <div className="relative z-[1] flex min-w-0 flex-1 justify-center">
            <BrandLogo variant="header" alt={t('brand')} onNavigate={close} />
          </div>
          <div className="relative z-[1]">
            <PortalLoginMenu label={t('header.login')} compact />
          </div>
        </div>
      </div>

      <AnimatePresence>
        {open ? (
          <motion.nav
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="hero-floating-nav__bar hero-floating-nav__bar--menu mt-2 overflow-hidden p-2 xl:hidden"
            aria-label="Mobile"
          >
            <span className="hero-floating-nav__wave" aria-hidden />
            <span className="hero-floating-nav__glow" aria-hidden />
            <span className="hero-floating-nav__wave-edge" aria-hidden />
            <div className="hero-floating-nav__inner relative z-[1] flex flex-col gap-0.5">
              {NAV_LINKS.map(({ href, key }) => (
                <a key={key} href={href} className={mobileLinkClass} onClick={close}>
                  {t(key)}
                </a>
              ))}
              <NavLink
                to={INTERNSHIP_JOURNEY_PATH}
                className={({ isActive }) => `${mobileLinkClass}${isActive ? ` ${activeLinkClass}` : ''}`}
                onClick={close}
              >
                {t('header.navInternshipJourney')}
              </NavLink>
              <NavLink
                to={TRAINING_APPLICATION_PATH}
                className={({ isActive }) => `${mobileLinkClass}${isActive ? ` ${activeLinkClass}` : ''}`}
                onClick={close}
              >
                {t('admission.applyCta', { defaultValue: 'قدّم طلب تدريب' })}
              </NavLink>
              <Link
                to={PORTAL_ENTRIES.UNIVERSITY.loginPath}
                className="mt-1 rounded-xl bg-bat-primary px-3 py-2.5 text-center text-sm font-semibold text-white"
                onClick={close}
              >
                {PORTAL_ENTRIES.UNIVERSITY.titleAr}
              </Link>
              <Link
                to={PORTAL_ENTRIES.INSTITUTION.loginPath}
                className="rounded-xl bg-bat-primary/90 px-3 py-2.5 text-center text-sm font-semibold text-white"
                onClick={close}
              >
                {PORTAL_ENTRIES.INSTITUTION.titleAr}
              </Link>
              <Link
                to={PORTAL_SELECTION_PATH}
                className="rounded-xl border border-bat-accent bg-bat-accent-soft px-3 py-2.5 text-center text-sm font-semibold text-bat-primary"
                onClick={close}
              >
                {t('header.register')}
              </Link>
              <button type="button" className="rounded-lg py-2 text-xs font-bold text-bat-muted" onClick={() => setLocale(nextLocale)}>
                {isArabic ? 'English' : 'العربية'}
              </button>
            </div>
          </motion.nav>
        ) : null}
      </AnimatePresence>
      </div>
    </header>
  );
}
