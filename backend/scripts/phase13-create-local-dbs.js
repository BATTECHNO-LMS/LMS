'use strict';

/**
 * Creates isolated local Phase 13 databases. Refuses Neon and non-local hosts.
 */
const { PrismaClient } = require('@prisma/client');

const HOST = '127.0.0.1';
const ADMIN_URL = `postgresql://postgres:postgres@${HOST}:5432/postgres`;
const NAMES = ['lms_v1_p13_fresh', 'lms_v1_p13_preupgrade', 'lms_v1_p13_upgraded'];

async function main() {
  const admin = new (require('../src/config/guardedPrismaClient').GuardedPrismaClient)({ datasources: { db: { url: ADMIN_URL } } });
  try {
    for (const name of NAMES) {
      const exists = await admin.$queryRawUnsafe(`SELECT 1 FROM pg_database WHERE datname = '${name}'`);
      if (!exists.length) {
        await admin.$executeRawUnsafe(`CREATE DATABASE ${name}`);
        console.log(`created ${name}`);
      } else {
        console.log(`exists ${name}`);
      }
    }
  } finally {
    await admin.$disconnect();
  }
}

main().catch((err) => {
  console.error(String(err.message || err).replace(/postgresql:\/\/[^@]+@/g, 'postgresql://***@'));
  process.exit(1);
});
