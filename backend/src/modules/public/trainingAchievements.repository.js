'use strict';

/**
 * Public Training Impact Record aggregates (no PII).
 * @see docs/homepage-v2/14_TRAINING_ACHIEVEMENT_RECORD.md
 */

const { Prisma } = require('@prisma/client');
const { prisma } = require('../../config/db');
const {
  publicUniversitySqlNotExcluded,
  publicAchievementResolvedUniversitySqlNotExcluded,
} = require('../../shared/universities/publicUniversityExclusion');

/** Shared trainee filter — embedded after FROM/JOIN clauses that alias fta/u. */
const STUDENT_FILTER = Prisma.sql`
  fta.status = 'approved'::field_training_application_status
  AND u.status = 'active'::user_status
  AND EXISTS (
    SELECT 1 FROM user_roles ur
    INNER JOIN roles r ON r.id = ur.role_id AND r.code = 'student'
    WHERE ur.user_id = u.id
  )
`;

const UNI_ID = Prisma.sql`COALESCE(o.university_id, u.primary_university_id)`;

/** Canonical activity year for historical FT rows (completed/archived included). */
const ACTIVITY_YEAR = Prisma.sql`EXTRACT(YEAR FROM COALESCE(fta.completion_letter_issued_at, fta.updated_at, fta.created_at))::int`;

const ACTIVE_STATUSES = Prisma.sql`
  fta.training_status IN (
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
`;

function yearFilterSql(year) {
  if (year == null || year === '' || year === 'all') return Prisma.empty;
  const y = Number(year);
  if (!Number.isInteger(y) || y < 2000 || y > 2100) return Prisma.empty;
  return Prisma.sql`AND ${ACTIVITY_YEAR} = ${y}`;
}

function letterYearFilterSql(year) {
  if (year == null || year === '' || year === 'all') return Prisma.empty;
  const y = Number(year);
  if (!Number.isInteger(y) || y < 2000 || y > 2100) return Prisma.empty;
  return Prisma.sql`AND EXTRACT(YEAR FROM COALESCE(l.issued_at, l.created_at))::int = ${y}`;
}

async function listActivityYears() {
  const rows = await prisma.$queryRaw`
    SELECT DISTINCT ${ACTIVITY_YEAR} AS year
    FROM field_training_applications fta
    INNER JOIN users u ON u.id = fta.student_id
    WHERE ${STUDENT_FILTER}
      AND ${ACTIVITY_YEAR} IS NOT NULL
    ORDER BY year DESC
  `;
  return rows.map((r) => Number(r.year)).filter((y) => Number.isFinite(y));
}

