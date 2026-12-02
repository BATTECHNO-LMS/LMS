/**
 * Formats an ISO calendar date (YYYY-MM-DD) from the verified register without timezone drift.
 * @param {string} iso
 * @param {boolean} isArabic
 */
export function formatPressDate(iso, isArabic) {
  const date = new Date(`${iso}T00:00:00Z`);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat(isArabic ? 'ar-JO' : 'en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}
