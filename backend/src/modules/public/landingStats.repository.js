const { Prisma } = require('@prisma/client');
const { prisma } = require('../../config/db');
const {
  publicUniversityNotExcludedWhere,
  publicUniversitySqlNotExcluded,
} = require('../../shared/universities/publicUniversityExclusion');

const LANDING_VISITS_KEY = 'landing_page_visits';

/**
 * Atomically increment homepage visit counter in system_settings.
 * @returns {Promise<number>}
 */
async function incrementLandingVisits() {
  // Prefer Prisma read/modify/write over concurrent raw JSONB upsert — the raw path
  // correlated with production SIGSEGV under homepage request storms.
  const existing = await prisma.system_settings.findUnique({
    where: { setting_key: LANDING_VISITS_KEY },
    select: { id: true, setting_value: true },
  });
  const raw = existing?.setting_value;
  const current = Number(raw == null ? 0 : raw);
  const next = (Number.isFinite(current) ? current : 0) + 1;
  await prisma.system_settings.upsert({
    where: { setting_key: LANDING_VISITS_KEY },
    create: { setting_key: LANDING_VISITS_KEY, setting_value: next },
    update: { setting_value: next, updated_at: new Date() },
  });
  return next;
}

/** @returns {Promise<number>} */
async function countUsers() {
  return prisma.users.count({ where: { status: 'active' } });
}

/** @returns {Promise<number>} */
async function countUniversities() {
  return prisma.universities.count({
    where: {
      status: 'active',
      ...publicUniversityNotExcludedWhere(),
    },
  });
}

/** @returns {Promise<number>} */
async function countMicroCredentials() {
  return prisma.micro_credentials.count();
}

/** @returns {Promise<number>} */
async function countCohorts() {
  return prisma.cohorts.count();
}

/** @returns {Promise<number>} */
async function countAssessments() {
  return prisma.assessments.count();
}

/** @returns {Promise<number>} */
async function countCertificates() {
  return prisma.certificates.count({ where: { status: 'issued' } });
}

/** @returns {Promise<number>} */
async function countIssuedCertificates() {
  return prisma.certificates.count({ where: { status: 'issued' } });
}

/**
 * Present + late records / total attendance records × 100 (rounded).
 * @returns {Promise<number>}
 */
async function getAttendanceRate() {
  const [attendedCount, totalCount] = await Promise.all([
    prisma.attendance_records.count({
      where: { attendance_status: { in: ['present', 'late'] } },
    }),
    prisma.attendance_records.count(),
  ]);

  if (totalCount === 0) return 0;
  return Math.round((attendedCount / totalCount) * 100);
}

/**
 * Sessions with session_date in the current calendar week (Mon–Sun, server local time).
 * @returns {Promise<number>}
 */
async function countSessionsThisWeek() {
  const { weekStart, weekEnd } = getCurrentWeekBounds();
  return prisma.sessions.count({
    where: {
      session_date: {
        gte: weekStart,
        lt: weekEnd,
      },
    },
  });
}

/**
 * Assessments currently open for students (published or open status).
 * @returns {Promise<number>}
 */
async function countOpenAssessments() {
  return prisma.assessments.count({
    where: { status: { in: ['open', 'published'] } },
  });
}

/**
 * QA reviews marked resolved or closed / total reviews × 100 (rounded).
 * @returns {Promise<number>}
 */
async function getQaCompletionRate() {
  const [completedCount, totalCount] = await Promise.all([
    prisma.qa_reviews.count({ where: { status: { in: ['resolved', 'closed'] } } }),
    prisma.qa_reviews.count(),
  ]);

  if (totalCount === 0) return 0;
  return Math.round((completedCount / totalCount) * 100);
}

function getCurrentWeekBounds() {
  const now = new Date();
  const weekStart = new Date(now);
  weekStart.setHours(0, 0, 0, 0);
  const day = weekStart.getDay();
  const daysFromMonday = day === 0 ? 6 : day - 1;
  weekStart.setDate(weekStart.getDate() - daysFromMonday);

  const weekEnd = new Date(weekStart);
  weekEnd.setDate(weekEnd.getDate() + 7);

  return { weekStart, weekEnd };
}

/**
 * SQL fragment: approved FT applications for active users with role `student`.
 * Prisma has no relation from applications → users; join explicitly.
 * See docs/homepage-v2/12_CONTENT_ARCHITECTURE_REVISION.md.
 */
const APPROVED_STUDENT_APP_SQL = Prisma.sql`
  FROM field_training_applications fta
  INNER JOIN users u ON u.id = fta.student_id
  INNER JOIN user_roles ur ON ur.user_id = u.id
  INNER JOIN roles r ON r.id = ur.role_id AND r.code = 'student'
  WHERE fta.status = 'approved'::field_training_application_status
    AND u.status = 'active'::user_status
`;

