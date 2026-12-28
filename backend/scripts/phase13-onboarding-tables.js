'use strict';

const { PrismaClient } = require('@prisma/client');
const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({
  datasources: { db: { url: 'postgresql://postgres:postgres@127.0.0.1:5432/lms_v1_spec_tasks' } },
});

(async () => {
  const tables = ['user_onboarding_progress', 'help_categories', 'help_articles', 'user_guides'];
  const out = {};
  for (const table of tables) {
    const cols = await prisma.$queryRawUnsafe(
      `SELECT column_name FROM information_schema.columns WHERE table_name=$1 ORDER BY ordinal_position`,
      table
    );
    out[table] = cols.map((row) => row.column_name);
  }
  const dmmf = require('@prisma/client').Prisma.dmmf.datamodel.models;
  const models = {};
  for (const name of ['user_onboarding_progress', 'help_categories', 'help_articles', 'user_guides', 'user_guide_steps']) {
    const model = dmmf.find((row) => row.name === name);
    models[name] = model ? model.fields.filter((field) => field.kind !== 'object').map((field) => field.dbName || field.name) : null;
  }
  console.log(JSON.stringify({ db: out, models }, null, 2));
  await prisma.$disconnect();
})().catch(async (err) => {
  console.error(err.message);
  await prisma.$disconnect();
  process.exit(1);
});
