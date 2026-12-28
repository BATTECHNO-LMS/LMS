'use strict';

require('./helpers/requireIntegrationDb');

const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const app = require('../src/app');
const { prisma } = require('../src/config/db');
const { ensureIntegrationFixtures, bearerForUser } = require('./helpers/fieldTrainingIntegration');

const ADMIN = '/api/v1/admin/training-admission';
const PUBLIC = '/api/v1/public/training-admission';
const STUDENT = '/api/v1/student/training-admission';

describe('training admission and scheduling', () => {
  let fx;
  let admin;
  let student;
  let instructor;
  let campaign;
  let pathway;
  let group;
  let applicationId;
  let tracking;
  const suffix = Date.now().toString(36);

  const call = async (method, url, auth, body, status = 200) => {
    let req = request(app)[method](url);
    if (auth) req = req.set('Authorization', auth);
    const res = await (body ? req.send(body) : req);
    assert.equal(res.status, status, `${method} ${url}: ${JSON.stringify(res.body)}`);
    return res.body.data;
  };

  before(async () => {
    fx = await ensureIntegrationFixtures();
    admin = bearerForUser(fx.admin);
    student = bearerForUser(fx.student);
    instructor = bearerForUser(fx.instructor);
  });

  after(async () => {
    if (campaign) {
      const apps = await prisma.admission_applications.findMany({ where: { campaign_id: campaign.id }, select: { id: true } });
      const ids = apps.map((a) => a.id);
      await prisma.admission_seat_reservations.deleteMany({ where: { application_id: { in: ids } } });
      await prisma.admission_group_assignments.deleteMany({ where: { application_id: { in: ids } } });
      await prisma.admission_applications.deleteMany({ where: { id: { in: ids } } });
      await prisma.admission_sessions.deleteMany({ where: { group: { campaign_id: campaign.id } } });
      await prisma.admission_training_groups.deleteMany({ where: { campaign_id: campaign.id } });
      await prisma.admission_campaigns.delete({ where: { id: campaign.id } });
    }
    await prisma.$disconnect();
  });

  it('restricts administration to platform administrators', async () => {
    await call('get', `${ADMIN}/overview`, null, null, 401);
    await call('get', `${ADMIN}/overview`, student, null, 403);
    await call('get', `${ADMIN}/applications`, instructor, null, 403);
    await call('get', `${ADMIN}/overview`, admin);
  });

  it('manages campaigns, pathways, schools, rooms, trainers, groups and sessions', async () => {
    const pathways = await call('get', `${ADMIN}/pathways`, admin);
    pathway = pathways.find((p) => p.categories.includes('UNIVERSITY_FT'));
    assert.ok(pathway);

    const body = {
      code: `IT-${suffix}`,
      name_ar: 'حملة اختبار',
      name_en: 'Integration campaign',
      categories: ['UNIVERSITY_FT'],
      status: 'draft',
    };
    campaign = await call('put', `${ADMIN}/campaigns`, admin, body);
    let config = await call('get', `${PUBLIC}/config`);
    assert.equal(config.campaigns.some((c) => c.id === campaign.id), false);

    await call('post', `${PUBLIC}/applications`, null, {
      campaignId: campaign.id,
      category: 'UNIVERSITY_FT',
      fullNameAr: 'متقدم',
      email: 'closed@example.test',
      phone: '0790000000',
      availability: { sun: ['morning'] },
    }, 400);

    campaign = await call('put', `${ADMIN}/campaigns`, admin, { ...body, id: campaign.id, status: 'published', public_visible: true });
    config = await call('get', `${PUBLIC}/config`);
    assert.equal(config.campaigns.some((c) => c.id === campaign.id), true);

    const school = await call('put', `${ADMIN}/schools`, admin, { nameAr: `مدرسة ${suffix}` });
    await prisma.admission_schools.delete({ where: { id: school.id } });

    const room = await call('put', `${ADMIN}/rooms`, admin, { nameAr: `قاعة ${suffix}`, seatCapacity: 10 });
    const trainer = await call('put', `${ADMIN}/trainers`, admin, { email: fx.instructor.email, specializations: ['web'] });
    group = await call('put', `${ADMIN}/groups`, admin, {
      campaignId: campaign.id,
      pathwayId: pathway.id,
      code: `G-${suffix}`,
      nameAr: 'مجموعة',
      category: 'UNIVERSITY_FT',
      roomId: room.id,
      trainerProfileId: trainer.id,
      maxCapacity: 1,
      weeklySchedule: { sun: ['morning'] },
    });

    const session = { groupId: group.id, titleAr: 'جلسة', startsAt: '2030-01-06T08:00:00Z', endsAt: '2030-01-06T10:00:00Z' };
    const created = await call('post', `${ADMIN}/sessions`, admin, session, 201);
    await call('post', `${ADMIN}/sessions`, admin, session, 409);
    await call('post', `${ADMIN}/sessions/${created.id}/cancel`, admin);
    await call('post', `${ADMIN}/sessions`, admin, session, 201);
    for (const resource of ['groups', 'rooms', 'trainers', 'sessions', 'schools', 'campaigns']) {
      assert.ok(Array.isArray(await call('get', `${ADMIN}/${resource}`, admin)));
    }
  });

  it('accepts a public application and requires the tracking token', async () => {
    const payload = {
      campaignId: campaign.id,
      category: 'UNIVERSITY_FT',
      pathwayId: pathway.id,
      fullNameAr: 'طالب اختبار',
      email: fx.student.email,
      phone: '0790000000',
      universityId: fx.universityId,
      availability: { sun: ['morning'] },
      idempotencyKey: `idem-${suffix}`,
    };
    const result = await call('post', `${PUBLIC}/applications`, null, payload, 201);
    applicationId = result.application.id;
    tracking = { referenceCode: result.application.referenceCode, token: result.trackingToken };
    const replay = await call('post', `${PUBLIC}/applications`, null, payload, 201);
    assert.equal(replay.replayed, true);
    await call('post', `${PUBLIC}/applications`, null, { ...payload, email: 'other@example.test' }, 409);
    await call('post', `${PUBLIC}/applications/track`, null, { referenceCode: tracking.referenceCode, email: fx.student.email }, 403);
    const tracked = await call('post', `${PUBLIC}/applications/track`, null, tracking);
    assert.equal(tracked.status, 'SUBMITTED');
  });

  it('reviews, schedules and confirms a seat for the owning applicant only', async () => {
    await call('post', `${ADMIN}/applications/${applicationId}/transition`, admin, { status: 'CONFIRMED' }, 400);
    await call('post', `${ADMIN}/applications/${applicationId}/transition`, admin, { status: 'UNDER_REVIEW' });
    await call('post', `${ADMIN}/applications/${applicationId}/transition`, admin, { status: 'PRE_ACCEPTED' });
    await call('post', `${ADMIN}/applications/${applicationId}/transition`, admin, { status: 'SCHEDULE_PROPOSED' }, 400);
    await call('post', `${ADMIN}/applications/${applicationId}/waitlist`, admin, { reason: 'capacity' });

    const preview = await call('post', `${ADMIN}/scheduling/preview`, admin, { campaignId: campaign.id });
    assert.equal(preview.assignments.length, 1);
    await call('post', `${ADMIN}/scheduling/commit`, admin, { campaignId: campaign.id, assignments: preview.assignments });
    let row = await prisma.admission_training_groups.findUnique({ where: { id: group.id } });
    assert.equal(row.reserved_seats, 1);

    await call('post', `${STUDENT}/applications/${applicationId}/confirm-schedule`, instructor, { accept: true }, 404);
    const mine = await call('get', `${STUDENT}/mine`, student);
    const entry = mine.find((a) => a.id === applicationId);
    assert.equal(entry.assignment.group.id, group.id);
    assert.equal(entry.assignment.group.sessions.length, 1);

    await call('post', `${STUDENT}/applications/${applicationId}/confirm-schedule`, student, { accept: false });
    const again = await call('post', `${ADMIN}/scheduling/preview`, admin, { campaignId: campaign.id });
    await call('post', `${ADMIN}/scheduling/commit`, admin, { campaignId: campaign.id, assignments: again.assignments });

    await prisma.admission_seat_reservations.updateMany({
      where: { application_id: applicationId, status: 'held' },
      data: { holds_until: new Date(Date.now() - 1000) },
    });
    const list = await call('get', `${ADMIN}/applications?campaignId=${campaign.id}`, admin);
    assert.equal(list.rows[0].status, 'WAITING_FOR_SCHEDULE');
    assert.equal(list.rows[0].tracking_token_hash, undefined);

    const third = await call('post', `${ADMIN}/scheduling/preview`, admin, { campaignId: campaign.id });
    await call('post', `${ADMIN}/scheduling/commit`, admin, { campaignId: campaign.id, assignments: third.assignments });
    const confirmed = await call('post', `${STUDENT}/applications/${applicationId}/confirm-schedule`, student, { accept: true });
    assert.equal(confirmed.status, 'CONFIRMED');
    row = await prisma.admission_training_groups.findUnique({ where: { id: group.id } });
    assert.equal(row.reserved_seats, 0);
    assert.equal(row.confirmed_seats, 1);

    const detail = await call('get', `${ADMIN}/applications/${applicationId}`, admin);
    assert.ok(detail.status_history.length > 5);
    assert.equal(detail.reschedule_requests[0].status, 'resolved');

    await call('post', `${ADMIN}/applications/${applicationId}/transition`, admin, { status: 'CANCELLED' });
    row = await prisma.admission_training_groups.findUnique({ where: { id: group.id } });
    assert.equal(row.confirmed_seats, 0);
  });
});
