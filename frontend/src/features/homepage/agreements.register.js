/**
 * Public Agreements & MoU register (Homepage 2.0 revision).
 * Only verified public facts — no confidential contract text.
 * @see docs/homepage-v2/02_ACADEMIC_PARTNERSHIP_REGISTER.md
 * @see docs/homepage-v2/12_CONTENT_ARCHITECTURE_REVISION.md
 */

import tafilaLogo from '../../assets/partners/tafila-university-transparent.webp';
import aauLogo from '../../assets/partners/al-ahliyya-amman-university-transparent.webp';
import israLogo from '../../assets/partners/isra-university-transparent.webp';
import aqabaLogo from '../../assets/partners/aqaba-university-technology-transparent.webp';
import mutahLogo from '../../assets/partners/mutah-university-transparent.webp';
import mutahAgreementPhoto from '../../assets/partners/_incoming/mutah-agreement.webp';

/** @typedef {'field_training' | 'cooperation' | 'strategic' | 'dual_study' | 'micro_credentials'} AgreementCategory */

/**
 * @typedef {Object} PublicAgreement
 * @property {string} id
 * @property {string} partnerId
 * @property {string} titleAr
 * @property {string} titleEn
 * @property {string} institutionAr
 * @property {string} institutionEn
 * @property {string | null} logoImport
 * @property {string | null} coverImport  Signing / public photo when approved
 * @property {string | null} agreementDate  ISO date when verified publicly
 * @property {AgreementCategory} category
 * @property {string} summaryAr
 * @property {string} summaryEn
 * @property {string[]} cooperationAreas
 * @property {boolean} published
 * @property {boolean} featured
 * @property {number} displayOrder
 * @property {string} sourceNotes
 */

