/**
 * Verified academic & institutional partnership register (Homepage 2.0).
 *
 * Source of truth for what the public landing may claim about partners.
 * Mirrors `docs/homepage-v2/02_ACADEMIC_PARTNERSHIP_REGISTER.md`.
 *
 * Rules:
 * - Never add a partner, date, program or website that is not in the verified docs.
 * - Counts shown as "partners" MUST come from this register, never from the DB `universities` table.
 * - `agreementDatePublic` is only set when a public press date exists (docs/homepage-v2/02 §7).
 * - Use `null` for unknown logos / websites and let the UI render a name plate instead of inventing artwork.
 */

import youthLogo from '../../assets/partners/ministry-youth-transparent.webp';
import tafilaLogo from '../../assets/partners/tafila-university-transparent.webp';
import mutahLogo from '../../assets/partners/mutah-university-transparent.webp';
import zaytoonahLogo from '../../assets/partners/al-zaytoonah-university-transparent.webp';
import yarmoukLogo from '../../assets/partners/yarmouk-university-transparent.webp';
import aauLogo from '../../assets/partners/al-ahliyya-amman-university-transparent.webp';
import israLogo from '../../assets/partners/isra-university-transparent.webp';
import aqabaLogo from '../../assets/partners/aqaba-university-technology-transparent.webp';

/**
 * Tier codes (see docs/homepage-v2/02 §1).
 * - FT_CONF      confirmed field training cooperation agreement (counted as "FT partners")
 * - COOPERATION  cooperation agreement referenced publicly, scope NOT confirmed as field training (not counted)
 * - COLLAB       academic collaboration / events / recognition (not counted)
 * - LEGACY       legacy homepage partner pending agreement proof (not counted)
 * - MINISTRY     ministry partner (not counted as university)
 * - STRATEGIC    strategic non-university partner (not counted as university)
 */
export const PARTNER_TIER = Object.freeze({
  FT_CONF: 'FT-CONF',
  COOPERATION: 'COOPERATION',
  COLLAB: 'COLLAB',
  LEGACY: 'LEGACY',
  MINISTRY: 'MINISTRY',
  STRATEGIC: 'STRATEGIC',
});

/** `category` is the machine label used by i18n (`academicPartners.categories.<category>`). */
export const PARTNER_CATEGORY = Object.freeze({
  fieldTrainingConfirmed: 'fieldTrainingConfirmed',
  cooperationConfirmed: 'cooperationConfirmed',
  collaboration: 'collaboration',
  legacyCollaboration: 'legacyCollaboration',
  ministry: 'ministry',
  strategic: 'strategic',
});

/**
 * Program keys (i18n: `academicPartners.programs.<key>`).
 * Only programs mentioned in verified press / corporate sources.
 */
export const PARTNER_PROGRAM = Object.freeze({
  fieldTraining: 'fieldTraining',
  dualStudy: 'dualStudy',
  microCredentials: 'microCredentials',
});

/**
 * @typedef {Object} AcademicPartner
 * @property {string} id
 * @property {'FT-CONF' | 'COOPERATION' | 'COLLAB' | 'LEGACY' | 'MINISTRY' | 'STRATEGIC'} tier
 * @property {keyof typeof PARTNER_CATEGORY} category
 * @property {'university' | 'ministry' | 'strategic'} type
 * @property {string} nameAr
 * @property {string} nameEn
 * @property {string} initialsAr  Short monogram for the name plate when no logo exists.
 * @property {string} initialsEn
 * @property {string | null} website
 * @property {string | null} logoImport  Vite-resolved asset URL, or null when no approved logo exists yet.
 * @property {string[]} programs
 * @property {string | null} agreementDatePublic  ISO date (YYYY-MM-DD) from public press only.
 * @property {string} sourceNotes
 */

