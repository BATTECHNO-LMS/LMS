'use strict';

const { PrismaClient } = require('@prisma/client');

const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({
  datasources: { db: { url: 'postgresql://postgres:postgres@127.0.0.1:5432/lms_v1_spec_tasks' } },
});

const models = [
  'user_guides',
  'user_guide_steps',
  'help_articles',
  'help_article_versions',
  'managed_popups',
];

(async () => {
  const dmmf = PrismaClient.prototype ? require('@prisma/client').Prisma.dmmf : null;
  const out = {};
  for (const table of models) {
    const cols = await prisma.$queryRawUnsafe(
      `SELECT column_name, data_type, udt_name FROM information_schema.columns WHERE table_name=$1 ORDER BY ordinal_position`,
      table
    );
    out[table] = cols;
  }
  const enums = await prisma.$queryRawUnsafe(
    `SELECT t.typname, e.enumlabel FROM pg_type t JOIN pg_enum e ON t.oid = e.enumtypid WHERE t.typname IN ('content_publish_status','help_content_status','user_guide_status') ORDER BY 1, e.enumsortorder`
  );
  const modelFields = {};
  for (const model of dmmf.datamodel.models.filter((row) => models.includes(row.dbName || row.name))) {
    modelFields[model.name] = model.fields.filter((field) => field.kind === 'scalar').map((field) => field.dbName || field.name);
  }
  console.log(JSON.stringify({ db: out, enums, modelFields }, null, 2));
  await prisma.$disconnect();
})().catch(async (err) => {
  console.error(err.message);
  await prisma.$disconnect();
  process.exit(1);
});
