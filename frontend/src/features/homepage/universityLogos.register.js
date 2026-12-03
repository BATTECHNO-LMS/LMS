/**
 * Centralized official university logo mapping (Homepage + public directories).
 *
 * Rules:
 * - Original official logos only (university site, BATMAN TECHNOLOGY approved assets, or project-approved partners).
 * - Do not AI-generate or redraw marks; preserve colors, typography, and aspect ratio (object-fit: contain).
 * - Prefer this register over duplicating logo imports across sections.
 */

import youthLogo from '../../assets/partners/ministry-youth-transparent.webp';
import tafilaLogo from '../../assets/partners/tafila-university-transparent.webp';
import mutahLogo from '../../assets/partners/mutah-university-transparent.webp';
import zaytoonahLogo from '../../assets/partners/al-zaytoonah-university-transparent.webp';
import yarmoukLogo from '../../assets/partners/yarmouk-university-transparent.webp';
import aauLogo from '../../assets/partners/al-ahliyya-amman-university-transparent.webp';
import israLogo from '../../assets/partners/isra-university-transparent.webp';
import aqabaLogo from '../../assets/partners/aqaba-university-technology-transparent.webp';
import meuLogo from '../../assets/partners/middle-east-university-mark.webp';
import htuLogo from '../../assets/partners/al-hussein-technical-university-transparent.webp';
import zarqaLogo from '../../assets/partners/zarqa-university-transparent.webp';
import anuLogo from '../../assets/partners/ajloun-national-university-transparent.webp';

/**
 * @typedef {Object} UniversityLogoEntry
 * @property {string} id
 * @property {string} nameAr
 * @property {string} nameEn
 * @property {string[]} [aliases]
 * @property {string | null} logoImport
 * @property {number} [displayScale] Optical scale inside the shared logo well (1 = default). Uniform scale only — no stretch.
 * @property {string} source  Provenance note for audits.
 */

/** @type {ReadonlyArray<UniversityLogoEntry>} */
export const UNIVERSITY_LOGOS = Object.freeze([
  {
    id: 'ttu',
    nameAr: 'جامعة الطفيلة التقنية',
    nameEn: 'Tafila Technical University',
    aliases: ['الطفيلة', 'الطفيلة التقنية', 'TTU'],
    logoImport: tafilaLogo,
    source: 'Existing approved partners asset (battechno / project archive).',
  },
  {
    id: 'aau',
    nameAr: 'جامعة عمّان الأهلية',
    nameEn: 'Al-Ahliyya Amman University',
    aliases: ['جامعة عمان الأهلية', 'عمان الأهلية', 'عمان الاهلية', 'الأهلية', 'AAU'],
    logoImport: aauLogo,
    source: 'Official: https://www.ammanu.edu.jo/media/1bgdv5he/aau-logo.png',
  },
  {
    id: 'isra',
    nameAr: 'جامعة الإسراء',
    nameEn: 'Isra University',
    aliases: ['جامعة الاسراء', 'Al-Isra University', 'الإسراء', 'الاسراء', 'IU'],
    logoImport: israLogo,
    source: 'Official: https://www.iu.edu.jo/images/iu-logo-jordan.png',
  },
  {
    id: 'aqaba',
    nameAr: 'جامعة العقبة للتكنولوجيا',
    nameEn: 'Aqaba University of Technology',
    aliases: ['العقبة للتكنولوجيا', 'AUT'],
    logoImport: aqabaLogo,
    source: 'Official seal: https://www.aut.edu.jo/aut-seal.png',
  },
  {
    id: 'mutah',
    nameAr: 'جامعة مؤتة',
    nameEn: 'Mutah University',
    aliases: ['مؤتة', 'موتة', 'MU'],
    logoImport: mutahLogo,
    source: 'Existing approved partners asset (battechno agreement imagery / archive).',
  },
  {
    id: 'zay',
    nameAr: 'جامعة الزيتونة الأردنية',
    nameEn: 'Al-Zaytoonah University of Jordan',
    aliases: ['الزيتونة', 'ZUJ'],
    logoImport: zaytoonahLogo,
    source: 'Existing approved partners asset.',
  },
  {
    id: 'yarmouk',
    nameAr: 'جامعة اليرموك',
    nameEn: 'Yarmouk University',
    aliases: ['اليرموك', 'YU'],
    logoImport: yarmoukLogo,
    source: 'Existing approved partners asset.',
  },
  {
    id: 'meu',
    nameAr: 'جامعة الشرق الأوسط',
    nameEn: 'Middle East University',
    aliases: ['الشرق الأوسط', 'الشرق الاوسط', 'MEU'],
    logoImport: meuLogo,
    displayScale: 1.55,
    source: 'Official: https://www.meu.edu.jo/wp-content/uploads/2025/05/logoupdated.png (trimmed padding).',
  },
  {
    id: 'htu',
    nameAr: 'جامعة الحسين التقنية',
    nameEn: 'Al-Hussein Technical University',
    aliases: ['الحسين التقنية', 'Al Hussein Technical University', 'HTU'],
    logoImport: htuLogo,
    displayScale: 1.12,
    source: 'Official SVG: https://www.htu.edu.jo/_next/static/media/HTU%20Logo.9bbd05d3.svg (rasterized + trimmed).',
  },
  {
    id: 'zarqa',
    nameAr: 'جامعة الزرقاء',
    nameEn: 'Zarqa University',
    aliases: ['جامعة الزرقاء الخاصة', 'الزرقاء', 'Zarqa Private University', 'ZU'],
    logoImport: zarqaLogo,
    displayScale: 1.18,
    source: 'Official: https://zu.edu.jo/MainFile2021/ar/Website/zulogoar.png (trimmed padding).',
  },
  {
    id: 'anu',
    nameAr: 'جامعة عجلون الوطنية',
    nameEn: 'Ajloun National University',
    aliases: ['عجلون', 'ANU'],
    logoImport: anuLogo,
    displayScale: 1.08,
    source: 'Official: https://www.anu.edu.jo/wp-content/uploads/2024/10/شعار-الجامعة-01-e1728201249224.webp (trimmed).',
  },
  {
    id: 'youth',
    nameAr: 'وزارة الشباب',
    nameEn: 'Ministry of Youth',
    aliases: ['MoY'],
    logoImport: youthLogo,
    source: 'Existing approved partners asset.',
  },
]);

