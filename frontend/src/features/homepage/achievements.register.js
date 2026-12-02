/**
 * Training achievements & institutional recognitions (public).
 * Student project showcases stay empty until approved project photos exist.
 */

import aauAchievement from '../../assets/partners/_incoming/aau-achievement-16.png';
import israAchievement from '../../assets/partners/_incoming/isra-achievement-17.png';

/**
 * @typedef {Object} AchievementItem
 * @property {string} id
 * @property {string} titleAr
 * @property {string} titleEn
 * @property {string} summaryAr
 * @property {string} summaryEn
 * @property {string | null} date
 * @property {string | null} imageImport
 * @property {'recognition' | 'certification' | 'student_project' | 'training'} kind
 * @property {boolean} published
 * @property {number} displayOrder
 */

/** @type {ReadonlyArray<AchievementItem>} */
export const ACHIEVEMENTS = Object.freeze([
  {
    id: 'ach-aau',
    titleAr: 'تكريم — جامعة عمّان الأهلية',
    titleEn: 'Recognition — Al-Ahliyya Amman University',
    summaryAr: 'تكريم تقديري ضمن التعاون والأنشطة المشتركة (أكتوبر ٢٠٢٦).',
    summaryEn: 'Recognition within joint cooperation and activities (October 2026).',
    date: '2026-10-01',
    imageImport: aauAchievement,
    kind: 'recognition',
    published: true,
    displayOrder: 10,
  },
  {
    id: 'ach-isra',
    titleAr: 'تكريم — جامعة الإسراء',
    titleEn: 'Recognition — Isra University',
    summaryAr: 'تكريم تقديري ضمن التعاون والأنشطة المشتركة (أكتوبر ٢٠٢٦).',
    summaryEn: 'Recognition within joint cooperation and activities (October 2026).',
    date: '2026-10-01',
    imageImport: israAchievement,
    kind: 'recognition',
    published: true,
    displayOrder: 20,
  },
  {
    id: 'ach-certiport',
    titleAr: 'اعتماد مركز اختبارات Certiport',
    titleEn: 'Certiport Authorized Testing Center',
    summaryAr: 'اعتماد على مستوى الشركة (سبتمبر ٢٠٢٦) — منفصل عن منح مؤهلات عبر إي بروجيكتو.',
    summaryEn:
      'Company-level accreditation (September 2026) — distinct from awarding qualifications through EPROJECTO.',
    date: '2026-09-01',
    imageImport: null,
    kind: 'certification',
    published: true,
    displayOrder: 30,
  },
]);

export function getPublishedAchievements() {
  return [...ACHIEVEMENTS].filter((a) => a.published).sort((a, b) => a.displayOrder - b.displayOrder);
}
