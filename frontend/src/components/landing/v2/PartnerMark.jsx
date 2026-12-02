import { useLocale } from '../../../features/locale/index.js';

/**
 * Localized partner display names from the verified register.
 * @returns {{ name: (p: import('../../../features/homepage/academicPartners.register.js').AcademicPartner) => string, altName: (p: any) => string, initials: (p: any) => string, abbr: (p: any) => string }}
 */
export function usePartnerText() {
  const { isArabic } = useLocale();
  return {
    name: (p) => (isArabic ? p.nameAr : p.nameEn),
    altName: (p) => (isArabic ? p.nameEn : p.nameAr),
    initials: (p) => (isArabic ? p.initialsAr : p.initialsEn),
    abbr: (p) => p.initialsEn,
  };
}

/**
 * Logo (when an approved asset exists) or a refined name plate (never an invented logo).
 *
 * @param {{ partner: import('../../../features/homepage/academicPartners.register.js').AcademicPartner, className?: string }} props
 */
export function PartnerMark({ partner, className = '' }) {
  const text = usePartnerText();
  const label = text.name(partner);

  if (partner.logoImport) {
    return (
      <div className={`v2-logo-well ${className}`}>
        <img
          src={partner.logoImport}
          alt={label}
          width={180}
          height={180}
          loading="lazy"
          decoding="async"
        />
      </div>
    );
  }

  return (
    <div className={`h-28 ${className}`}>
      <div className="v2-nameplate" role="img" aria-label={label}>
        <span className="v2-nameplate__mono" aria-hidden>
          {text.initials(partner)}
        </span>
        <span className="v2-nameplate__abbr" aria-hidden>
          {text.abbr(partner)}
        </span>
      </div>
    </div>
  );
}
