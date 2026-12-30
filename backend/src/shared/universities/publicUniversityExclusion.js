'use strict';

/**
 * Canonical soft exclusion for universities that must not appear in public
 * directories, participation counts, registration pickers, or public achievement
 * breakdowns (notably the BATUNI / جامعة باتيوني test tenant).
 *
 * Records, enrollments, attendance, and documents remain intact — this module
 * only filters public/selectable surfaces. Prefer this helper over scattering
 * frontend name filters.
 *
 * Public aggregate treatment: trainees/hours/letters whose resolved university
 * matches exclusion criteria are omitted from public platform totals and
 * university breakdowns so demo data does not inflate published statistics.
 * Internal admin/reporting paths are unchanged.
 *
 * @see scripts/lib/testAccountsCatalog.js (TEST_ACCOUNTS_MARKER / BATUNI_TEST_UNIVERSITY)
 */

const { Prisma } = require('@prisma/client');

/** Marker written on BATUNI seed university notes. */
const TEST_ACCOUNTS_MARKER = 'test_accounts=true';

const EXCLUDED_NAME_AR = Object.freeze(['جامعة باتيوني']);
const EXCLUDED_DOMAINS = Object.freeze(['batuni.edu']);
const EXCLUDED_CODES = Object.freeze(['BATUNI', 'BAT']);

/**
 * @param {object} [row]
 * @returns {boolean}
 */
function isPublicExcludedUniversity(row = {}) {
  const notes = String(row.notes || '');
  if (notes.includes(TEST_ACCOUNTS_MARKER)) return true;

  const nameAr = String(row.name || row.nameAr || '').trim();
  if (EXCLUDED_NAME_AR.includes(nameAr)) return true;

  const nameEn = String(row.name_en || row.nameEn || '')
    .trim()
    .toLowerCase();
  if (nameEn && (nameEn.includes('batuni') || /^bat\s*uni\b/.test(nameEn))) return true;

  const website = String(row.website || '').toLowerCase();
  if (website.includes('batuni.edu')) return true;

  const code = String(row.code || '')
    .trim()
    .toUpperCase();
  if (EXCLUDED_CODES.includes(code)) return true;

  const domains = row.university_email_domains || row.emailDomains || [];
  if (Array.isArray(domains)) {
    for (const d of domains) {
      const domain = String(d?.domain || d || '')
        .trim()
        .toLowerCase();
      if (EXCLUDED_DOMAINS.includes(domain)) return true;
    }
  }

  return false;
}

/**
 * Prisma `where` AND-fragment for public university lists / counts.
 * @returns {import('@prisma/client').Prisma.universitiesWhereInput}
 */
function publicUniversityNotExcludedWhere() {
  // NULL columns must remain eligible. In SQL, `NOT (NULL LIKE …)` is unknown
  // and would hide legitimate universities that simply have no code/website/notes.
  return {
    AND: [
      {
        OR: [{ notes: null }, { NOT: { notes: { contains: TEST_ACCOUNTS_MARKER } } }],
      },
      { NOT: { name: { in: [...EXCLUDED_NAME_AR] } } },
      {
        OR: [
          { website: null },
          { NOT: { website: { contains: 'batuni.edu', mode: 'insensitive' } } },
        ],
      },
      {
        NOT: {
          university_email_domains: {
            some: {
              domain: { in: [...EXCLUDED_DOMAINS], mode: 'insensitive' },
            },
          },
        },
      },
      {
        OR: [
          { name_en: null },
          { NOT: { name_en: { contains: 'batuni', mode: 'insensitive' } } },
        ],
      },
      {
        OR: [{ code: null }, { NOT: { code: { in: [...EXCLUDED_CODES] } } }],
      },
    ],
  };
}

/**
 * SQL AND-fragment when the universities table is aliased (default `un`).
 * @param {string} [alias='un']
 */
function publicUniversitySqlNotExcluded(alias = 'un') {
  const a = Prisma.raw(alias);
  return Prisma.sql`
    AND COALESCE(${a}.notes, '') NOT LIKE ${`%${TEST_ACCOUNTS_MARKER}%`}
    AND ${a}.name NOT IN (${Prisma.join([...EXCLUDED_NAME_AR])})
    AND LOWER(COALESCE(${a}.website, '')) NOT LIKE '%batuni.edu%'
    AND LOWER(COALESCE(${a}.name_en, '')) NOT LIKE '%batuni%'
    AND UPPER(COALESCE(${a}.code, '')) NOT IN (${Prisma.join([...EXCLUDED_CODES])})
    AND NOT EXISTS (
      SELECT 1 FROM university_email_domains ued
      WHERE ued.university_id = ${a}.id
        AND LOWER(ued.domain) IN (${Prisma.join([...EXCLUDED_DOMAINS])})
    )
  `;
}

/**
 * Exclude FT rows whose resolved university is publicly excluded.
 * Requires query aliases: `u` (users), `o` (field_training_opportunities, LEFT JOIN).
 */
function publicAchievementResolvedUniversitySqlNotExcluded() {
  return Prisma.sql`
    AND NOT EXISTS (
      SELECT 1 FROM universities un_ex
      WHERE un_ex.id = COALESCE(o.university_id, u.primary_university_id)
        AND (
          COALESCE(un_ex.notes, '') LIKE ${`%${TEST_ACCOUNTS_MARKER}%`}
          OR un_ex.name IN (${Prisma.join([...EXCLUDED_NAME_AR])})
          OR LOWER(COALESCE(un_ex.website, '')) LIKE '%batuni.edu%'
          OR LOWER(COALESCE(un_ex.name_en, '')) LIKE '%batuni%'
          OR UPPER(COALESCE(un_ex.code, '')) IN (${Prisma.join([...EXCLUDED_CODES])})
          OR EXISTS (
            SELECT 1 FROM university_email_domains ued
            WHERE ued.university_id = un_ex.id
              AND LOWER(ued.domain) IN (${Prisma.join([...EXCLUDED_DOMAINS])})
          )
        )
    )
  `;
}

module.exports = {
  TEST_ACCOUNTS_MARKER,
  EXCLUDED_NAME_AR,
  EXCLUDED_DOMAINS,
  EXCLUDED_CODES,
  isPublicExcludedUniversity,
  publicUniversityNotExcludedWhere,
  publicUniversitySqlNotExcluded,
  publicAchievementResolvedUniversitySqlNotExcluded,
};
