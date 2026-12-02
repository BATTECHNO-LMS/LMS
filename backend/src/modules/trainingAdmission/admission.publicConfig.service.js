'use strict';

const { listCampaigns } = require('./admission.campaigns.service');
const { prisma } = require('../../config/db');

const DEFAULT_PATHWAYS = [
  {
    code: 'web-dev',
    name_ar: 'تطوير الويب',
    name_en: 'Web Development',
    categories: ['BTEC_IT', 'UNIVERSITY_FT'],
  },
  {
    code: 'software-dev',
    name_ar: 'تطوير البرمجيات',
    name_en: 'Software Development',
    categories: ['BTEC_IT', 'UNIVERSITY_FT'],
  },
  {
    code: 'cybersecurity',
    name_ar: 'الأمن السيبراني',
    name_en: 'Cybersecurity',
    categories: ['BTEC_IT'],
  },
  {
    code: 'digital-marketing',
    name_ar: 'التسويق الرقمي',
    name_en: 'Digital Marketing',
    categories: ['BTEC_BUSINESS'],
  },
  {
    code: 'business-mgmt',
    name_ar: 'إدارة الأعمال',
    name_en: 'Business Management',
    categories: ['BTEC_BUSINESS'],
  },
  {
    code: 'field-training-general',
    name_ar: 'التدريب الميداني الجامعي',
    name_en: 'University Field Training',
    categories: ['UNIVERSITY_FT'],
  },
];

async function ensureDefaultPathways() {
  for (const p of DEFAULT_PATHWAYS) {
    await prisma.admission_pathways.upsert({
      where: { code: p.code },
      create: {
        code: p.code,
        name_ar: p.name_ar,
        name_en: p.name_en,
        categories: p.categories,
        delivery_modes: ['FACE_TO_FACE', 'HYBRID'],
        is_active: true,
      },
      update: { is_active: true, updated_at: new Date() },
    });
  }
}

async function getPublicConfig(preselectCategory) {
  try {
    await ensureDefaultPathways();
  } catch {
    /* tables may not exist yet in environments without migration */
  }

  let campaigns = [];
  let pathways = [];
  let schools = [];
  try {
    campaigns = await listCampaigns({ publicOnly: true });
    pathways = await prisma.admission_pathways.findMany({
      where: { is_active: true },
      orderBy: { display_order: 'asc' },
    });
    schools = await prisma.admission_schools.findMany({
      where: { is_active: true, is_verified: true },
      select: {
        id: true,
        name_ar: true,
        name_en: true,
        governorate: true,
        supports_btec_it: true,
        supports_btec_biz: true,
      },
      orderBy: { name_ar: 'asc' },
    });
  } catch {
    campaigns = [];
    pathways = DEFAULT_PATHWAYS.map((p, i) => ({
      id: `seed-${p.code}`,
      ...p,
      delivery_modes: ['FACE_TO_FACE'],
      is_active: true,
      display_order: i,
    }));
  }

  const categories = [
    { code: 'UNIVERSITY_FT', nameAr: 'طالب جامعي — تدريب ميداني', nameEn: 'University student — Field Training' },
    { code: 'BTEC_IT', nameAr: 'طالب BTEC — تكنولوجيا المعلومات', nameEn: 'BTEC student — Information Technology' },
    { code: 'BTEC_BUSINESS', nameAr: 'طالب BTEC — الأعمال', nameEn: 'BTEC student — Business' },
  ];

  return {
    timezone: 'Asia/Amman',
    preselectCategory: preselectCategory || null,
    categories,
    campaigns: campaigns.map((c) => ({
      id: c.id,
      code: c.code,
      nameAr: c.name_ar,
      nameEn: c.name_en,
      categories: c.categories,
      deliveryModes: c.delivery_modes,
      opensAt: c.opens_at,
      closesAt: c.closes_at,
      pathways: (c.pathways || []).map((p) => ({
        id: p.id,
        code: p.code,
        nameAr: p.name_ar,
        nameEn: p.name_en,
        categories: p.categories,
        deliveryModes: p.delivery_modes,
      })),
    })),
    pathways: pathways.map((p) => ({
      id: p.id,
      code: p.code,
      nameAr: p.name_ar,
      nameEn: p.name_en,
      categories: p.categories,
      deliveryModes: p.delivery_modes || ['FACE_TO_FACE'],
    })),
    schools,
    hours: { min: 80, max: 300, step: 10, default: 160 },
    deliveryModes: [
      { code: 'FACE_TO_FACE', nameAr: 'وجاهي', nameEn: 'Face-to-face' },
      { code: 'ONLINE', nameAr: 'عن بُعد', nameEn: 'Online' },
      { code: 'HYBRID', nameAr: 'مدمج', nameEn: 'Hybrid' },
    ],
    timePeriods: [
      { code: 'morning', nameAr: 'صباح', nameEn: 'Morning' },
      { code: 'midday', nameAr: 'ظهر', nameEn: 'Midday' },
      { code: 'afternoon', nameAr: 'بعد الظهر', nameEn: 'Afternoon' },
      { code: 'evening', nameAr: 'مساء', nameEn: 'Evening' },
      { code: 'any', nameAr: 'أي فترة', nameEn: 'Any period' },
    ],
    disclaimer:
      'Submitting an application does not guarantee acceptance or a reserved training seat.',
  };
}

module.exports = { getPublicConfig, ensureDefaultPathways, DEFAULT_PATHWAYS };