async function getGlobalPlatformStats({ year } = {}) {
  const yf = yearFilterSql(year);
  const lyf = letterYearFilterSql(year);
  const [trainees, hours, letters, archivedOpps, completedTraining, uniCount, institutionCount] =
    await Promise.all([
      prisma.$queryRaw`
        SELECT
          COUNT(DISTINCT fta.student_id)::int AS total,
          COUNT(DISTINCT fta.student_id) FILTER (
            WHERE fta.completion_letter_issued_at IS NULL AND ${ACTIVE_STATUSES}
          )::int AS active,
          COUNT(DISTINCT fta.student_id) FILTER (
            WHERE fta.training_status = 'completed'::field_training_training_status
               OR fta.completion_letter_issued_at IS NOT NULL
          )::int AS completed
        FROM field_training_applications fta
        INNER JOIN users u ON u.id = fta.student_id
        LEFT JOIN field_training_opportunities o ON o.id = fta.opportunity_id
        WHERE ${STUDENT_FILTER}
          ${publicAchievementResolvedUniversitySqlNotExcluded()}
          ${yf}
      `,
      prisma.$queryRaw`
        SELECT COALESCE(SUM(fta.completed_training_hours), 0)::int AS hours
        FROM field_training_applications fta
        INNER JOIN users u ON u.id = fta.student_id
        LEFT JOIN field_training_opportunities o ON o.id = fta.opportunity_id
        WHERE ${STUDENT_FILTER}
          ${publicAchievementResolvedUniversitySqlNotExcluded()}
          ${yf}
      `,
      prisma.$queryRaw`
        SELECT
          COUNT(*)::int AS issued_letters,
          COUNT(DISTINCT l.student_id)::int AS unique_recipients
        FROM field_training_completion_letters l
        INNER JOIN users u ON u.id = l.student_id
        INNER JOIN field_training_applications a2 ON a2.id = l.application_id
        LEFT JOIN field_training_opportunities o ON o.id = a2.opportunity_id
        WHERE l.status = 'issued'::field_training_completion_letter_status
          AND u.status = 'active'::user_status
          AND EXISTS (
            SELECT 1 FROM user_roles ur
            INNER JOIN roles r ON r.id = ur.role_id AND r.code = 'student'
            WHERE ur.user_id = u.id
          )
          ${publicAchievementResolvedUniversitySqlNotExcluded()}
          ${lyf}
      `,
      prisma.field_training_opportunities.count({ where: { status: 'archived' } }),
      prisma.training_programs.count({ where: { status: { in: ['COMPLETED', 'ARCHIVED'] } } }),
      prisma.$queryRaw`
        SELECT COUNT(DISTINCT ${UNI_ID})::int AS count
        FROM field_training_applications fta
        INNER JOIN users u ON u.id = fta.student_id
        LEFT JOIN field_training_opportunities o ON o.id = fta.opportunity_id
        INNER JOIN universities un ON un.id = ${UNI_ID}
        WHERE ${STUDENT_FILTER}
          AND ${UNI_ID} IS NOT NULL
          ${publicUniversitySqlNotExcluded('un')}
          ${yf}
      `,
      prisma.$queryRaw`
        SELECT COUNT(DISTINCT org.id)::int AS count
        FROM organizations org
        INNER JOIN training_enrollments te ON te.organization_id = org.id
        WHERE org.type = 'INSTITUTION'::organization_type
          AND org.status = 'active'::organization_status
          AND te.status IN (
            'ACTIVE'::training_enrollment_status,
            'COMPLETED'::training_enrollment_status,
            'REQUIREMENTS_COMPLETED'::training_enrollment_status
          )
      `.catch(() => [{ count: 0 }]),
    ]);

  return {
    totalTrainees: Number(trainees[0]?.total || 0),
    activeTrainees: Number(trainees[0]?.active || 0),
    completedTrainees: Number(trainees[0]?.completed || 0),
    completedHours: Number(hours[0]?.hours || 0),
    issuedLetters: Number(letters[0]?.issued_letters || 0),
    uniqueLetterRecipients: Number(letters[0]?.unique_recipients || 0),
    participatingUniversities: Number(uniCount[0]?.count || 0),
    participatingInstitutions: Number(institutionCount[0]?.count || 0),
    completedPrograms: Number(archivedOpps || 0) + Number(completedTraining || 0),
  };
}

