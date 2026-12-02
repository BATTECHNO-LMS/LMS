/**
 * Photo gallery — only approved actual company / EPROJECTO photographs.
 * No fabricated event photos; no identifiable student photos.
 */

import mutahAgreementPhoto from '../../assets/partners/_incoming/mutah-agreement.webp';
import aauAchievement from '../../assets/partners/_incoming/aau-achievement-16.png';
import israAchievement from '../../assets/partners/_incoming/isra-achievement-17.png';

/**
 * @typedef {Object} GalleryItem
 * @property {string} id
 * @property {string} titleAr
 * @property {string} titleEn
 * @property {string} altAr
 * @property {string} altEn
 * @property {string} imageImport
 * @property {'agreement_signing' | 'university_visit' | 'btec' | 'field_training' | 'workshop' | 'academic_event' | 'student_project' | 'institutional'} category
 * @property {string | null} date
 * @property {boolean} published
 * @property {number} displayOrder
 */

/** @type {ReadonlyArray<GalleryItem>} */
export const GALLERY_ITEMS = Object.freeze([
  {
    id: 'gal-mutah-signing',
    titleAr: 'توقيع اتفاقية تعاون — جامعة مؤتة',
    titleEn: 'Cooperation agreement signing — Mutah University',
    altAr: 'صورة توقيع اتفاقية تعاون مع جامعة مؤتة',
    altEn: 'Photograph of the Mutah University cooperation agreement signing',
    imageImport: mutahAgreementPhoto,
    category: 'agreement_signing',
    date: null,
    published: true,
    displayOrder: 10,
  },
  {
    id: 'gal-aau-recognition',
    titleAr: 'تكريم تعاوني — جامعة عمّان الأهلية',
    titleEn: 'Cooperation recognition — Al-Ahliyya Amman University',
    altAr: 'صورة تكريم مرتبط بالتعاون مع جامعة عمّان الأهلية',
    altEn: 'Recognition photograph linked to cooperation with Al-Ahliyya Amman University',
    imageImport: aauAchievement,
    category: 'institutional',
    date: '2026-10-01',
    published: true,
    displayOrder: 20,
  },
  {
    id: 'gal-isra-recognition',
    titleAr: 'تكريم تعاوني — جامعة الإسراء',
    titleEn: 'Cooperation recognition — Isra University',
    altAr: 'صورة تكريم مرتبط بالتعاون مع جامعة الإسراء',
    altEn: 'Recognition photograph linked to cooperation with Isra University',
    imageImport: israAchievement,
    category: 'institutional',
    date: '2026-10-01',
    published: true,
    displayOrder: 30,
  },
]);

export function getPublishedGallery() {
  return [...GALLERY_ITEMS].filter((g) => g.published).sort((a, b) => a.displayOrder - b.displayOrder);
}

export function getGalleryByCategory(category) {
  return getPublishedGallery().filter((g) => g.category === category);
}