/**
 * Distinct approved FT trainees (student role only).
 * @returns {Promise<{ total: number, active: number, completed: number }>}
 */
async function countFieldTrainingTrainees() {
  const [totalRows, activeRows, completedRows] = await Promise.all([
    prisma.$queryRaw`
      SELECT COUNT(DISTINCT fta.student_id)::int AS count
      ${APPROVED_STUDENT_APP_SQL}
    `,
    prisma.$queryRaw`
      SELECT COUNT(DISTINCT fta.student_id)::int AS count
      ${APPROVED_STUDENT_APP_SQL}
        AND fta.completion_letter_issued_at IS NULL
        AND fta.training_status IN (
          'pre_assessment_pending'::field_training_training_status,
          'pre_assessment_completed'::field_training_training_status,
          'ready_for_training'::field_training_training_status,
          'in_training'::field_training_training_status,
          'task_pending'::field_training_training_status,
          'task_submitted'::field_training_training_status,
          'post_assessment_pending'::field_training_training_status,
          'post_assessment_completed'::field_training_training_status,
          'eligible_for_completion'::field_training_training_status
        )
    `,
    prisma.$queryRaw`
      SELECT COUNT(DISTINCT fta.student_id)::int AS count
      ${APPROVED_STUDENT_APP_SQL}
        AND (
          fta.training_status = 'completed'::field_training_training_status
          OR fta.completion_letter_issued_at IS NOT NULL
        )
    `,
  ]);
  return {
    total: Number(totalRows[0]?.count || 0),
    active: Number(activeRows[0]?.count || 0),
    completed: Number(completedRows[0]?.count || 0),
  };
}

/** @returns {Promise<number>} */
async function sumCompletedTrainingHours() {
  const rows = await prisma.$queryRaw`
    SELECT COALESCE(SUM(fta.completed_training_hours), 0)::int AS hours
    ${APPROVED_STUDENT_APP_SQL}
  `;
  return Number(rows[0]?.hours || 0);
}

/** @returns {Promise<number>} */
async function countCompletionDocuments() {
  const rows = await prisma.$queryRaw`
    SELECT COUNT(*)::int AS count
    ${APPROVED_STUDENT_APP_SQL}
      AND fta.completion_letter_issued_at IS NOT NULL
  `;
  return Number(rows[0]?.count || 0);
}

/** @returns {Promise<number>} */
async function countCompletedPrograms() {
  const [archivedOpps, completedTraining] = await Promise.all([
    prisma.field_training_opportunities.count({ where: { status: 'archived' } }),
    prisma.training_programs.count({
      where: { status: { in: ['COMPLETED', 'ARCHIVED'] } },
    }),
  ]);
  return archivedOpps + completedTraining;
}

/**
 * Active universities: status=active and (FT opportunity published/in_progress/archived
 * OR approved FT trainee with matching primary_university_id).
 * @returns {Promise<Array<{ id: string, nameAr: string, nameEn: string | null, logoUrl: string | null, website: string | null }>>}
 */
async function listActiveUniversitiesPublic() {
  const rows = await prisma.$queryRaw`
    SELECT
      un.id,
      un.name AS "nameAr",
      un.name_en AS "nameEn",
      un.logo_url AS "logoUrl",
      un.website
    FROM universities un
    WHERE un.status = 'active'::university_status
      ${publicUniversitySqlNotExcluded('un')}
      AND (
        EXISTS (
          SELECT 1 FROM field_training_opportunities o
          WHERE o.university_id = un.id
            AND o.status IN (
              'published'::field_training_opportunity_status,
              'in_progress'::field_training_opportunity_status,
              'archived'::field_training_opportunity_status
            )
        )
        OR EXISTS (
          SELECT 1
          FROM field_training_applications fta
          INNER JOIN users u ON u.id = fta.student_id
          INNER JOIN user_roles ur ON ur.user_id = u.id
          INNER JOIN roles r ON r.id = ur.role_id AND r.code = 'student'
          WHERE fta.status = 'approved'::field_training_application_status
            AND u.status = 'active'::user_status
            AND u.primary_university_id = un.id
        )
      )
    ORDER BY un.name ASC
  `;
  return rows.map((r) => ({
    id: r.id,
    nameAr: r.nameAr,
    nameEn: r.nameEn,
    logoUrl: r.logoUrl,
    website: r.website,
  }));
}

module.exports = {
  incrementLandingVisits,
  countUsers,
  countUniversities,
  countMicroCredentials,
  countCohorts,
  countAssessments,
  countCertificates,
  countIssuedCertificates,
  getAttendanceRate,
  countSessionsThisWeek,
  countOpenAssessments,
  getQaCompletionRate,
  countFieldTrainingTrainees,
  sumCompletedTrainingHours,
  countCompletionDocuments,
  countCompletedPrograms,
  listActiveUniversitiesPublic,
};
