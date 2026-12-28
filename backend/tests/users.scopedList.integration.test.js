'use strict';

require('./helpers/requireIntegrationDb');

const { it, after } = require('node:test');
const assert = require('node:assert/strict');
const { prisma } = require('../src/config/db');
const usersService = require('../src/modules/users/users.service');
const { ensureIntegrationFixtures } = require('./helpers/fieldTrainingIntegration');

after(() => prisma.$disconnect());

it('lists users and role counts for a university-scoped administrator', async () => {
  const fx = await ensureIntegrationFixtures();
  const result = await usersService.listUsers(
    { page: 1, page_size: 10 },
    { userId: fx.admin.id, universityId: fx.universityId, isGlobal: false }
  );
  assert.ok(result.items.length > 0);
  assert.ok(Object.values(result.role_counts).some((count) => count > 0));
});
