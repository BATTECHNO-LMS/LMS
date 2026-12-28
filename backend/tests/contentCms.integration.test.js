'use strict';

require('./helpers/requireIntegrationDb');

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { prisma } = require('../src/config/db');
const { ensureIntegrationFixtures, bearerForUser } = require('./helpers/fieldTrainingIntegration');

describe('CMS, announcements and managed popups', () => {
  let fx;
  let admin;
  let student;
  let announcementId;
  let popupId;

  const call = async (method, url, auth, body, statuses = [200, 201]) => {
    const req = request(app)[method](`/api/v1${url}`).set('Authorization', auth);
    const res = await (body ? req.send(body) : req);
    assert.ok(statuses.includes(res.status), `${method} ${url}: ${res.status} ${JSON.stringify(res.body)}`);
    return res.body.data;
  };
  const idOf = (data, key) => data?.id || data?.[key]?.id;

  before(async () => {
    fx = await ensureIntegrationFixtures();
    admin = bearerForUser(fx.admin);
    student = bearerForUser(fx.student);
  });

  after(async () => {
    if (announcementId) await prisma.announcements.deleteMany({ where: { id: announcementId } });
    if (popupId) await prisma.managed_popups.deleteMany({ where: { id: popupId } });
    await prisma.$disconnect();
  });

  it('creates, targets, publishes and archives an announcement', async () => {
    const created = await call('post', '/admin/announcements', admin, {
      admin_name: 'integration announcement',
      title_ar: 'إعلان اختبار',
      content_ar: 'محتوى الإعلان',
      cta_label: 'افتح',
      cta_url: '/student',
      targets: [
        { target_type: 'SPECIALTY', specialization_id: fx.specialty.id },
        { target_type: 'USER', user_id: fx.student.id },
        { target_type: 'PROGRESS_RANGE', progress_min: 0, progress_max: 100 },
      ],
      channels: [{ channel_code: 'TOP_BANNER' }, { channel_code: 'DASHBOARD_CARD' }],
    });
    announcementId = idOf(created, 'announcement');
    assert.ok(announcementId, JSON.stringify(created));

    const targets = await prisma.announcement_targets.findMany({ where: { announcement_id: announcementId } });
    assert.ok(targets.some((t) => t.specialization_id === fx.specialty.id));
    const channels = await prisma.announcement_channels.findMany({ where: { announcement_id: announcementId } });
    assert.deepEqual(channels.map((c) => c.channel_code).sort(), ['DASHBOARD_CARD', 'TOP_BANNER']);

    await call('patch', `/admin/announcements/${announcementId}`, admin, {
      title_ar: 'إعلان محدث',
      targets: [{ target_type: 'USER', user_id: fx.student.id }],
    });
    await call('post', `/admin/announcements/${announcementId}/publish`, admin, {});
    const active = await call('get', '/announcements/active', student);
    assert.ok(JSON.stringify(active).includes(announcementId));
    await call('post', `/announcements/${announcementId}/view`, student, { channel: 'TOP_BANNER' });
    await call('get', `/admin/announcements/${announcementId}/analytics`, admin);
    await call('get', '/admin/announcements', admin);
    await call('post', `/admin/announcements/${announcementId}/pause`, admin, {});
    await call('post', `/admin/announcements/${announcementId}/archive`, admin, {});
    await call('get', '/admin/announcements', student, null, [403]);
  });

  it('creates, publishes and dismisses a managed popup', async () => {
    const created = await call('post', '/admin/popups', admin, {
      admin_name: 'integration popup',
      title_ar: 'نافذة اختبار',
      body_ar: 'محتوى النافذة',
      cta_label: 'متابعة',
      cta_url: '/student',
      target_user_ids: [fx.student.id],
      priority: 0,
    });
    popupId = idOf(created, 'popup');
    assert.ok(popupId, JSON.stringify(created));
    const row = await prisma.managed_popups.findUnique({ where: { id: popupId } });
    assert.equal(row.cta_label, 'متابعة');
    assert.deepEqual(row.target_user_ids, [fx.student.id]);

    await call('patch', `/admin/popups/${popupId}`, admin, { cta_label: 'ابدأ' });
    await call('post', `/admin/popups/${popupId}/publish`, admin);
    const active = await call('get', '/popups/active', student);
    assert.ok(JSON.stringify(active).includes(popupId));
    await call('post', `/popups/${popupId}/view`, student);
    await call('post', `/popups/${popupId}/dismiss`, student);
    await call('get', '/admin/popups', admin);
    await call('post', `/admin/popups/${popupId}/archive`, admin);
  });

  it('serves help, user guide and notification engine endpoints', async () => {
    for (const url of [
      '/admin/help/categories',
      '/admin/help/articles',
      '/admin/help/analytics',
      '/admin/user-guides',
      '/admin/notification-rules',
      '/admin/notification-rules/catalog',
      '/admin/notification-templates',
      '/admin/notifications/deliveries',
      '/admin/notifications/failures',
      '/admin/notifications/analytics',
    ]) {
      // eslint-disable-next-line no-await-in-loop
      await call('get', url, admin);
    }
    for (const url of ['/help/categories', '/help/articles', '/onboarding/active', '/notifications']) {
      // eslint-disable-next-line no-await-in-loop
      await call('get', url, student);
    }
  });
});
