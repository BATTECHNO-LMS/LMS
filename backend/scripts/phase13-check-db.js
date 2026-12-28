'use strict';
const { PrismaClient } = require('@prisma/client');

async function inspect(db) {
  const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({ datasources: { db: { url: `postgresql://postgres:postgres@127.0.0.1:5432/${db}` } } });
  try {
    const tables = await prisma.$queryRawUnsafe(`SELECT COUNT(*)::int AS c FROM pg_tables WHERE schemaname='public'`);
    let migrations = 0;
    try {
      const rows = await prisma.$queryRawUnsafe(
        `SELECT COUNT(*)::int AS c FROM "_prisma_migrations" WHERE finished_at IS NOT NULL AND rolled_back_at IS NULL`
      );
      migrations = rows[0].c;
    } catch {
      migrations = 0;
    }
    console.log(JSON.stringify({ db, tables: tables[0].c, migrations }));
  } finally {
    await prisma.$disconnect();
  }
}

(async () => {
  for (const db of ['lms_v1_p13_fresh', 'lms_v1_p13_preupgrade', 'lms_v1_p13_upgraded']) {
    await inspect(db);
  }
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