/** @type {Readonly<Record<string, string | null>>} */
export const UNIVERSITY_LOGO_BY_ID = Object.freeze(
  Object.fromEntries(UNIVERSITY_LOGOS.map((e) => [e.id, e.logoImport]))
);

function normalizeKey(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

/**
 * @param {{ nameAr?: string | null, nameEn?: string | null, name?: string | null, code?: string | null, id?: string | null }} uni
 * @returns {UniversityLogoEntry | null}
 */
export function findUniversityLogoEntry(uni = {}) {
  if (uni?.id) {
    const byId = UNIVERSITY_LOGOS.find((e) => e.id === uni.id);
    if (byId) return byId;
  }

  const nameAr = String(uni.nameAr || uni.name || '').trim();
  const nameEn = String(uni.nameEn || '').trim();
  const code = String(uni.code || '').trim().toUpperCase();

  for (const entry of UNIVERSITY_LOGOS) {
    if (nameAr && entry.nameAr === nameAr) return entry;
    if (nameEn && normalizeKey(entry.nameEn) === normalizeKey(nameEn)) return entry;
    if (code && entry.aliases?.some((a) => a.toUpperCase() === code)) return entry;

    const haystack = [entry.nameAr, entry.nameEn, ...(entry.aliases || [])].map(normalizeKey);
    if (nameAr && haystack.includes(normalizeKey(nameAr))) return entry;
    if (nameEn && haystack.includes(normalizeKey(nameEn))) return entry;
  }

  return null;
}

/**
 * Resolve a displayable logo URL (Vite asset or remote logoUrl fallback).
 * @param {{ nameAr?: string | null, nameEn?: string | null, name?: string | null, code?: string | null, id?: string | null, logoUrl?: string | null }} uni
 * @returns {string | null}
 */
export function resolveUniversityLogo(uni = {}) {
  const entry = findUniversityLogoEntry(uni);
  if (entry?.logoImport) return entry.logoImport;
  if (uni.logoUrl) return uni.logoUrl;
  return null;
}
