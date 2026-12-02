'use strict';
const { PrismaClient } = require('../../../../backend/node_modules/@prisma/client');
const prisma = new PrismaClient();
(async () => {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT table_name, column_name, udt_name
    FROM information_schema.columns
    WHERE table_schema='public'
      AND table_name IN ('help_articles','managed_popups','announcements','user_guides','user_guide_steps')
      AND column_name IN ('version','content_version','skippable','can_skip','channel_type','channel_code')
    ORDER BY table_name, column_name`);
  console.log(JSON.stringify(rows, null, 2));
  await prisma.$disconnect();
})().catch(async (e) => {
  console.error(e);
  try { await prisma.$disconnect(); } catch {}
  process.exit(1);
});
