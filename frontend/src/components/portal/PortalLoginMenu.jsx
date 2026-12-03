import { useEffect, useId, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GraduationCap, Building2, ChevronDown } from 'lucide-react';
import { useLocale } from '../../features/locale/index.js';
import { PORTAL_ENTRIES, PORTAL_TYPES } from '../../constants/portalConfig.js';
import { rememberSelectedPortal } from '../../utils/portal.js';
import { cn } from '../../utils/helpers.js';

const PORTAL_OPTIONS = [
  {
    type: PORTAL_TYPES.UNIVERSITY,
    entry: PORTAL_ENTRIES.UNIVERSITY,
    Icon: GraduationCap,
    descKey: 'portalMenu.universityDesc',
    descDefaultAr: 'الطلبة والكوادر الأكاديمية',
    descDefaultEn: 'Students and academic staff',
  },
  {
    type: PORTAL_TYPES.INSTITUTION,
    entry: PORTAL_ENTRIES.INSTITUTION,
    Icon: Building2,
    descKey: 'portalMenu.institutionDesc',
    descDefaultAr: 'المؤسسات والمدربون والمتدربون',
    descDefaultEn: 'Institutions, trainers, and trainees',
  },
];

/**
 * Header login control: premium dropdown for university / institution portals.
 * Reuses canonical login routes so portalType flows through auth + MFA unchanged.
 */
