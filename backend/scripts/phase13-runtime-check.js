'use strict';

const { PrismaClient } = require('@prisma/client');

function assertLocal(url) {
  const u = new URL(url);
  const host = (u.hostname || '').toLowerCase();
  if (host !== '127.0.0.1' && host !== 'localhost') {
    throw new Error('Refusing non-local database host');
  }
  if (String(u.pathname || '').includes('neon')) {
    throw new Error('Refusing Neon database');
  }
}

async function inspect(db) {
  const url = `postgresql://postgres:postgres@127.0.0.1:5432/${db}`;
  assertLocal(url);
  const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({ datasources: { db: { url } } });
  try {
    const current = await prisma.$queryRawUnsafe('SELECT current_database() AS db');
    const guides = await prisma.$queryRawUnsafe(
      `SELECT column_name FROM information_schema.columns WHERE table_name='user_guides' ORDER BY ordinal_position`
    );
    const steps = await prisma.$queryRawUnsafe(
      `SELECT column_name FROM information_schema.columns WHERE table_name='user_guide_steps' ORDER BY ordinal_position`
    );
    const teamProjects = await prisma.$queryRawUnsafe(
      `SELECT id, title FROM field_training_team_projects ORDER BY created_at DESC LIMIT 8`
    ).catch(() => []);
    console.log(JSON.stringify({
      requested: db,
      current: current[0].db,
      user_guides: guides.map((row) => row.column_name),
      user_guide_steps: steps.map((row) => row.column_name),
      team_projects: teamProjects,
    }));
  } finally {
    await prisma.$disconnect();
  }
}

(async () => {
  for (const db of ['lms_v1_spec_tasks', 'lms_v1_spec_tasks_it', 'lms_v1_p13_fresh']) {
    await inspect(db);
  }
})().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
