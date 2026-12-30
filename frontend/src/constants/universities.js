/**
 * Registration / catalog helpers — real university rows must come from the API.
 * @param {Array<{ id: string, name?: string, name_en?: string | null, short_name?: string | null, code?: string | null }>} rows
 * @param {{ locale?: string }} [options]
 * @returns {Array<{ id: string, name: string, keywords: string }>}
 */
export function mapUniversitiesForSelect(rows, options = {}) {
  if (!Array.isArray(rows)) return [];
  const locale = String(options.locale || '');
  const useEn = locale.toLowerCase().startsWith('en');
  const collator = new Intl.Collator(useEn ? 'en' : 'ar', { sensitivity: 'base', numeric: true });

  return rows
    .map((u) => {
      const ar = u.name != null ? String(u.name) : '';
      const en = u.name_en != null ? String(u.name_en) : '';
      const label = useEn ? en || ar : ar || en;
      const keywords = [ar, en, u.short_name, u.code].filter(Boolean).join(' ');
      return {
        id: String(u.id),
        name: label || String(u.short_name || u.code || u.id),
        keywords,
      };
    })
    .sort((a, b) => collator.compare(a.name, b.name));
}

/**
 * Unique faculties derived from a university's specialty rows.
 * @param {Array<{ collegeNameAr?: string | null, collegeNameEn?: string | null, college_name_ar?: string | null, college_name_en?: string | null }>} rows
 * @param {string} [locale]
 * @returns {Array<{ id: string, name: string, keywords: string }>}
 */
export function mapFacultiesForSelect(rows, locale = 'ar') {
  if (!Array.isArray(rows)) return [];
  const useEn = String(locale || '').toLowerCase().startsWith('en');
  const collator = new Intl.Collator(useEn ? 'en' : 'ar', { sensitivity: 'base', numeric: true });
  const byKey = new Map();

  for (const row of rows) {
    const ar = String(row.collegeNameAr || row.college_name_ar || '').trim();
    const en = String(row.collegeNameEn || row.college_name_en || '').trim();
    const key = ar || en;
    if (!key || byKey.has(key)) continue;
    byKey.set(key, {
      id: key,
      name: useEn ? en || ar : ar || en,
      keywords: [ar, en].filter(Boolean).join(' '),
    });
  }

  return [...byKey.values()].sort((a, b) => collator.compare(a.name, b.name));
}

/**
 * @param {object} row
 * @param {string} facultyId
 */
export function specialtyBelongsToFaculty(row, facultyId) {
  if (!facultyId) return true;
  const ar = String(row.collegeNameAr || row.college_name_ar || '').trim();
  const en = String(row.collegeNameEn || row.college_name_en || '').trim();
  const key = ar || en;
  if (!key) return true;
  return key === facultyId;
}
