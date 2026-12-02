'use strict';
const { PrismaClient } = require('../../../../backend/node_modules/@prisma/client');
const prisma = new PrismaClient();
(async () => {
  const channels = await prisma.$queryRawUnsafe(`
    SELECT column_name, udt_name, data_type
    FROM information_schema.columns
    WHERE table_schema='public' AND table_name='announcement_channels'
    ORDER BY ordinal_position`);
  const guides = await prisma.$queryRawUnsafe(`
    SELECT column_name, udt_name
    FROM information_schema.columns
    WHERE table_schema='public' AND table_name='user_guides'
    ORDER BY ordinal_position`);
  console.log(JSON.stringify({ channels, guides }, null, 2));
  await prisma.$disconnect();
})().catch(async (e) => {
  console.error(e);
  try { await prisma.$disconnect(); } catch {}
  process.exit(1);
});
