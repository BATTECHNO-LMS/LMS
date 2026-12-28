'use strict';

const { PrismaClient } = require('@prisma/client');
const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({
  datasources: { db: { url: 'postgresql://postgres:postgres@127.0.0.1:5432/lms_v1_spec_tasks' } },
});

(async () => {
  const versions = await prisma.$queryRawUnsafe(
    `SELECT column_name FROM information_schema.columns WHERE table_name='help_article_versions' ORDER BY ordinal_position`
  );
  const popups = await prisma.$queryRawUnsafe(
    `SELECT column_name, udt_name FROM information_schema.columns WHERE table_name='managed_popups' ORDER BY ordinal_position`
  );
  console.log(JSON.stringify({
    help_article_versions: versions.map((row) => row.column_name),
    managed_popups: popups,
  }, null, 2));
  await prisma.$disconnect();
})().catch(async (err) => {
  console.error(err.message);
  await prisma.$disconnect();
  process.exit(1);
});
