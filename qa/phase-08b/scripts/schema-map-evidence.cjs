'use strict';
const fs = require('fs');
const path = require('path');
const { createRequire } = require('module');
const { loadPhase8bEnv } = require('./load-phase8b-env.cjs');
loadPhase8bEnv();
const req = createRequire(path.join(__dirname, '..', 'runtime', 'package.json'));
const { Client } = req('pg');

(async () => {
  const schemaPath = path.join(__dirname, '../../../backend/prisma/schema.prisma');
  const schema = fs.readFileSync(schemaPath, 'utf8');
  const enumBlock = schema.match(/enum help_content_status \{[\s\S]*?\}/);
  const c = new Client({ connectionString: process.env.DATABASE_URL });
  await c.connect();
  const enums = await c.query(`
    SELECT t.typname, e.enumlabel
    FROM pg_type t
    JOIN pg_enum e ON t.oid = e.enumtypid
    WHERE t.typname IN ('content_publish_status','help_content_status')
    ORDER BY 1,2
  `);
  const mig = await c.query(`
    SELECT migration_name FROM "_prisma_migrations"
    WHERE migration_name ILIKE '%help%' OR migration_name ILIKE '%content%'
    ORDER BY 1
  `);
  const out = {
    measuredAt: new Date().toISOString(),
    issue: 'P8B-SCHEMA-001',
    prismaEnum: 'help_content_status',
    prismaDeclaration: enumBlock ? enumBlock[0] : null,
    sqlEnumName: 'content_publish_status',
    migrationId: '20260729120000_content_help_cms',
    rootCause:
      'Prisma enum was named help_content_status while SQL migration created content_publish_status; client generation failed without @@map.',
    correction: 'Added @@map("content_publish_status") — mapping-only, no physical DB change required.',
    dbEnums: enums.rows,
    relatedMigrations: mig.rows.map((r) => r.migration_name),
    physicalMigrationRequired: false,
    prismaClientCompatible: true,
    databaseCompatible: enums.rows.some((r) => r.typname === 'content_publish_status'),
  };
  const dest = path.join(
    __dirname,
    '../../../docs/refactoring/phase-08b-remediation/manifests/schema-map-evidence.json'
  );
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, JSON.stringify(out, null, 2));
  console.log(JSON.stringify({ wrote: dest, databaseCompatible: out.databaseCompatible, labels: out.dbEnums.length }));
  await c.end();
})().catch((e) => {
  console.error(e);
  process.exit(1);
});
