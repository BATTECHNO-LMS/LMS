'use strict';

const { PrismaClient } = require('@prisma/client');
const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({
  datasources: { db: { url: 'postgresql://postgres:postgres@127.0.0.1:5432/lms_v1_spec_tasks' } },
});

(async () => {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT c.table_name, c.column_name, c.udt_name
    FROM information_schema.columns c
    WHERE c.udt_name IN ('content_publish_status', 'help_content_status', 'user_guide_status')
    ORDER BY 1, 2
  `);
  const enums = await prisma.$queryRawUnsafe(`
    SELECT t.typname FROM pg_type t
    WHERE t.typname IN ('content_publish_status', 'help_content_status', 'user_guide_status', 'user_onboarding_status')
    ORDER BY 1
  `);
  console.log(JSON.stringify({ rows, enums }, null, 2));
  await prisma.$disconnect();
})().catch(async (err) => {
  console.error(err.message);
  await prisma.$disconnect();
  process.exit(1);
});
