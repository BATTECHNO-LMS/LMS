'use strict';

/**
 * READ-ONLY production CMS/schema preflight.
 * Metadata and aggregate counts only. No student PII. No DDL.
 */
const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('../../../../backend/node_modules/@prisma/client');

const prisma = new PrismaClient();
const outPath = path.join(__dirname, '..', 'manifests', 'production-cms-schema-preflight.json');

async function q(sql) {
  return prisma.$queryRawUnsafe(sql);
}

async function main() {
  const enums = await q(`
    SELECT t.typname AS enum_name,
           array_agg(e.enumlabel ORDER BY e.enumsortorder)::text[] AS labels
    FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typname IN ('content_publish_status','managed_popup_status','help_content_status')
    GROUP BY t.typname
    ORDER BY 1`);

  const cols = await q(`
    SELECT table_name, column_name, data_type, udt_name, is_nullable, column_default
    FROM information_schema.columns
    WHERE table_schema = 'public' AND (
      (table_name = 'user_guides' AND column_name IN ('version','published_by_id'))
      OR (table_name = 'managed_popups' AND column_name IN (
            'status','published_by_id','target_opportunity_id','target_session_id',
            'target_opportunity_ids','target_session_ids'))
      OR (table_name = 'user_guide_steps' AND column_name = 'image_url')
      OR (table_name = 'help_articles' AND column_name IN (
            'published_by_id','target_university_ids','target_university_id'))
      OR (table_name = 'announcement_targets' AND column_name IN (
            'organization_id','activation_status','onboarding_status',
            'progress_min','progress_max','certificate_status'))
      OR (table_name = 'announcement_user_states' AND column_name IN ('channel_code','channel_seen'))
    )
    ORDER BY table_name, column_name`);

  const popupStatusAgg = await q(`
    SELECT status::text AS status, COUNT(*)::int AS n
    FROM managed_popups
    GROUP BY status::text
    ORDER BY 1`);

  const mig = await q(`
    SELECT migration_name,
           finished_at IS NOT NULL AS finished,
           rolled_back_at IS NOT NULL AS rolled_back
    FROM _prisma_migrations
    ORDER BY started_at`);

  const pendingNeeded = [
    'user_guides.version',
    'user_guides.published_by_id',
    'managed_popups.published_by_id',
    'user_guide_steps.image_url',
    'help_articles.published_by_id',
    'help_articles.target_university_ids',
    'announcement_targets.organization_id',
    'announcement_targets.activation_status',
    'announcement_targets.onboarding_status',
    'announcement_targets.progress_min',
    'announcement_targets.progress_max',
    'announcement_targets.certificate_status',
    'managed_popups.target_opportunity_id',
    'managed_popups.target_session_id',
  ];
  const present = new Set(cols.map((c) => `${c.table_name}.${c.column_name}`));
  const missingProposedColumns = pendingNeeded.filter((k) => !present.has(k));
  const contentEnum = enums.find((e) => e.enum_name === 'content_publish_status');
  const managedEnum = enums.find((e) => e.enum_name === 'managed_popup_status');
  const statusType = cols.find((c) => c.table_name === 'managed_popups' && c.column_name === 'status');

  const report = {
    measuredAt: new Date().toISOString(),
    mode: 'READ_ONLY_METADATA',
    content_publish_status: contentEnum ? contentEnum.labels : null,
    managed_popup_status: managedEnum ? managedEnum.labels : null,
    managed_popups_status_udt: statusType ? statusType.udt_name : null,
    enums,
    columns: cols,
    missingProposedColumns,
    popupStatusAggregates: popupStatusAgg,
    migrationCount: mig.length,
    latestMigrations: mig.slice(-10).map((m) => m.migration_name),
    proposalMigrationApplied: mig.some((m) => String(m.migration_name).includes('cms_schema_alignment')),
    physicalMigrationRequired: missingProposedColumns.length > 0 || !managedEnum,
  };

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log(
    JSON.stringify(
      {
        ok: true,
        content_publish_status: report.content_publish_status,
        managed_popup_status: report.managed_popup_status,
        managed_popups_status_udt: report.managed_popups_status_udt,
        missingProposedColumns: report.missingProposedColumns,
        popupStatusAggregates: report.popupStatusAggregates,
        migrationCount: report.migrationCount,
        latestMigrations: report.latestMigrations,
        proposalMigrationApplied: report.proposalMigrationApplied,
        physicalMigrationRequired: report.physicalMigrationRequired,
      },
      null,
      2
    )
  );
}

main()
  .catch((e) => {
    console.error('PREFLIGHT_FAIL', e.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    try {
      await prisma.$disconnect();
    } catch {
      /* ignore */
    }
  });
