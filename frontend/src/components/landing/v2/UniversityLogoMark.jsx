import { resolveUniversityLogo, findUniversityLogoEntry } from '../../../features/homepage/universityLogos.register.js';

/**
 * Centralized university / partner logo presentation.
 * Identical wells, object-fit contain, optional optical scale for ultra-wide marks.
 *
 * @param {{
 *   uni?: { nameAr?: string, nameEn?: string, code?: string, id?: string, logoUrl?: string | null },
 *   src?: string | null,
 *   alt?: string,
 *   size?: 'lg' | 'md' | 'sm',
 *   className?: string,
 *   fallbackLabel?: string,
 * }} props
 */
export function UniversityLogoMark({
  uni,
  src = null,
  alt = '',
  size = 'lg',
  className = '',
  fallbackLabel = '',
}) {
  const entry = uni ? findUniversityLogoEntry(uni) : null;
  const logoSrc = src || (uni ? resolveUniversityLogo(uni) : null) || entry?.logoImport || null;
  const scale = entry?.displayScale && entry.displayScale > 0 ? entry.displayScale : 1;
  const sizeClass =
    size === 'sm' ? 'uni-logo-well--sm' : size === 'md' ? 'uni-logo-well--md' : 'uni-logo-well--lg';

  if (!logoSrc) {
    return (
      <div className={`uni-logo-well ${sizeClass} uni-logo-well--fallback ${className}`.trim()} role="img" aria-label={alt || fallbackLabel}>
        <span className="uni-logo-well__fallback-text">{fallbackLabel || alt || '—'}</span>
      </div>
    );
  }

  return (
    <div
      className={`uni-logo-well ${sizeClass} ${className}`.trim()}
      style={scale !== 1 ? { '--uni-logo-scale': String(scale) } : undefined}
    >
      <img
        src={logoSrc}
        alt={alt}
        loading="lazy"
        decoding="async"
        className="uni-logo-well__img"
      />
    </div>
  );
}