/** @type {ReadonlyArray<AcademicPartner>} */
export const ACADEMIC_PARTNERS = Object.freeze([
  // ── FT-CONF: confirmed field training cooperation ──────────────────────────
  {
    id: 'ttu',
    tier: PARTNER_TIER.FT_CONF,
    category: PARTNER_CATEGORY.fieldTrainingConfirmed,
    type: 'university',
    nameAr: 'جامعة الطفيلة التقنية',
    nameEn: 'Tafila Technical University',
    initialsAr: 'طت',
    initialsEn: 'TTU',
    website: null,
    logoImport: tafilaLogo,
    programs: [PARTNER_PROGRAM.fieldTraining],
    agreementDatePublic: null,
    sourceNotes: 'S-005: MoU on field training for IT students (battechno; Addustour). Signing date not published here.',
  },
  {
    id: 'aau',
    tier: PARTNER_TIER.FT_CONF,
    category: PARTNER_CATEGORY.fieldTrainingConfirmed,
    type: 'university',
    nameAr: 'جامعة عمّان الأهلية',
    nameEn: 'Al-Ahliyya Amman University',
    initialsAr: 'عأ',
    initialsEn: 'AAU',
    website: 'https://www.ammanu.edu.jo',
    // Official logo sourced from https://www.ammanu.edu.jo/media/1bgdv5he/aau-logo.png (university site).
    logoImport: aauLogo,
    programs: [
      PARTNER_PROGRAM.fieldTraining,
      PARTNER_PROGRAM.dualStudy,
      PARTNER_PROGRAM.microCredentials,
    ],
    agreementDatePublic: '2026-10-19',
    sourceNotes: 'S-006: owner confirmed; Addustour 19 Oct 2026 (press mentions dual study, FT, micro-credentials).',
  },
  {
    id: 'isra',
    tier: PARTNER_TIER.FT_CONF,
    category: PARTNER_CATEGORY.fieldTrainingConfirmed,
    type: 'university',
    nameAr: 'جامعة الإسراء',
    nameEn: 'Isra University',
    initialsAr: 'إس',
    initialsEn: 'IU',
    website: 'https://www.iu.edu.jo',
    // Official logo sourced from https://www.iu.edu.jo/images/iu-logo-jordan.png
    logoImport: israLogo,
    programs: [PARTNER_PROGRAM.fieldTraining, PARTNER_PROGRAM.dualStudy],
    agreementDatePublic: '2026-10-11',
    sourceNotes: 'S-007: owner confirmed; Addustour 11 Oct 2026 (field training + dual study, IT).',
  },
  {
    id: 'aqaba',
    tier: PARTNER_TIER.FT_CONF,
    category: PARTNER_CATEGORY.fieldTrainingConfirmed,
    type: 'university',
    nameAr: 'جامعة العقبة للتكنولوجيا',
    nameEn: 'Aqaba University of Technology',
    initialsAr: 'عق',
    initialsEn: 'AUT',
    website: 'https://www.aut.edu.jo',
    // Official seal from https://www.aut.edu.jo/aut-seal.png
    logoImport: aqabaLogo,
    programs: [],
    agreementDatePublic: null,
    sourceNotes: 'S-008: battechno EN site lists a cooperation agreement. No scope/date beyond that.',
  },

  // ── COOPERATION: public agreement mention, FT scope not confirmed ─────────
  {
    id: 'mutah',
    tier: PARTNER_TIER.COOPERATION,
    category: PARTNER_CATEGORY.cooperationConfirmed,
    type: 'university',
    nameAr: 'جامعة مؤتة',
    nameEn: 'Mutah University',
    initialsAr: 'مؤ',
    initialsEn: 'MU',
    website: null,
    logoImport: mutahLogo,
    programs: [],
    agreementDatePublic: null,
    sourceNotes:
      'S-011: battechno image alt reads "اتفاقية تعاون مع جامعة مؤتة". Cooperation agreement only; field-training scope NOT confirmed, so not counted in FT-CONF.',
  },

  // ── COLLAB / LEGACY ─────────────────────────────────────────────────────────
  {
    id: 'zay',
    tier: PARTNER_TIER.COLLAB,
    category: PARTNER_CATEGORY.collaboration,
    type: 'university',
    nameAr: 'جامعة الزيتونة الأردنية',
    nameEn: 'Al-Zaytoonah University of Jordan',
    initialsAr: 'ز',
    initialsEn: 'ZUJ',
    website: null,
    logoImport: zaytoonahLogo,
    programs: [],
    agreementDatePublic: null,
    sourceNotes: 'S-010: workshops and career day recognition. Not a signed FT agreement.',
  },
  {
    id: 'yarmouk',
    tier: PARTNER_TIER.LEGACY,
    category: PARTNER_CATEGORY.legacyCollaboration,
    type: 'university',
    nameAr: 'جامعة اليرموك',
    nameEn: 'Yarmouk University',
    initialsAr: 'ير',
    initialsEn: 'YU',
    website: null,
    logoImport: yarmoukLogo,
    programs: [],
    agreementDatePublic: null,
    sourceNotes: 'S-014: legacy homepage partner; no MoU proof archived. Keep labelled as legacy collaboration.',
  },

  // ── Ministry ────────────────────────────────────────────────────────────────
  {
    id: 'youth',
    tier: PARTNER_TIER.MINISTRY,
    category: PARTNER_CATEGORY.ministry,
    type: 'ministry',
    nameAr: 'وزارة الشباب',
    nameEn: 'Ministry of Youth',
    initialsAr: 'وش',
    initialsEn: 'MoY',
    website: null,
    logoImport: youthLogo,
    programs: [],
    agreementDatePublic: null,
    sourceNotes: 'S-015: existing homepage ministry logo; formal MoU text not summarized.',
  },

  // ── Strategic (non-university) ──────────────────────────────────────────────
  {
    id: 'tag',
    tier: PARTNER_TIER.STRATEGIC,
    category: PARTNER_CATEGORY.strategic,
    type: 'strategic',
    nameAr: 'طلال أبو غزالة',
    nameEn: 'Talal Abu-Ghazaleh',
    initialsAr: 'طأ',
    initialsEn: 'TAG',
    website: null,
    logoImport: null,
    programs: [],
    agreementDatePublic: null,
    sourceNotes: 'S-009: strategic partnership / MoU on training and digital transformation. Not a university FT partner.',
  },
]);

/** @param {string} tier */
export function getPartnersByTier(tier) {
  return ACADEMIC_PARTNERS.filter((p) => p.tier === tier);
}

export const FT_CONF_PARTNERS = getPartnersByTier(PARTNER_TIER.FT_CONF);

/**
 * Static count of confirmed field training partner universities (from this register only).
 * Do NOT replace with `universitiesCount` from the landing stats API.
 */
export const FT_CONF_PARTNER_COUNT = FT_CONF_PARTNERS.length;

/** Partners shown in the "collaboration" row (cooperation, collab, legacy), in display order. */
export const COLLABORATION_PARTNERS = [
  ...getPartnersByTier(PARTNER_TIER.COOPERATION),
  ...getPartnersByTier(PARTNER_TIER.COLLAB),
  ...getPartnersByTier(PARTNER_TIER.LEGACY),
];

export const MINISTRY_PARTNERS = getPartnersByTier(PARTNER_TIER.MINISTRY);
export const STRATEGIC_PARTNERS = getPartnersByTier(PARTNER_TIER.STRATEGIC);

/** @param {string} id */
export const getPartnerById = (id) => ACADEMIC_PARTNERS.find((p) => p.id === id) ?? null;
