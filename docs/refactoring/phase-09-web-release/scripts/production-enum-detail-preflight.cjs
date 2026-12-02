'use strict';

const fs = require('fs');
const path = require('path');
const { PrismaClient } = require('../../../../backend/node_modules/@prisma/client');
const prisma = new PrismaClient();
const outPath = path.join(__dirname, '..', 'manifests', 'production-enum-detail.json');

async function main() {
  const enums = await prisma.$queryRawUnsafe(`
    SELECT t.typname AS enum_name,
           array_agg(e.enumlabel ORDER BY e.enumsortorder)::text[] AS labels
    FROM pg_type t
    JOIN pg_enum e ON e.enumtypid = t.oid
    WHERE t.typtype = 'e'
      AND (
        t.typname ILIKE '%content%'
        OR t.typname ILIKE '%publish%'
        OR t.typname ILIKE '%popup%'
        OR t.typname ILIKE '%help%'
        OR t.typname ILIKE '%announce%'
      )
    GROUP BY t.typname
    ORDER BY 1`);

  const statusCols = await prisma.$queryRawUnsafe(`
    SELECT table_name, column_name, udt_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND column_name = 'status'
      AND table_name IN (
        'help_articles','user_guides','managed_popups','announcements',
        'help_faqs','help_videos','user_guide_steps'
      )
    ORDER BY 1`);

  const channelCols = await prisma.$queryRawUnsafe(`
    SELECT column_name, udt_name, data_type
    FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'announcement_user_states'
    ORDER BY ordinal_position`);

  const proposedCols = await prisma.$queryRawUnsafe(`
    SELECT table_name, column_name, udt_name, data_type, is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public' AND (
      (table_name = 'user_guides' AND column_name IN ('version','published_by_id'))
      OR (table_name = 'managed_popups' AND column_name IN (
          'published_by_id','target_opportunity_id','target_session_id'))
      OR (table_name = 'user_guide_steps' AND column_name = 'image_url')
      OR (table_name = 'help_articles' AND column_name IN (
          'published_by_id','target_university_ids'))
      OR (table_name = 'announcement_targets' AND column_name IN (
          'organization_id','activation_status','onboarding_status',
          'progress_min','progress_max','certificate_status'))
    )
    ORDER BY 1,2`);

  const report = {
    measuredAt: new Date().toISOString(),
    enums,
    statusCols,
    channelCols: channelCols.map((c) => `${c.column_name}:${c.udt_name}`),
    proposedCols,
    mappingCheck: {
      expectedSqlEnum: 'content_publish_status',
      expectedValues: ['DRAFT', 'PUBLISHED', 'ARCHIVED'],
      found: enums.find((e) => e.enum_name === 'content_publish_status') || null,
    },
  };
  fs.writeFileSync(outPath, JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
}

main()
  .catch((e) => {
    console.error(e);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
