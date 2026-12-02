/**
 * Events & academic activities — verified public items only.
 * Sources: battechno.com achievements / workshops; partnership register.
 */

import zayLogo from '../../assets/partners/al-zaytoonah-university-transparent.webp';

/**
 * @typedef {Object} PublicEvent
 * @property {string} id
 * @property {string} titleAr
 * @property {string} titleEn
 * @property {string} summaryAr
 * @property {string} summaryEn
 * @property {string | null} date  ISO when known; month-level uses YYYY-MM-01
 * @property {string | null} locationAr
 * @property {string | null} locationEn
 * @property {string | null} institutionAr
 * @property {string | null} institutionEn
 * @property {string | null} logoImport
 * @property {string | null} coverImport
 * @property {'workshop' | 'conference' | 'visit' | 'career_day' | 'training' | 'meeting'} category
 * @property {'upcoming' | 'completed'} status
 * @property {boolean} published
 * @property {number} displayOrder
 */

/** @type {ReadonlyArray<PublicEvent>} */
export const PUBLIC_EVENTS = Object.freeze([
  {
    id: 'zay-workshop',
    titleAr: 'ورشة جامعة الزيتونة الأردنية',
    titleEn: 'Al-Zaytoonah University of Jordan Workshop',
    summaryAr: 'ورشة أكاديمية بمشاركة عاصم القيسي ضمن أنشطة التعاون والتدريب.',
    summaryEn: 'Academic workshop with Asim Al-Qaisi as part of collaboration and training activities.',
    date: null,
    locationAr: 'جامعة الزيتونة الأردنية',
    locationEn: 'Al-Zaytoonah University of Jordan',
    institutionAr: 'جامعة الزيتونة الأردنية',
    institutionEn: 'Al-Zaytoonah University of Jordan',
    logoImport: zayLogo,
    coverImport: null,
    category: 'workshop',
    status: 'completed',
    published: true,
    displayOrder: 10,
  },
  {
    id: 'arab-college-workshop',
    titleAr: 'ورشة الكلية الجامعية العربية للتكنولوجيا',
    titleEn: 'Arab University College of Technology Workshop',
    summaryAr: 'ورشة تدريبية مرتبطة بالتعاون الأكاديمي وتطوير المهارات.',
    summaryEn: 'Training workshop linked to academic collaboration and skills development.',
    date: null,
    locationAr: 'الكلية الجامعية العربية للتكنولوجيا',
    locationEn: 'Arab University College of Technology',
    institutionAr: 'الكلية الجامعية العربية للتكنولوجيا',
    institutionEn: 'Arab University College of Technology',
    logoImport: null,
    coverImport: null,
    category: 'workshop',
    status: 'completed',
    published: true,
    displayOrder: 20,
  },
  {
    id: 'zay-career-day-17',
    titleAr: 'اليوم الوظيفي السابع عشر — جامعة الزيتونة',
    titleEn: '17th Career Day — Al-Zaytoonah University',
    summaryAr: 'مشاركة مؤسسية موثّقة في فعاليات اليوم الوظيفي (أبريل ٢٠٢٦).',
    summaryEn: 'Documented institutional participation in Career Day activities (April 2026).',
    date: '2026-04-01',
    locationAr: 'جامعة الزيتونة الأردنية',
    locationEn: 'Al-Zaytoonah University of Jordan',
    institutionAr: 'جامعة الزيتونة الأردنية',
    institutionEn: 'Al-Zaytoonah University of Jordan',
    logoImport: zayLogo,
    coverImport: null,
    category: 'career_day',
    status: 'completed',
    published: true,
    displayOrder: 30,
  },
]);

export function getPublishedEvents() {
  return [...PUBLIC_EVENTS].filter((e) => e.published).sort((a, b) => a.displayOrder - b.displayOrder);
}

export function getRecentEvents(limit = 6) {
  return getPublishedEvents().filter((e) => e.status === 'completed').slice(0, limit);
}

export function getUpcomingEvents(limit = 6) {
  return getPublishedEvents().filter((e) => e.status === 'upcoming').slice(0, limit);
}

export function getEventById(id) {
  return PUBLIC_EVENTS.find((e) => e.id === id && e.published) ?? null;
}
