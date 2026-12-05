'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  MODULES,
  ACTIONS,
  ALL_PERMISSION_CODES,
  isWritePermissionCode,
  reviewerAllowedCodes,
  defaultRolePermissionMap,
} = require('../src/utils/permissionCatalog');
const { requirePermission, enforceAcademicReviewerReadOnly } = require('../src/middlewares/permission.middleware');
const { makeRequester, createMockReq, runMiddlewareSync } = require('./helpers/authzFixtures');

describe('permissionCatalog', () => {
  it('defines 11 modules × 7 actions', () => {
    assert.equal(MODULES.length, 11);
    assert.equal(ACTIONS.length, 7);
    assert.equal(ALL_PERMISSION_CODES.length, 77);
  });

  it('reviewer defaults exclude write actions', () => {
    const codes = reviewerAllowedCodes();
    assert.ok(codes.every((c) => !isWritePermissionCode(c)));
    assert.ok(codes.includes('reports.view'));
    assert.ok(codes.includes('reports.export'));
    assert.equal(codes.includes('users.create'), false);
  });

  it('default matrix covers five roles', () => {
    const map = defaultRolePermissionMap();
    assert.equal(map.super_admin.length, 77);
    assert.ok(map.admin.length > 20);
    assert.ok(map.reviewer.every((c) => !isWritePermissionCode(c)));
  });
});

describe('enforceAcademicReviewerReadOnly', () => {
  it('allows GET for reviewer', () => {
    const req = createMockReq({
      method: 'GET',
      originalUrl: '/api/v1/academic/field-training/dashboard',
      user: makeRequester({ roles: ['reviewer'], isGlobal: false }),
    });
    const out = runMiddlewareSync(enforceAcademicReviewerReadOnly, req);
    assert.equal(out.nextCalled, true);
  });

  it('blocks POST for reviewer', () => {
    const req = createMockReq({
      method: 'POST',
      originalUrl: '/api/v1/admin/field-training/opportunities',
      user: makeRequester({ roles: ['reviewer'], isGlobal: false }),
    });
    const out = runMiddlewareSync(enforceAcademicReviewerReadOnly, req);
    assert.equal(out.status, 403);
    assert.equal(out.body?.code, 'REVIEWER_READ_ONLY');
  });

  for (const [method, url] of [
    ['POST', '/api/v1/auth/session/activity'],
    ['POST', '/api/v1/auth/session/presence'],
    ['POST', '/api/v1/auth/sessions/current/end'],
    ['POST', '/api/v1/activity/navigation'],
    ['PATCH', '/api/v1/onboarding/field_training_reviewer/progress'],
    ['POST', '/api/v1/popups/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/dismiss'],
    ['POST', '/api/v1/announcements/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/view'],
  ]) {
    it(`allows own session/UI-state write ${method} ${url} for reviewer`, () => {
      const req = createMockReq({ method, originalUrl: url, user: makeRequester({ roles: ['reviewer'], isGlobal: false }) });
      const out = runMiddlewareSync(enforceAcademicReviewerReadOnly, req);
      assert.equal(out.nextCalled, true);
    });
  }

  for (const [method, url] of [
    ['POST', '/api/v1/academic/field-training/evaluation-reports/zip'],
    ['POST', '/api/v1/academic/field-training/reports/university/generate'],
    ['POST', '/api/v1/auth/session/activity/../../admin/users'],
    ['DELETE', '/api/v1/auth/sessions/current/end'],
    ['POST', '/api/v1/admin/announcements/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/view'],
    ['POST', '/api/v1/onboarding/field_training_reviewer/progress/extra'],
  ]) {
    it(`still blocks ${method} ${url} for reviewer`, () => {
      const req = createMockReq({ method, originalUrl: url, user: makeRequester({ roles: ['reviewer'], isGlobal: false }) });
      const out = runMiddlewareSync(enforceAcademicReviewerReadOnly, req);
      assert.equal(out.status, 403);
      assert.equal(out.body?.code, 'REVIEWER_READ_ONLY');
    });
  }

  it('allows notification PATCH for reviewer', () => {
    const req = createMockReq({
      method: 'PATCH',
      originalUrl: '/api/v1/notifications/aaaaaaaa-aaaa-4aaa-8aaa-aaaaaaaaaaaa/read',
      user: makeRequester({ roles: ['reviewer'], isGlobal: false }),
    });
    const out = runMiddlewareSync(enforceAcademicReviewerReadOnly, req);
    assert.equal(out.nextCalled, true);
  });
});

describe('requirePermission', () => {
  it('denies write permission for reviewer even if listed', () => {
    const mw = requirePermission('users.create');
    const req = createMockReq({
      user: makeRequester({
        roles: ['reviewer'],
        isGlobal: false,
        permissions: ['users.create', 'users.view'],
      }),
    });
    // makeRequester may not pass permissions — set explicitly
    req.user.permissions = ['users.create', 'users.view'];
    const out = runMiddlewareSync(mw, req);
    assert.equal(out.status, 403);
  });

  it('allows admin with matching permission', () => {
    const mw = requirePermission('users.view');
    const req = createMockReq({
      user: makeRequester({ roles: ['admin'], isGlobal: false }),
    });
    req.user.permissions = ['users.view'];
    const out = runMiddlewareSync(mw, req);
    assert.equal(out.nextCalled, true);
  });
});
