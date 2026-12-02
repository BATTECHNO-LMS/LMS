const landingStatsRepository = require('./landingStats.repository');

const LANDING_STATS_TTL_MS = 60_000;

let landingStatsCache = { expiresAt: 0, payload: null };
/** Single-flight lock — concurrent homepage hits must not stampede Neon/Prisma. */
let inflight = null;

function _resetLandingStatsCache() {
  landingStatsCache = { expiresAt: 0, payload: null };
}

/**
 * Run a metric query; return fallback on failure so one bad query does not break the endpoint.
 * @template T
 * @param {() => Promise<T>} fn
 * @param {T} fallback
 * @returns {Promise<T>}
 */
async function safeMetric(fn, fallback) {
  try {
    return await fn();
  } catch {
    return fallback;
  }
}

function bumpCachedVisits() {
  if (!landingStatsCache.payload) return;
  landingStatsCache.payload = {
    ...landingStatsCache.payload,
    visitsCount: Number(landingStatsCache.payload.visitsCount || 0) + 1,
  };
}

function emptyPayload() {
  return {
    usersCount: 0,
    visitsCount: 0,
    universitiesCount: 0,
    microCredentialsCount: 0,
    cohortsCount: 0,
    assessmentsCount: 0,
    certificatesCount: 0,
    attendanceRate: 0,
    sessionsThisWeekCount: 0,
    openAssessmentsCount: 0,
    issuedCertificatesCount: 0,
    totalTraineesCount: 0,
    activeTraineesCount: 0,
    completedTraineesCount: 0,
    activeUniversitiesCount: 0,
    completedTrainingHoursCount: 0,
    completedProgramsCount: 0,
    completionDocumentsCount: 0,
    activeUniversities: [],
    activePrograms: [
      { label: 'الدورات التدريبية', progress: 0 },
      { label: 'الشهادات المصغرة', progress: 0 },
    ],
  };
}

/**
 * Sequential metrics — avoid large Promise.all fan-out that has correlated with
 * native SIGSEGV in the long-lived production process under Neon pool pressure.
 * @param {typeof landingStatsRepository} repository
 */
async function computeLandingStats(repository) {
  const visitsCount = await safeMetric(() => repository.incrementLandingVisits(), 0);
  const usersCount = await safeMetric(() => repository.countUsers(), 0);
  const universitiesCount = await safeMetric(() => repository.countUniversities(), 0);
  const microCredentialsCount = await safeMetric(() => repository.countMicroCredentials(), 0);
  const cohortsCount = await safeMetric(() => repository.countCohorts(), 0);
  const assessmentsCount = await safeMetric(() => repository.countAssessments(), 0);
  const certificatesCount = await safeMetric(() => repository.countCertificates(), 0);
  const attendanceRate = await safeMetric(() => repository.getAttendanceRate(), 0);
  const sessionsThisWeekCount = await safeMetric(() => repository.countSessionsThisWeek(), 0);
  const openAssessmentsCount = await safeMetric(() => repository.countOpenAssessments(), 0);
  const traineeCounts = await safeMetric(
    () => repository.countFieldTrainingTrainees(),
    { total: 0, active: 0, completed: 0 }
  );
  const completedTrainingHoursCount = await safeMetric(
    () => repository.sumCompletedTrainingHours(),
    0
  );
  const completionDocumentsCount = await safeMetric(
    () => repository.countCompletionDocuments(),
    0
  );
  const completedProgramsCount = await safeMetric(() => repository.countCompletedPrograms(), 0);
  const activeUniversities = await safeMetric(() => repository.listActiveUniversitiesPublic(), []);

  const credentialRate =
    microCredentialsCount > 0
      ? Math.min(100, Math.round((certificatesCount / microCredentialsCount) * 100))
      : 0;

  return {
    usersCount,
    visitsCount,
    universitiesCount,
    microCredentialsCount,
    cohortsCount,
    assessmentsCount,
    certificatesCount,
    attendanceRate,
    sessionsThisWeekCount,
    openAssessmentsCount,
    issuedCertificatesCount: certificatesCount,
    totalTraineesCount: traineeCounts.total,
    activeTraineesCount: traineeCounts.active,
    completedTraineesCount: traineeCounts.completed,
    activeUniversitiesCount: activeUniversities.length,
    completedTrainingHoursCount,
    completedProgramsCount,
    completionDocumentsCount,
    activeUniversities,
    activePrograms: [
      {
        label: 'الدورات التدريبية',
        progress: attendanceRate,
      },
      {
        label: 'الشهادات المصغرة',
        progress: credentialRate,
      },
    ],
  };
}

/**
 * Aggregate public landing metrics (no PII).
 * Increments homepage visits once per API request.
 * Metric queries are cached for 60s so the homepage does not hit Neon repeatedly per view.
 *
 * @param {typeof landingStatsRepository} [repository]
 */
async function getLandingStats(repository = landingStatsRepository) {
  const now = Date.now();
  if (landingStatsCache.payload && now < landingStatsCache.expiresAt) {
    bumpCachedVisits();
    repository.incrementLandingVisits().catch(() => {});
    return { ...landingStatsCache.payload };
  }

  if (inflight) {
    try {
      const shared = await inflight;
      bumpCachedVisits();
      repository.incrementLandingVisits().catch(() => {});
      return { ...shared };
    } catch {
      if (landingStatsCache.payload) {
        bumpCachedVisits();
        return { ...landingStatsCache.payload };
      }
      return emptyPayload();
    }
  }

  inflight = (async () => {
    try {
      const payload = await computeLandingStats(repository);
      landingStatsCache = { expiresAt: Date.now() + LANDING_STATS_TTL_MS, payload };
      return payload;
    } catch {
      if (landingStatsCache.payload) return landingStatsCache.payload;
      const fallback = emptyPayload();
      landingStatsCache = { expiresAt: Date.now() + 5_000, payload: fallback };
      return fallback;
    } finally {
      inflight = null;
    }
  })();

  const payload = await inflight;
  return { ...payload };
}

module.exports = {
  getLandingStats,
  _resetLandingStatsCache,
  LANDING_STATS_TTL_MS,
};
