'use strict';
const { PrismaClient } = require('../../../../backend/node_modules/@prisma/client');
const prisma = new PrismaClient();
(async () => {
  const steps = await prisma.$queryRawUnsafe(`
    SELECT column_name, udt_name
    FROM information_schema.columns
    WHERE table_schema='public' AND table_name='user_guide_steps'
    ORDER BY ordinal_position`);
  const popup = await prisma.$queryRawUnsafe(`
    SELECT column_name, udt_name
    FROM information_schema.columns
    WHERE table_schema='public' AND table_name='managed_popups'
      AND column_name IN ('content_version','version','skippable','can_skip')
    ORDER BY 1`);
  console.log(JSON.stringify({ steps, popup }, null, 2));
  await prisma.$disconnect();
})().catch(async (e) => {
  console.error(e);
  try { await prisma.$disconnect(); } catch {}
  process.exit(1);
});
