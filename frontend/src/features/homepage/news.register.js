/**
 * Latest News register — public, bilingual articles.
 * Prefer CMS overlay items when published; register is the verified baseline.
 */

import { getPartnerById } from './academicPartners.register.js';

/**
 * @typedef {Object} PublicNewsArticle
 * @property {string} id
 * @property {string} titleAr
 * @property {string} titleEn
 * @property {string} summaryAr
 * @property {string} summaryEn
 * @property {string} bodyAr
 * @property {string} bodyEn
 * @property {string | null} coverImport
 * @property {string | null} publishedAt
 * @property {'partnership' | 'platform' | 'training' | 'institutional' | 'achievement'} category
 * @property {string | null} partnerId
 * @property {boolean} featured
 * @property {boolean} published
 * @property {number} displayOrder
 * @property {string} sourceLabelAr
 * @property {string} sourceLabelEn
 */

/** @type {ReadonlyArray<PublicNewsArticle>} */
export const PUBLIC_NEWS = Object.freeze([
  {
    id: 'news-aau-agreement',
    titleAr: 'اتفاقية تعاون مع جامعة عمّان الأهلية',
    titleEn: 'Cooperation agreement with Al-Ahliyya Amman University',
    summaryAr: 'إعلان عام عن تعاون يشمل التدريب الميداني والدراسة الثنائية والشهادات المصغّرة.',
    summaryEn: 'Public announcement of cooperation covering field training, dual study, and micro-credentials.',
    bodyAr:
      'أُعلن عن اتفاقية تعاون بين شركة الرجل الوطواط للتكنولوجيا وجامعة عمّان الأهلية، وتشمل مسارات التدريب الميداني والدراسة الثنائية والشهادات المصغّرة وفق ما نُشر في التغطية الصحفية العامة.',
    bodyEn:
      'A cooperation agreement between BATMAN TECHNOLOGY and Al-Ahliyya Amman University was announced publicly, covering field training, dual study, and micro-credentials as reported in public press coverage.',
    coverImport: null,
    publishedAt: '2026-10-19',
    category: 'partnership',
    partnerId: 'aau',
    featured: true,
    published: true,
    displayOrder: 10,
    sourceLabelAr: 'الدستور / تأكيد المالك',
    sourceLabelEn: 'Addustour / owner confirmation',
  },
  {
    id: 'news-isra-agreement',
    titleAr: 'اتفاقية تعاون مع جامعة الإسراء',
    titleEn: 'Cooperation agreement with Isra University',
    summaryAr: 'تعاون مؤكد في التدريب الميداني والدراسة الثنائية لتخصصات تكنولوجيا المعلومات.',
    summaryEn: 'Confirmed cooperation on field training and dual study for IT programmes.',
    bodyAr:
      'أُعلن عن اتفاقية تعاون مع جامعة الإسراء لدعم التدريب الميداني والدراسة الثنائية في تكنولوجيا المعلومات، وفق التغطية الصحفية العامة وتأكيد المالك.',
    bodyEn:
      'A cooperation agreement with Isra University was announced to support field training and dual study in information technology, per public press coverage and owner confirmation.',
    coverImport: null,
    publishedAt: '2026-10-11',
    category: 'partnership',
    partnerId: 'isra',
    featured: true,
    published: true,
    displayOrder: 20,
    sourceLabelAr: 'الدستور / تأكيد المالك',
    sourceLabelEn: 'Addustour / owner confirmation',
  },
  {
    id: 'news-ttu-mou',
    titleAr: 'مذكرة تفاهم مع جامعة الطفيلة التقنية',
    titleEn: 'MoU with Tafila Technical University',
    summaryAr: 'إطار للتعاون في تدريب طلبة تكنولوجيا المعلومات ودعم التدريب الميداني.',
    summaryEn: 'A framework for IT student training and field-training support.',
    bodyAr:
      'نشرت الشركة مذكرة تفاهم مع جامعة الطفيلة التقنية لتعزيز تدريب وتأهيل طلبة تكنولوجيا المعلومات وربط المعرفة الأكاديمية بمتطلبات سوق العمل عبر التطبيق العملي.',
    bodyEn:
      'The company published an MoU with Tafila Technical University to strengthen IT student training and connect academic knowledge with labour-market needs through practical application.',
    coverImport: null,
    publishedAt: null,
    category: 'partnership',
    partnerId: 'ttu',
    featured: false,
    published: true,
    displayOrder: 30,
    sourceLabelAr: 'battechno.com',
    sourceLabelEn: 'battechno.com',
  },
  {
    id: 'news-certiport',
    titleAr: 'اعتماد مركز اختبارات Certiport',
    titleEn: 'Certiport Authorized Testing Center accreditation',
    summaryAr: 'اعتماد شركة الرجل الوطواط للتكنولوجيا كمركز اختبارات معتمد (سبتمبر ٢٠٢٦).',
    summaryEn: 'BATMAN TECHNOLOGY accredited as an authorized testing center (September 2026).',
    bodyAr:
      'حصلت شركة الرجل الوطواط للتكنولوجيا على اعتماد مركز اختبارات Certiport – Pearson VUE. هذا الاعتماد يخص الشركة ولا يعني تلقائيًا منح مؤهلات عبر منصة إي بروجيكتو.',
    bodyEn:
      'BATMAN TECHNOLOGY received Certiport – Pearson VUE Authorized Testing Center accreditation. This is a company-level accreditation and does not automatically mean EPROJECTO awards vendor qualifications.',
    coverImport: null,
    publishedAt: '2026-09-01',
    category: 'institutional',
    partnerId: null,
    featured: false,
    published: true,
    displayOrder: 40,
    sourceLabelAr: 'battechno.com',
    sourceLabelEn: 'battechno.com',
  },
]);

export function getPublishedNews() {
  return [...PUBLIC_NEWS].filter((n) => n.published).sort((a, b) => a.displayOrder - b.displayOrder);
}

export function getLatestNews(limit = 4) {
  return getPublishedNews().slice(0, limit);
}

export function getNewsById(id) {
  return PUBLIC_NEWS.find((n) => n.id === id && n.published) ?? null;
}

export function getNewsByCategory(category) {
  return getPublishedNews().filter((n) => n.category === category);
}

export function getRelatedNews(articleId, limit = 3) {
  const current = getNewsById(articleId);
  if (!current) return [];
  return getPublishedNews()
    .filter((n) => n.id !== articleId && (n.category === current.category || n.partnerId === current.partnerId))
    .slice(0, limit);
}

export function resolveNewsPartner(article) {
  return article?.partnerId ? getPartnerById(article.partnerId) : null;
}