async function listUniversityAchievements({ year } = {}) {
  const yf = yearFilterSql(year);
  const lyf = letterYearFilterSql(year);
  const rows = await prisma.$queryRaw`
    SELECT
      un.id,
      un.name AS "nameAr",
      un.name_en AS "nameEn",
      un.logo_url AS "logoUrl",
      un.website,
      COUNT(DISTINCT fta.student_id)::int AS "totalTrainees",
      COUNT(DISTINCT fta.student_id) FILTER (
        WHERE fta.completion_letter_issued_at IS NULL AND ${ACTIVE_STATUSES}
      )::int AS "activeTrainees",
      COUNT(DISTINCT fta.student_id) FILTER (
        WHERE fta.training_status = 'completed'::field_training_training_status
           OR fta.completion_letter_issued_at IS NOT NULL
      )::int AS "completedTrainees",
      COALESCE(SUM(fta.completed_training_hours), 0)::int AS "completedHours",
      ARRAY_REMOVE(ARRAY_AGG(DISTINCT ${ACTIVITY_YEAR}), NULL) AS years,
      (
        SELECT COUNT(*)::int
        FROM field_training_completion_letters l
        INNER JOIN field_training_applications a2 ON a2.id = l.application_id
        INNER JOIN users u2 ON u2.id = l.student_id
        LEFT JOIN field_training_opportunities o2 ON o2.id = a2.opportunity_id
        WHERE l.status = 'issued'::field_training_completion_letter_status
          AND COALESCE(o2.university_id, u2.primary_university_id) = un.id
          ${lyf}
      ) AS "issuedLetters",
      (
        SELECT COUNT(DISTINCT l.student_id)::int
        FROM field_training_completion_letters l
        INNER JOIN field_training_applications a2 ON a2.id = l.application_id
        INNER JOIN users u2 ON u2.id = l.student_id
        LEFT JOIN field_training_opportunities o2 ON o2.id = a2.opportunity_id
        WHERE l.status = 'issued'::field_training_completion_letter_status
          AND COALESCE(o2.university_id, u2.primary_university_id) = un.id
          ${lyf}
      ) AS "uniqueLetterRecipients"
    FROM field_training_applications fta
    INNER JOIN users u ON u.id = fta.student_id
    LEFT JOIN field_training_opportunities o ON o.id = fta.opportunity_id
    INNER JOIN universities un ON un.id = ${UNI_ID}
    WHERE ${STUDENT_FILTER}
      ${publicUniversitySqlNotExcluded('un')}
      ${yf}
    GROUP BY un.id, un.name, un.name_en, un.logo_url, un.website
    HAVING COUNT(DISTINCT fta.student_id) > 0
    ORDER BY COUNT(DISTINCT fta.student_id) DESC, un.name ASC
  `;

  return rows.map((r) => ({
    id: r.id,
    nameAr: r.nameAr,
    nameEn: r.nameEn,
    logoUrl: r.logoUrl,
    website: r.website,
    totalTrainees: Number(r.totalTrainees || 0),
    activeTrainees: Number(r.activeTrainees || 0),
    completedTrainees: Number(r.completedTrainees || 0),
    completedHours: Number(r.completedHours || 0),
    issuedLetters: Number(r.issuedLetters || 0),
    uniqueLetterRecipients: Number(r.uniqueLetterRecipients || 0),
    years: Array.isArray(r.years) ? r.years.map((y) => Number(y)).filter((y) => Number.isFinite(y)) : [],
  }));
}