/** @type {ReadonlyArray<PublicAgreement>} */
export const PUBLIC_AGREEMENTS = Object.freeze([
  {
    id: 'aau-2026-10',
    partnerId: 'aau',
    titleAr: 'اتفاقية تعاون تدريب ميداني — جامعة عمّان الأهلية',
    titleEn: 'Field Training Cooperation Agreement — Al-Ahliyya Amman University',
    institutionAr: 'جامعة عمّان الأهلية',
    institutionEn: 'Al-Ahliyya Amman University',
    logoImport: aauLogo,
    coverImport: null,
    agreementDate: '2026-10-19',
    category: 'field_training',
    summaryAr:
      'اتفاقية تعاون مؤكدة تشمل التدريب الميداني والدراسة الثنائية والشهادات المصغّرة، وفق التغطية الصحفية العامة وتأكيد المالك.',
    summaryEn:
      'Confirmed cooperation covering field training, dual study, and micro-credentials, per public press coverage and owner confirmation.',
    cooperationAreas: ['field_training', 'dual_study', 'micro_credentials'],
    published: true,
    featured: true,
    displayOrder: 10,
    sourceNotes: 'Owner confirmed; Addustour 19 Oct 2026.',
  },
  {
    id: 'isra-2026-10',
    partnerId: 'isra',
    titleAr: 'اتفاقية تعاون تدريب ميداني — جامعة الإسراء',
    titleEn: 'Field Training Cooperation Agreement — Isra University',
    institutionAr: 'جامعة الإسراء',
    institutionEn: 'Isra University',
    logoImport: israLogo,
    coverImport: null,
    agreementDate: '2026-10-11',
    category: 'field_training',
    summaryAr:
      'اتفاقية تعاون مؤكدة للتدريب الميداني والدراسة الثنائية في تكنولوجيا المعلومات.',
    summaryEn:
      'Confirmed cooperation for field training and dual study in information technology.',
    cooperationAreas: ['field_training', 'dual_study'],
    published: true,
    featured: true,
    displayOrder: 20,
    sourceNotes: 'Owner confirmed; Addustour 11 Oct 2026.',
  },
  {
    id: 'ttu-mou',
    partnerId: 'ttu',
    titleAr: 'مذكرة تفاهم — جامعة الطفيلة التقنية',
    titleEn: 'Memorandum of Understanding — Tafila Technical University',
    institutionAr: 'جامعة الطفيلة التقنية',
    institutionEn: 'Tafila Technical University',
    logoImport: tafilaLogo,
    coverImport: null,
    agreementDate: null,
    category: 'field_training',
    summaryAr:
      'مذكرة تفاهم لتعزيز تدريب وتأهيل طلبة تكنولوجيا المعلومات ودعم التدريب الميداني، كما نُشر على موقع الشركة.',
    summaryEn:
      'MoU to strengthen IT student training and field training, as published on the company website.',
    cooperationAreas: ['field_training'],
    published: true,
    featured: true,
    displayOrder: 30,
    sourceNotes: 'battechno.com agreements section; signing date not published.',
  },
  {
    id: 'aqaba-coop',
    partnerId: 'aqaba',
    titleAr: 'اتفاقية تعاون — جامعة العقبة للتكنولوجيا',
    titleEn: 'Cooperation Agreement — Aqaba University of Technology',
    institutionAr: 'جامعة العقبة للتكنولوجيا',
    institutionEn: 'Aqaba University of Technology',
    logoImport: aqabaLogo,
    coverImport: null,
    agreementDate: null,
    category: 'cooperation',
    summaryAr: 'اتفاقية تعاون مذكورة علنًا على الموقع الإنجليزي للشركة. نطاق التدريب الميداني غير مفصّل علنًا.',
    summaryEn:
      'Cooperation agreement referenced publicly on the company English site. Field-training scope is not detailed publicly.',
    cooperationAreas: ['cooperation'],
    published: true,
    featured: false,
    displayOrder: 40,
    sourceNotes: 'battechno EN site.',
  },
  {
    id: 'mutah-coop',
    partnerId: 'mutah',
    titleAr: 'اتفاقية تعاون — جامعة مؤتة',
    titleEn: 'Cooperation Agreement — Mutah University',
    institutionAr: 'جامعة مؤتة',
    institutionEn: 'Mutah University',
    logoImport: mutahLogo,
    coverImport: mutahAgreementPhoto,
    agreementDate: null,
    category: 'cooperation',
    summaryAr: 'اتفاقية تعاون موثّقة بصورة توقيع عامة. نطاق التدريب الميداني غير مؤكد كاتفاقية FT منفصلة.',
    summaryEn:
      'Cooperation agreement documented with a public signing photograph. Field-training scope is not confirmed as a dedicated FT agreement.',
    cooperationAreas: ['cooperation'],
    published: true,
    featured: false,
    displayOrder: 50,
    sourceNotes: 'battechno image evidence; FT scope not confirmed.',
  },
  {
    id: 'tag-strategic',
    partnerId: 'tag',
    titleAr: 'مذكرة تفاهم استراتيجية — طلال أبو غزالة',
    titleEn: 'Strategic MoU — Talal Abu-Ghazaleh',
    institutionAr: 'طلال أبو غزالة',
    institutionEn: 'Talal Abu-Ghazaleh',
    logoImport: null,
    coverImport: null,
    agreementDate: null,
    category: 'strategic',
    summaryAr: 'شراكة استراتيجية في التدريب والتأهيل والتحول الرقمي والمبادرات التقنية والمعرفية.',
    summaryEn:
      'Strategic partnership on training, talent development, digital transformation, and knowledge initiatives.',
    cooperationAreas: ['strategic'],
    published: true,
    featured: false,
    displayOrder: 60,
    sourceNotes: 'battechno.com partnerships section. Not a university FT partner.',
  },
]);

export function getPublishedAgreements() {
  return [...PUBLIC_AGREEMENTS]
    .filter((a) => a.published)
    .sort((a, b) => a.displayOrder - b.displayOrder);
}

export function getFeaturedAgreements(limit = 4) {
  return getPublishedAgreements()
    .filter((a) => a.featured)
    .slice(0, limit);
}

export function getAgreementById(id) {
  return PUBLIC_AGREEMENTS.find((a) => a.id === id && a.published) ?? null;
}

export const SIGNED_AGREEMENTS_COUNT = getPublishedAgreements().length;
