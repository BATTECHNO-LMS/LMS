'use strict';

const { PrismaClient } = require('@prisma/client');
const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({
  datasources: { db: { url: 'postgresql://postgres:postgres@127.0.0.1:5432/lms_v1_spec_tasks' } },
});

(async () => {
  const tables = [
    'announcements',
    'announcement_targets',
    'announcement_channels',
    'announcement_user_states',
  ];
  const db = {};
  for (const table of tables) {
    const cols = await prisma.$queryRawUnsafe(
      `SELECT column_name, udt_name FROM information_schema.columns WHERE table_name=$1 ORDER BY ordinal_position`,
      table
    );
    db[table] = cols;
  }
  const enums = await prisma.$queryRawUnsafe(`
    SELECT t.typname FROM pg_type t
    WHERE t.typname LIKE 'announcement%'
    ORDER BY 1
  `);
  const models = {};
  for (const name of tables) {
    const model = require('@prisma/client').Prisma.dmmf.datamodel.models.find((row) => row.name === name);
    models[name] = model ? model.fields.filter((field) => field.kind !== 'object').map((field) => field.dbName || field.name) : null;
  }
  console.log(JSON.stringify({ db, enums, models }, null, 2));
  await prisma.$disconnect();
})().catch(async (err) => {
  console.error(err.message);
  await prisma.$disconnect();
  process.exit(1);
});