async function getUniversityDetail(universityId) {
  const list = await listUniversityAchievements();
  const base = list.find((u) => u.id === universityId);
  if (!base) return null;

  const [years, specialties, programs] = await Promise.all([
    prisma.$queryRaw`
      SELECT
        EXTRACT(YEAR FROM COALESCE(fta.completion_letter_issued_at, fta.updated_at, fta.created_at))::int AS year,
        COUNT(DISTINCT fta.student_id)::int AS trainees,
        COUNT(DISTINCT fta.student_id) FILTER (
          WHERE fta.training_status = 'completed'::field_training_training_status
             OR fta.completion_letter_issued_at IS NOT NULL
        )::int AS completed,
        COALESCE(SUM(fta.completed_training_hours), 0)::int AS hours
      FROM field_training_applications fta
      INNER JOIN users u ON u.id = fta.student_id
      LEFT JOIN field_training_opportunities o ON o.id = fta.opportunity_id
      WHERE ${STUDENT_FILTER}
        AND ${UNI_ID} = ${universityId}::uuid
      GROUP BY 1
      ORDER BY 1 DESC
    `,
    prisma.$queryRaw`
      SELECT
        COALESCE(us.name_ar, s.name_ar, 'غير محدد') AS "nameAr",
        COALESCE(us.name_en, s.name_en, 'Unspecified') AS "nameEn",
        COUNT(DISTINCT fta.student_id)::int AS trainees
      FROM field_training_applications fta
      INNER JOIN users u ON u.id = fta.student_id
      LEFT JOIN field_training_opportunities o ON o.id = fta.opportunity_id
      LEFT JOIN university_specialties us ON us.id = u.university_specialty_id
      LEFT JOIN specialties s ON s.id = COALESCE(u.specialty_id, us.specialty_id)
      WHERE ${STUDENT_FILTER}
        AND ${UNI_ID} = ${universityId}::uuid
      GROUP BY 1, 2
      ORDER BY trainees DESC
      LIMIT 20
    `,
    prisma.$queryRaw`
      SELECT
        o.id,
        o.title,
        o.status::text AS status,
        COUNT(DISTINCT fta.student_id)::int AS trainees
      FROM field_training_applications fta
      INNER JOIN users u ON u.id = fta.student_id
      INNER JOIN field_training_opportunities o ON o.id = fta.opportunity_id
      WHERE ${STUDENT_FILTER}
        AND ${UNI_ID} = ${universityId}::uuid
      GROUP BY o.id, o.title, o.status
      ORDER BY trainees DESC
      LIMIT 30
    `,
  ]);

  return {
    ...base,
    annualBreakdown: years.map((y) => ({
      year: Number(y.year),
      trainees: Number(y.trainees || 0),
      completed: Number(y.completed || 0),
      hours: Number(y.hours || 0),
    })),
    specializations: specialties.map((s) => ({
      nameAr: s.nameAr,
      nameEn: s.nameEn,
      trainees: Number(s.trainees || 0),
    })),
    programs: programs.map((p) => ({
      id: p.id,
      title: p.title,
      status: p.status,
      trainees: Number(p.trainees || 0),
    })),
  };
}

async function getBtecPlatformStats() {
  async function forCategory(patterns) {
    const likeClauses = patterns.map(
      (p) => Prisma.sql`(tp.title ILIKE ${p} OR COALESCE(tp.code, '') ILIKE ${p} OR COALESCE(tp.field, '') ILIKE ${p})`
    );
    const whereOr = Prisma.join(likeClauses, ' OR ');
    const rows = await prisma.$queryRaw`
      SELECT
        COUNT(DISTINCT te.user_id)::int AS total,
        COUNT(DISTINCT te.user_id) FILTER (
          WHERE te.status = 'ACTIVE'::training_enrollment_status
        )::int AS active,
        COUNT(DISTINCT te.user_id) FILTER (
          WHERE te.status IN (
            'COMPLETED'::training_enrollment_status,
            'REQUIREMENTS_COMPLETED'::training_enrollment_status
          )
        )::int AS completed,
        COUNT(DISTINCT tp.id)::int AS programs
      FROM training_programs tp
      INNER JOIN training_cohorts tc ON tc.program_id = tp.id
      LEFT JOIN training_enrollments te ON te.cohort_id = tc.id
      WHERE (${whereOr})
    `.catch(() => [{ total: 0, active: 0, completed: 0, programs: 0 }]);

    const total = Number(rows[0]?.total || 0);
    const programs = Number(rows[0]?.programs || 0);
    if (total === 0 && programs === 0) return null;
    return {
      totalTrainees: total,
      activeTrainees: Number(rows[0]?.active || 0),
      completedTrainees: Number(rows[0]?.completed || 0),
      programs,
      completedHours: null,
      issuedLetters: null,
      practicalProjects: null,
      source: 'platform',
    };
  }

  const [btecIt, btecBusiness] = await Promise.all([
    forCategory(['%btec%it%', '%BTEC IT%', '%btec%information%tech%', '%بيتك%معلومات%']),
    forCategory(['%btec%business%', '%BTEC Business%', '%btec%biz%', '%بيتك%أعمال%']),
  ]);

  return { btecIt, btecBusiness };
}

module.exports = {
  getGlobalPlatformStats,
  listUniversityAchievements,
  getUniversityDetail,
  getBtecPlatformStats,
  listActivityYears,
};
