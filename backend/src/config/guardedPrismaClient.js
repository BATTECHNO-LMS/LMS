'use strict';

const { PrismaClient } = require('@prisma/client');
const { resolveGuardedDatabaseUrl } = require('./databaseGuard');

/** Drop-in replacement for bare `new PrismaClient()` in scripts and tests. */
class GuardedPrismaClient extends PrismaClient {
  constructor(options = {}) {
    const requested = options.datasources?.db?.url || options.datasourceUrl || process.env.DATABASE_URL;
    const url = resolveGuardedDatabaseUrl({ ...process.env, DATABASE_URL: requested });
    const { datasourceUrl: _ignored, ...rest } = options;
    super(url ? { ...rest, datasources: { db: { url } } } : rest);
  }
}

module.exports = { GuardedPrismaClient };
