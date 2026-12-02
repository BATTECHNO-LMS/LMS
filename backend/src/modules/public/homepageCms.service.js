'use strict';

/**
 * Homepage CMS overlay persisted in system_settings (no schema migration).
 * Draft never leaves admin APIs; public reads published only.
 * @see docs/homepage-v2/12_CONTENT_ARCHITECTURE_REVISION.md
 */

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');

const SETTING_KEY = 'homepage_cms_v1';

const DEFAULT_SECTION_ORDER = [
  'hero',
  'impact',
  'active-universities',
  'partners',
  'agreements',
  'events',
  'pathways',
  'btec',
  'micro-credentials',
  'news',
  'achievements',
  'gallery',
  'partnership-cta',
  'faq',
  'footer',
];

const DEFAULT_ACHIEVEMENT_METRIC_VISIBILITY = {
  totalTrainees: true,
  activeTrainees: true,
  completedTrainees: true,
  issuedLetters: true,
  uniqueLetterRecipients: true,
  completedHours: true,
  participatingUniversities: true,
  participatingInstitutions: true,
  completedPrograms: true,
  btecIt: true,
  btecBusiness: true,
  universityBreakdown: true,
  historicalSeparate: true,
};

function defaultDocument() {
  return {
    version: 1,
    draft: {
      sectionVisibility: Object.fromEntries(DEFAULT_SECTION_ORDER.map((id) => [id, true])),
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      agreements: [],
      events: [],
      news: [],
      gallery: [],
      achievements: [],
      achievementMetricVisibility: { ...DEFAULT_ACHIEVEMENT_METRIC_VISIBILITY },
      achievementUniversityOrder: [],
      updatedAt: null,
      updatedBy: null,
    },
    published: null,
    publishedAt: null,
    publishedBy: null,
  };
}

async function readRaw() {
  const row = await prisma.system_settings.findUnique({
    where: { setting_key: SETTING_KEY },
    select: { setting_value: true },
  });
  if (!row?.setting_value) return defaultDocument();
  const value = row.setting_value;
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return { ...defaultDocument(), ...value };
  }
  if (typeof value === 'string') {
    try {
      return { ...defaultDocument(), ...JSON.parse(value) };
    } catch {
      return defaultDocument();
    }
  }
  return defaultDocument();
}

async function writeRaw(doc) {
  await prisma.system_settings.upsert({
    where: { setting_key: SETTING_KEY },
    create: { setting_key: SETTING_KEY, setting_value: doc },
    update: { setting_value: doc, updated_at: new Date() },
  });
}

/** Public: published overlay only (or null). */
async function getPublishedHomepageCms() {
  const doc = await readRaw();
  if (!doc.published) {
    return {
      sectionVisibility: Object.fromEntries(DEFAULT_SECTION_ORDER.map((id) => [id, true])),
      sectionOrder: [...DEFAULT_SECTION_ORDER],
      agreements: [],
      events: [],
      news: [],
      gallery: [],
      achievements: [],
      achievementMetricVisibility: { ...DEFAULT_ACHIEVEMENT_METRIC_VISIBILITY },
      achievementUniversityOrder: [],
      publishedAt: null,
    };
  }
  return {
    ...doc.published,
    achievementMetricVisibility: {
      ...DEFAULT_ACHIEVEMENT_METRIC_VISIBILITY,
      ...(doc.published.achievementMetricVisibility || {}),
    },
    achievementUniversityOrder: doc.published.achievementUniversityOrder || [],
    publishedAt: doc.publishedAt,
  };
}

/** Admin: full draft + published metadata. */
async function getHomepageCmsAdmin() {
  return readRaw();
}

async function saveHomepageCmsDraft(patch, actorUserId) {
  const doc = await readRaw();
  const nextDraft = {
    ...doc.draft,
    ...(patch && typeof patch === 'object' ? patch : {}),
    updatedAt: new Date().toISOString(),
    updatedBy: actorUserId || null,
  };
  if (patch?.sectionOrder && !Array.isArray(patch.sectionOrder)) {
    throw new ApiError(400, 'sectionOrder must be an array');
  }
  const next = { ...doc, draft: nextDraft };
  await writeRaw(next);
  return next;
}

async function publishHomepageCms(actorUserId) {
  const doc = await readRaw();
  const published = {
    sectionVisibility: { ...doc.draft.sectionVisibility },
    sectionOrder: [...(doc.draft.sectionOrder || DEFAULT_SECTION_ORDER)],
    agreements: [...(doc.draft.agreements || [])],
    events: [...(doc.draft.events || [])],
    news: [...(doc.draft.news || [])],
    gallery: [...(doc.draft.gallery || [])],
    achievements: [...(doc.draft.achievements || [])],
    achievementMetricVisibility: {
      ...DEFAULT_ACHIEVEMENT_METRIC_VISIBILITY,
      ...(doc.draft.achievementMetricVisibility || {}),
    },
    achievementUniversityOrder: [...(doc.draft.achievementUniversityOrder || [])],
  };
  const next = {
    ...doc,
    published,
    publishedAt: new Date().toISOString(),
    publishedBy: actorUserId || null,
  };
  await writeRaw(next);
  return next;
}

module.exports = {
  SETTING_KEY,
  DEFAULT_SECTION_ORDER,
  DEFAULT_ACHIEVEMENT_METRIC_VISIBILITY,
  getPublishedHomepageCms,
  getHomepageCmsAdmin,
  saveHomepageCmsDraft,
  publishHomepageCms,
};
