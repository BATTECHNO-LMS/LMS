import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { queryKeys, PRIVATE_QUERY_ROOTS } from '../../src/lib/queryKeys.js';

describe('canonical query keys', () => {
  test('private keys include userId and never tokens', () => {
    const a = queryKeys.cms.announcementsActive('user-a');
    const b = queryKeys.cms.announcementsActive('user-b');
    assert.notDeepEqual(a, b);
    assert.equal(a[3], 'user-a');
    assert.equal(b[3], 'user-b');

    const unreadA = queryKeys.notifications.unreadCount('user-a');
    const unreadB = queryKeys.notifications.unreadCount('user-b');
    assert.notDeepEqual(unreadA, unreadB);

    const src = JSON.stringify(queryKeys);
    assert.doesNotMatch(src, /Bearer|token|password|otp/i);
  });

  test('anonymous placeholders are explicit', () => {
    assert.deepEqual(queryKeys.student.dashboardSummary(null), [
      'student',
      'dashboard',
      'summary',
      'anonymous',
    ]);
  });

  test('private query roots cover dashboard hosts', () => {
    for (const root of ['cms', 'notifications', 'onboarding', 'student', 'analytics']) {
      assert.ok(PRIVATE_QUERY_ROOTS.includes(root), root);
    }
  });
});