export function PortalLoginMenu({
  label,
  className,
  buttonClassName,
  align = 'end',
  compact = false,
}) {
  const { t } = useTranslation('landing');
  const { isArabic } = useLocale();
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [panelStyle, setPanelStyle] = useState(null);
  const [sheetMode, setSheetMode] = useState(false);
  const rootRef = useRef(null);
  const triggerRef = useRef(null);
  const panelRef = useRef(null);
  const itemRefs = useRef([]);
  const menuId = useId();
  const titleId = useId();

  const triggerLabel = label || t('header.login', { defaultValue: isArabic ? 'تسجيل الدخول' : 'Log in' });

  useLayoutEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;

    function place() {
      const trigger = triggerRef.current;
      if (!trigger) return;
      const rect = trigger.getBoundingClientRect();
      const useSheet = window.matchMedia('(max-width: 639px)').matches && compact;
      setSheetMode(useSheet);
      if (useSheet) {
        setPanelStyle(null);
        return;
      }
      const width = Math.min(352, window.innerWidth - 24);
      const gap = 10;
      let left = align === 'start' ? rect.left : rect.right - width;
      left = Math.max(12, Math.min(left, window.innerWidth - width - 12));
      const top = Math.min(rect.bottom + gap, window.innerHeight - 24);
      setPanelStyle({
        position: 'fixed',
        top: `${Math.round(top)}px`,
        left: `${Math.round(left)}px`,
        width: `${Math.round(width)}px`,
        right: 'auto',
        bottom: 'auto',
      });
    }

    place();
    window.addEventListener('resize', place);
    window.addEventListener('scroll', place, true);
    return () => {
      window.removeEventListener('resize', place);
      window.removeEventListener('scroll', place, true);
    };
  }, [open, align, compact, isArabic]);

  useEffect(() => {
    if (!open) return undefined;

    function onDoc(e) {
      const inTrigger = rootRef.current?.contains(e.target);
      const inPanel = panelRef.current?.contains(e.target);
      if (!inTrigger && !inPanel) setOpen(false);
    }
    function onKey(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        setOpen(false);
        triggerRef.current?.focus();
      }
    }

    document.addEventListener('mousedown', onDoc);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDoc);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useEffect(() => {
    if (!open) return;
    setActiveIndex(0);
    const id = window.requestAnimationFrame(() => {
      itemRefs.current[0]?.focus();
    });
    return () => window.cancelAnimationFrame(id);
  }, [open]);

  function closeMenu() {
    setOpen(false);
  }

  function toggleMenu() {
    setOpen((v) => !v);
  }

  function selectPortal(type) {
    rememberSelectedPortal(type);
    closeMenu();
  }

  function onMenuKeyDown(e) {
    const last = PORTAL_OPTIONS.length - 1;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      setActiveIndex((i) => {
        const next = i >= last ? 0 : i + 1;
        itemRefs.current[next]?.focus();
        return next;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setActiveIndex((i) => {
        const next = i <= 0 ? last : i - 1;
        itemRefs.current[next]?.focus();
        return next;
      });
    } else if (e.key === 'Home') {
      e.preventDefault();
      setActiveIndex(0);
      itemRefs.current[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      setActiveIndex(last);
      itemRefs.current[last]?.focus();
    } else if (e.key === 'Tab') {
      closeMenu();
    }
  }

  return (
    <div
      className={cn('portal-login-menu', open && 'is-open', compact && 'portal-login-menu--compact', className)}
      ref={rootRef}
    >
      <button
        ref={triggerRef}
        type="button"
        className={cn('portal-login-menu__trigger', buttonClassName)}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={toggleMenu}
      >
        <span>{triggerLabel}</span>
        <ChevronDown
          className={cn('portal-login-menu__chevron', open && 'is-open')}
          size={compact ? 14 : 16}
          aria-hidden
        />
      </button>

      {open && typeof document !== 'undefined'
        ? createPortal(
            <>
              <button
                type="button"
                className={cn('portal-login-menu__backdrop', sheetMode && 'is-visible')}
                aria-label={t('portalMenu.close', { defaultValue: isArabic ? 'إغلاق' : 'Close' })}
                tabIndex={-1}
                onClick={closeMenu}
              />
              <div
                ref={panelRef}
                id={menuId}
                role="menu"
                aria-labelledby={titleId}
                className={cn(
                  'portal-login-menu__panel',
                  align === 'start' && 'portal-login-menu__panel--start',
                  sheetMode && 'portal-login-menu__panel--sheet'
                )}
                style={sheetMode ? undefined : panelStyle || undefined}
                onKeyDown={onMenuKeyDown}
              >
                <div className="portal-login-menu__intro">
                  <p id={titleId} className="portal-login-menu__heading">
                    {t('portalMenu.title', {
                      defaultValue: isArabic ? 'اختر البوابة' : 'Select Your Portal',
                    })}
                  </p>
                  <p className="portal-login-menu__support">
                    {t('portalMenu.subtitle', {
                      defaultValue: isArabic
                        ? 'حدد البوابة التي ترغب بالدخول إليها.'
                        : 'Choose the portal you want to sign in to.',
                    })}
                  </p>
                </div>

                <div className="portal-login-menu__list">
                  {PORTAL_OPTIONS.map((option, index) => {
                    const { entry, Icon, type, descKey, descDefaultAr, descDefaultEn } = option;
                    const title = isArabic ? entry.titleAr : entry.titleEn;
                    const description = t(descKey, {
                      defaultValue: isArabic ? descDefaultAr : descDefaultEn,
                    });
                    return (
                      <Link
                        key={type}
                        ref={(node) => {
                          itemRefs.current[index] = node;
                        }}
                        role="menuitem"
                        to={entry.loginPath}
                        className={cn(
                          'portal-login-menu__card',
                          activeIndex === index && 'is-active'
                        )}
                        onClick={() => selectPortal(type)}
                        onFocus={() => setActiveIndex(index)}
                        onMouseEnter={() => setActiveIndex(index)}
                      >
                        <span className="portal-login-menu__icon" aria-hidden>
                          <Icon size={20} strokeWidth={1.75} />
                        </span>
                        <span className="portal-login-menu__copy">
                          <strong>{title}</strong>
                          <small>{description}</small>
                        </span>
                        <span className="portal-login-menu__go" aria-hidden>
                          ›
                        </span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            </>,
            document.body
          )
        : null}
    </div>
  );
}
