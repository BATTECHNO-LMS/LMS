import { useLocale } from '../../../features/locale/index.js';
import { UniversityLogoMark } from './UniversityLogoMark.jsx';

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
 * Uses the shared university logo well for consistent sizing across homepage sections.
 *
 * @param {{ partner: import('../../../features/homepage/academicPartners.register.js').AcademicPartner, className?: string, size?: 'lg' | 'md' | 'sm' }} props
 */
export function PartnerMark({ partner, className = '', size = 'lg' }) {
  const text = usePartnerText();
  const label = text.name(partner);

  if (partner.logoImport) {
    return (
      <UniversityLogoMark
        uni={{ id: partner.id, nameAr: partner.nameAr, nameEn: partner.nameEn }}
        src={partner.logoImport}
        alt={label}
        size={size}
        className={className}
      />
    );
  }

  return (
    <div className={`uni-logo-well uni-logo-well--${size} uni-logo-well--fallback ${className}`.trim()} role="img" aria-label={label}>
      <span className="uni-logo-well__fallback-text" aria-hidden>
        {text.initials(partner)}
      </span>
    </div>
  );
}
