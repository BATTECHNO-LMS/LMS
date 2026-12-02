'use strict';
const { PrismaClient } = require('../../../../backend/node_modules/@prisma/client');
const prisma = new PrismaClient();
(async () => {
  const rows = await prisma.$queryRawUnsafe(`
    SELECT table_name, column_name
    FROM information_schema.columns
    WHERE table_schema='public'
      AND (
        (table_name='managed_popups' AND column_name IN (
          'version','content_version','page_routes','target_pages','max_displays','max_impressions'))
        OR (table_name='announcements' AND column_name IN (
          'version','content_version','is_blocking','blocks_usage','max_displays','max_impressions',
          'cta_label_ar','cta_label'))
        OR (table_name='announcement_channels' AND column_name IN ('channel_code','channel_type'))
      )
    ORDER BY 1,2`);
  console.log(JSON.stringify(rows, null, 2));
  await prisma.$disconnect();
})().catch(async (e) => {
  console.error(e);
  try { await prisma.$disconnect(); } catch {}
  process.exit(1);
});
