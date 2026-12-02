/**
 * Homepage CMS admin — static section catalog (Homepage 2.0).
 * Visibility toggles here are in-memory until owner-approved persistence exists.
 * @see docs/homepage-v2/05_HOMEPAGE_ARCHITECTURE.md
 */

/** @typedef {{ id: string; labelAr: string; labelEn: string; componentHint: string; defaultVisible: boolean }} HomepageSectionDef */

/** @type {ReadonlyArray<HomepageSectionDef>} */
export const HOMEPAGE_SECTION_CATALOG = Object.freeze([
  { id: 'nav', labelAr: 'القائمة العائمة', labelEn: 'Floating nav', componentHint: 'HeroFloatingNav', defaultVisible: true },
  { id: 'hero', labelAr: 'الواجهة الرئيسية', labelEn: 'Hero', componentHint: 'HomeHero', defaultVisible: true },
  { id: 'hero-stats', labelAr: 'شريط الإحصائيات', labelEn: 'Live impact strip', componentHint: 'LandingStats (inline)', defaultVisible: true },
  { id: 'ecosystem', labelAr: 'منظومة BAT TECHNO', labelEn: 'Ecosystem band', componentHint: 'TBD', defaultVisible: false },
  { id: 'initiative-100k', labelAr: 'مبادرة 100 ألف', labelEn: '100k initiative', componentHint: 'InitiativeBand (planned)', defaultVisible: false },
  { id: 'entry-portals', labelAr: 'بوابات الدخول', labelEn: 'Entry portals', componentHint: 'EntryPortalsSection', defaultVisible: true },
  { id: 'portals', labelAr: 'البطاقات التفصيلية', labelEn: 'Portal cards', componentHint: 'PortalsSection', defaultVisible: true },
  { id: 'lifecycle', labelAr: 'دورة الحياة الأكاديمية', labelEn: 'Lifecycle', componentHint: 'LifecycleSection', defaultVisible: true },
  { id: 'partners-ft', labelAr: 'شركاء التدريب الميداني', labelEn: 'FT partners', componentHint: 'PartnersSection (FT-CONF)', defaultVisible: true },
  { id: 'partners-collab', labelAr: 'التعاون والاعتراف', labelEn: 'Collaboration row', componentHint: 'PartnersSection (COOP/COLLAB)', defaultVisible: true },
  { id: 'strategic', labelAr: 'الشركاء الاستراتيجيون', labelEn: 'Strategic partners', componentHint: 'PartnersSection (STRATEGIC)', defaultVisible: true },
  { id: 'features', labelAr: 'قدرات المنصة', labelEn: 'Features', componentHint: 'FeaturesSection', defaultVisible: true },
  { id: 'qualifications', labelAr: 'المؤهلات والشهادات', labelEn: 'Qualifications', componentHint: 'QualificationsSection (planned)', defaultVisible: false },
  { id: 'trust', labelAr: 'الثقة والأمان', labelEn: 'Trust', componentHint: 'TrustSection', defaultVisible: true },
  { id: 'stats-wide', labelAr: 'إحصائيات بعرض كامل', labelEn: 'Wide stats', componentHint: 'LandingStats (grid)', defaultVisible: false },
  { id: 'cta', labelAr: 'دعوة للتسجيل', labelEn: 'CTA', componentHint: 'CTASection', defaultVisible: true },
  { id: 'footer', labelAr: 'التذييل', labelEn: 'Footer', componentHint: 'HomeFooter', defaultVisible: true },
]);

export const HOMEPAGE_REGISTER_SOURCE = 'frontend/src/features/homepage/academicPartners.register.js';

export const HOMEPAGE_I18N_PATHS = [
  'frontend/src/i18n/locales/ar/landing.json',
  'frontend/src/i18n/locales/en/landing.json',
];

export const HOMEPAGE_DOC_PATHS = [
  'docs/homepage-v2/02_ACADEMIC_PARTNERSHIP_REGISTER.md',
  'docs/homepage-v2/03_PUBLIC_STATISTICS_DEFINITIONS.md',
  'docs/homepage-v2/05_HOMEPAGE_ARCHITECTURE.md',
  'docs/homepage-v2/07_CMS_IMPLEMENTATION.md',
  'docs/homepage-v2/08_DATABASE_COMPATIBILITY_AND_SECURITY.md',
];