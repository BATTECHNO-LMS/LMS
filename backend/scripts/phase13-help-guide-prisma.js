'use strict';

const { PrismaClient } = require('@prisma/client');

const prisma = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({
  datasources: { db: { url: 'postgresql://postgres:postgres@127.0.0.1:5432/lms_v1_spec_tasks' } },
});

(async () => {
  try {
    const row = await prisma.user_guides.findFirst({
      where: { guide_key: 'field_training_student', status: 'PUBLISHED' },
      include: { user_guide_steps: true },
      orderBy: [{ published_at: 'desc' }, { version: 'desc' }],
    });
    console.log(JSON.stringify({ ok: true, found: Boolean(row), id: row?.id || null, steps: row?.user_guide_steps?.length || 0 }));
  } catch (err) {
    console.log(JSON.stringify({ ok: false, code: err.code || null, message: String(err.message).split('\n').slice(-6).join(' | ') }));
  } finally {
    await prisma.$disconnect();
  }
})();
