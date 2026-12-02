/**
 * Homepage CMS admin — section catalog aligned with Home.jsx (revision 12).
 * Persistence: backend system_settings key homepage_cms_v1 (draft/publish).
 */

/** @typedef {{ id: string; labelAr: string; labelEn: string; componentHint: string; defaultVisible: boolean }} HomepageSectionDef */

/** @type {ReadonlyArray<HomepageSectionDef>} */
export const HOMEPAGE_SECTION_CATALOG = Object.freeze([
  { id: 'hero', labelAr: 'الواجهة الرئيسية', labelEn: 'Premium hero', componentHint: 'HomeHero', defaultVisible: true },
  { id: 'impact', labelAr: 'إحصائيات الأثر', labelEn: 'Impact statistics', componentHint: 'ImpactStatsSection', defaultVisible: true },
  { id: 'active-universities', labelAr: 'الجامعات المفعّلة', labelEn: 'Active universities', componentHint: 'ActiveUniversitiesSection', defaultVisible: true },
  { id: 'partners', labelAr: 'الشركاء الأكاديميون', labelEn: 'Academic partners', componentHint: 'AcademicPartnersSection', defaultVisible: true },
  { id: 'agreements', labelAr: 'الاتفاقيات ومذكرات التفاهم', labelEn: 'Agreements & MoUs', componentHint: 'AgreementsSection', defaultVisible: true },
  { id: 'events', labelAr: 'الفعاليات والأنشطة', labelEn: 'Events & activities', componentHint: 'EventsSection', defaultVisible: true },
  { id: 'pathways', labelAr: 'مسارات التدريب', labelEn: 'Training pathways', componentHint: 'TrainingPathwaysSection + FT', defaultVisible: true },
  { id: 'btec', labelAr: 'BTEC', labelEn: 'BTEC IT & Business', componentHint: 'BtecAppliedSection', defaultVisible: true },
  { id: 'micro-credentials', labelAr: 'الشهادات المصغّرة', labelEn: 'Micro-credentials', componentHint: 'MicroCredentialsSection', defaultVisible: true },
  { id: 'news', labelAr: 'آخر الأخبار', labelEn: 'Latest news', componentHint: 'AcademicNewsSection', defaultVisible: true },
  { id: 'achievements', labelAr: 'سجل الإنجازات التدريبية', labelEn: 'Training Impact Record', componentHint: 'TrainingImpactRecordSection', defaultVisible: true },
  { id: 'gallery', labelAr: 'معرض الصور', labelEn: 'Photo gallery', componentHint: 'PhotoGallerySection', defaultVisible: true },
  { id: 'partnership-cta', labelAr: 'دعوة الشراكة', labelEn: 'Partnership CTA', componentHint: 'PartnershipCtaSection', defaultVisible: true },
  { id: 'faq', labelAr: 'الأسئلة الشائعة', labelEn: 'FAQ', componentHint: 'FaqSection', defaultVisible: true },
  { id: 'footer', labelAr: 'التذييل', labelEn: 'Footer', componentHint: 'HomeFooter', defaultVisible: true },
]);

export const HOMEPAGE_CONTENT_AREAS = Object.freeze([
  { id: 'stats', labelAr: 'إحصائيات الأثر', labelEn: 'Impact statistics', source: 'GET /public/landing-stats + docs/12' },
  { id: 'active-universities', labelAr: 'الجامعات المفعّلة', labelEn: 'Active universities', source: 'landing-stats.activeUniversities' },
  { id: 'partners', labelAr: 'الشركاء الأكاديميون', labelEn: 'Academic partners', source: 'academicPartners.register.js' },
  { id: 'agreements', labelAr: 'الاتفاقيات', labelEn: 'Agreements', source: 'agreements.register.js + CMS overlay' },
  { id: 'events', labelAr: 'الفعاليات', labelEn: 'Events', source: 'events.register.js + CMS overlay' },
  { id: 'news', labelAr: 'الأخبار', labelEn: 'News', source: 'news.register.js + CMS overlay' },
  { id: 'pathways', labelAr: 'مسارات التدريب', labelEn: 'Training pathways', source: 'i18n landing.json' },
  { id: 'btec', labelAr: 'BTEC', labelEn: 'BTEC', source: 'i18n + BtecAppliedSection' },
  { id: 'micro-credentials', labelAr: 'الشهادات المصغّرة', labelEn: 'Micro-credentials', source: 'i18n + MicroCredentialsSection' },
  { id: 'gallery', labelAr: 'المعرض', labelEn: 'Gallery', source: 'gallery.register.js' },
  { id: 'achievements', labelAr: 'سجل الإنجازات', labelEn: 'Training Impact Record', source: 'GET /public/training-achievements + historical CMS' },
]);

export const HOMEPAGE_REGISTER_SOURCE = 'frontend/src/features/homepage/';

export const HOMEPAGE_I18N_PATHS = [
  'frontend/src/i18n/locales/ar/landing.json',
  'frontend/src/i18n/locales/en/landing.json',
];

export const HOMEPAGE_DOC_PATHS = [
  'docs/homepage-v2/02_ACADEMIC_PARTNERSHIP_REGISTER.md',
  'docs/homepage-v2/03_PUBLIC_STATISTICS_DEFINITIONS.md',
  'docs/homepage-v2/12_CONTENT_ARCHITECTURE_REVISION.md',
  'docs/homepage-v2/13_HOMEPAGE_CMS_SCHEMA_PROPOSAL.md',
  'docs/homepage-v2/14_TRAINING_ACHIEVEMENT_RECORD.md',
  'docs/homepage-v2/15_HISTORICAL_ACHIEVEMENTS_SCHEMA_PROPOSAL.md',
];
