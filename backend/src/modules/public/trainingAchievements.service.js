'use strict';

/**
 * Cached public Training Impact Record payload.
 * @see docs/homepage-v2/14_TRAINING_ACHIEVEMENT_RECORD.md
 */

const repo = require('./trainingAchievements.repository');
const historical = require('./historicalAchievements.service');
const homepageCms = require('./homepageCms.service');

const TTL_MS = 60_000;
let cache = { expiresAt: 0, payload: null };
let inflight = null;

function _resetTrainingAchievementsCache() {
  cache = { expiresAt: 0, payload: null };
}

async function safe(fn, fallback) {
  try {
    return await fn();
  } catch {
    return fallback;
  }
}

function emptyPlatform() {
  return {
    totalTrainees: 0,
    activeTrainees: 0,
    completedTrainees: 0,
    completedHours: 0,
    issuedLetters: 0,
    uniqueLetterRecipients: 0,
    participatingUniversities: 0,
    participatingInstitutions: 0,
    completedPrograms: 0,
  };
}

async function computePayload() {
  const [platform, universities, btec, publishedHistorical, cms] = await Promise.all([
    safe(() => repo.getGlobalPlatformStats(), emptyPlatform()),
    safe(() => repo.listUniversityAchievements(), []),
    safe(() => repo.getBtecPlatformStats(), { btecIt: null, btecBusiness: null }),
    safe(() => historical.listPublishedHistorical(), []),
    safe(() => homepageCms.getPublishedHomepageCms(), null),
  ]);

  const histSummary = historical.summarizeHistorical(publishedHistorical);
  const metricVisibility = cms?.achievementMetricVisibility || {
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

  const universityOrder = Array.isArray(cms?.achievementUniversityOrder)
    ? cms.achievementUniversityOrder
    : [];
  const orderedUniversities = [...universities].sort((a, b) => {
    const ia = universityOrder.indexOf(a.id);
    const ib = universityOrder.indexOf(b.id);
    if (ia === -1 && ib === -1) return b.totalTrainees - a.totalTrainees;
    if (ia === -1) return 1;
    if (ib === -1) return -1;
    return ia - ib;
  });

  const histBtecIt = histSummary.byCategory.find((c) => c.category === 'btec_it') || null;
  const histBtecBiz = histSummary.byCategory.find((c) => c.category === 'btec_business') || null;

  function mergeBtec(platformCat, histCat) {
    if (platformCat) return { ...platformCat, historical: histCat || null };
    if (histCat) {
      return {
        totalTrainees: histCat.trainees,
        activeTrainees: null,
        completedTrainees: histCat.completedTrainees,
        programs: histCat.records,
        completedHours: histCat.completedHours,
        issuedLetters: histCat.lettersIssued,
        practicalProjects: histCat.practicalProjects || null,
        source: 'historical',
        historical: histCat,
      };
    }
    return null;
  }

  // Combined totals only from historical rows explicitly marked excludePlatformOverlap.
  const combinable = publishedHistorical.filter((r) => r.excludePlatformOverlap);
  const combinedHint = combinable.length
    ? {
        note: 'Optional sum of platform + historical rows marked excludePlatformOverlap only',
        historicalTrainees: combinable.reduce((s, r) => s + r.trainees, 0),
        historicalCompleted: combinable.reduce((s, r) => s + r.completedTrainees, 0),
        historicalLetters: combinable.reduce((s, r) => s + r.lettersIssued, 0),
        historicalHours: combinable.reduce((s, r) => s + r.completedHours, 0),
      }
    : null;

  return {
    generatedAt: new Date().toISOString(),
    methodologyDoc: 'docs/homepage-v2/14_TRAINING_ACHIEVEMENT_RECORD.md',
    metricVisibility,
    platform: {
      ...platform,
      practicalProjects: null,
    },
    universities: orderedUniversities,
    btec: {
      it: mergeBtec(btec.btecIt, histBtecIt),
      business: mergeBtec(btec.btecBusiness, histBtecBiz),
    },
    historical: {
      ...histSummary,
      displayedSeparately: true,
    },
    combinedHint,
  };
}

async function getTrainingAchievementsPublic() {
  const now = Date.now();
  if (cache.payload && now < cache.expiresAt) return { ...cache.payload };

  if (inflight) {
    try {
      return { ...(await inflight) };
    } catch {
      return cache.payload ? { ...cache.payload } : await computePayload();
    }
  }

  inflight = (async () => {
    try {
      const payload = await computePayload();
      cache = { expiresAt: Date.now() + TTL_MS, payload };
      return payload;
    } finally {
      inflight = null;
    }
  })();

  return { ...(await inflight) };
}

async function getUniversityAchievementPublic(universityId) {
  const detail = await safe(() => repo.getUniversityDetail(universityId), null);
  if (!detail) return null;

  const [publishedHistorical, cms] = await Promise.all([
    safe(() => historical.listPublishedHistorical(), []),
    safe(() => homepageCms.getPublishedHomepageCms(), null),
  ]);

  const relatedHistorical = publishedHistorical.filter(
    (r) => r.universityId === universityId || matchesName(r, detail)
  );

  return {
    university: detail,
    partnership: null,
    historical: relatedHistorical,
    metricVisibility: cms?.achievementMetricVisibility || null,
  };
}

function matchesName(hist, uni) {
  const ar = (hist.institutionNameAr || '').trim();
  const en = (hist.institutionNameEn || '').trim().toLowerCase();
  return (
    (ar && ar === uni.nameAr) ||
    (en && uni.nameEn && en === String(uni.nameEn).toLowerCase())
  );
}

module.exports = {
  getTrainingAchievementsPublic,
  getUniversityAchievementPublic,
  _resetTrainingAchievementsCache,
  TTL_MS,
};
