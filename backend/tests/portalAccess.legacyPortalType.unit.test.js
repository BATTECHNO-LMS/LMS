'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { inferUnambiguousPortalType } = require('../src/modules/auth/portalAccess');
const { loginSchema } = require('../src/modules/auth/auth.validation');

describe('legacy portalType compatibility', () => {
  it('loginSchema accepts missing portalType', () => {
    const parsed = loginSchema.parse({
      email: 'student@example.com',
      password: 'secret-password',
    });
    assert.equal(parsed.portalType, null);
  });

  it('loginSchema still accepts explicit portalType', () => {
    const parsed = loginSchema.parse({
      email: 'student@example.com',
      password: 'secret-password',
      portalType: 'UNIVERSITY',
    });
    assert.equal(parsed.portalType, 'UNIVERSITY');
  });

  it('infers UNIVERSITY when only university eligibility exists', () => {
    const result = inferUnambiguousPortalType({
      isGlobal: false,
      primaryUniversityId: '11111111-1111-1111-1111-111111111111',
      assignments: [],
    });
    assert.equal(result.portalType, 'UNIVERSITY');
  });

  it('infers INSTITUTION when only institution assignment exists', () => {
    const result = inferUnambiguousPortalType({
      isGlobal: false,
      primaryUniversityId: null,
      assignments: [
        {
          organization_id: '22222222-2222-2222-2222-222222222222',
          organizations: { type: 'INSTITUTION', status: 'active' },
        },
      ],
    });
    assert.equal(result.portalType, 'INSTITUTION');
  });

  it('refuses inference for multi-portal accounts', () => {
    const result = inferUnambiguousPortalType({
      isGlobal: false,
      primaryUniversityId: '11111111-1111-1111-1111-111111111111',
      assignments: [
        {
          organization_id: '22222222-2222-2222-2222-222222222222',
          organizations: { type: 'INSTITUTION', status: 'active' },
        },
      ],
    });
    assert.equal(result.portalType, null);
    assert.equal(result.reason, 'ambiguous_multi');
  });

  it('refuses inference for global accounts', () => {
    const result = inferUnambiguousPortalType({
      isGlobal: true,
      primaryUniversityId: null,
      assignments: [],
    });
    assert.equal(result.portalType, null);
    assert.equal(result.reason, 'ambiguous_global');
  });
});
