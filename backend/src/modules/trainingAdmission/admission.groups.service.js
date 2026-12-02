'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { previewDistribution, openSeats } = require('./admission.scheduling.engine');
const { transitionApplication } = require('./admission.applications.service');
const { assertTransition } = require('./admission.status');

async function listGroups(filters = {}) {
  return prisma.admission_training_groups.findMany({
    where: {
      ...(filters.campaignId ? { campaign_id: filters.campaignId } : {}),
      ...(filters.status ? { status: filters.status } : {}),
    },
    include: {
      pathway: true,
      room: true,
      trainer_profile: true,
    },
    orderBy: { created_at: 'desc' },
  });
}

async function upsertGroup(body) {
  const data = {
    campaign_id: body.campaignId,
    pathway_id: body.pathwayId,
    code: String(body.code || '').trim(),
    name_ar: String(body.name_ar || body.nameAr || '').trim(),
    name_en: String(body.name_en || body.nameEn || '').trim(),
    category: body.category,
    delivery_mode: body.deliveryMode || 'FACE_TO_FACE',
    trainer_profile_id: body.trainerProfileId || null,
    room_id: body.roomId || null,
    starts_on: body.startsOn ? new Date(body.startsOn) : null,
    ends_on: body.endsOn ? new Date(body.endsOn) : null,
    weekly_schedule: body.weeklySchedule || null,
    required_hours: Number(body.requiredHours || 0),
    min_capacity: Number(body.minCapacity || 5),
    max_capacity: Number(body.maxCapacity || 20),
    status: body.status || 'draft',
    updated_at: new Date(),
  };
  if (!data.campaign_id || !data.pathway_id || !data.code || !data.name_ar) {
    throw new ApiError(400, 'Group campaign, pathway, code, and names are required');
  }
  if (body.id) {
    return prisma.admission_training_groups.update({ where: { id: body.id }, data });
  }
  return prisma.admission_training_groups.create({ data });
}

async function listRooms() {
  return prisma.admission_rooms.findMany({ orderBy: { name_ar: 'asc' } });
}

async function upsertRoom(body) {
  const data = {
    name_ar: String(body.name_ar || body.nameAr || '').trim(),
    name_en: body.name_en || body.nameEn || null,
    location_ar: body.location_ar || body.locationAr || null,
    location_en: body.location_en || body.locationEn || null,
    seat_capacity: Number(body.seatCapacity || body.seat_capacity || 0),
    computer_count: body.computerCount ?? body.computer_count ?? null,
    equipment_json: body.equipmentJson || null,
    pathway_tags: body.pathwayTags || [],
    operating_hours: body.operatingHours || null,
    is_active: body.isActive !== false,
    updated_at: new Date(),
  };
  if (!data.name_ar || data.seat_capacity <= 0) throw new ApiError(400, 'Room name and seat capacity required');
  if (body.id) return prisma.admission_rooms.update({ where: { id: body.id }, data });
  return prisma.admission_rooms.create({ data });
}

async function runSchedulingPreview({ campaignId, applicationIds, groupIds }) {
  const applications = await prisma.admission_applications.findMany({
    where: {
      campaign_id: campaignId,
      id: applicationIds?.length ? { in: applicationIds } : undefined,
      status: { in: ['PRE_ACCEPTED', 'WAITING_FOR_SCHEDULE', 'WAITLISTED'] },
    },
  });
  const groups = await prisma.admission_training_groups.findMany({
    where: {
      campaign_id: campaignId,
      id: groupIds?.length ? { in: groupIds } : undefined,
      status: { in: ['draft', 'open'] },
    },
    include: { room: true, trainer_profile: true, pathway: true },
  });
  return previewDistribution({ applications, groups });
}

async function commitDistribution({ campaignId, assignments, actorUserId, holdHours = 48 }) {
  if (!Array.isArray(assignments) || !assignments.length) {
    throw new ApiError(400, 'No assignments to commit');
  }

  return prisma.$transaction(async (tx) => {
    const results = [];
    for (const row of assignments) {
      const group = await tx.admission_training_groups.findUnique({
        where: { id: row.groupId },
        include: { room: true },
      });
      if (!group || group.campaign_id !== campaignId) {
        throw new ApiError(400, `Invalid group ${row.groupId}`);
      }
      const open = openSeats(group, group.room);
      if (open <= 0) throw new ApiError(409, `Group ${group.code} is full`, null, 'ADMISSION_CAPACITY');

      const app = await tx.admission_applications.findUnique({ where: { id: row.applicationId } });
      if (!app) throw new ApiError(404, 'Application not found');
      assertTransition(app.status, 'SCHEDULE_PROPOSED');

      await tx.admission_training_groups.update({
        where: { id: group.id },
        data: { reserved_seats: { increment: 1 }, updated_at: new Date() },
      });

      await tx.admission_group_assignments.create({
        data: {
          group_id: group.id,
          application_id: app.id,
          status: 'proposed',
          score_json: { score: row.score },
          explanation_ar: row.explanation_ar || null,
          explanation_en: row.explanation_en || null,
          assigned_by_id: actorUserId || null,
        },
      });

      await tx.admission_seat_reservations.create({
        data: {
          group_id: group.id,
          application_id: app.id,
          status: 'held',
          holds_until: new Date(Date.now() + holdHours * 60 * 60 * 1000),
          created_by_id: actorUserId || null,
        },
      });

      await tx.admission_applications.update({
        where: { id: app.id },
        data: { status: 'SCHEDULE_PROPOSED', updated_at: new Date() },
      });
      await tx.admission_application_events.create({
        data: {
          application_id: app.id,
          from_status: app.status,
          to_status: 'SCHEDULE_PROPOSED',
          actor_user_id: actorUserId || null,
          reason: 'scheduling_commit',
        },
      });

      results.push({ applicationId: app.id, groupId: group.id });
    }
    return results;
  });
}

async function placeOnWaitlist(applicationId, reason, actorUserId) {
  await transitionApplication(applicationId, 'WAITLISTED', { actorUserId, reason });
  return prisma.admission_waitlist_entries.upsert({
    where: { application_id: applicationId },
    create: { application_id: applicationId, reason: reason || null, priority: 0 },
    update: { status: 'waiting', reason: reason || null, updated_at: new Date() },
  });
}

module.exports = {
  listGroups,
  upsertGroup,
  listRooms,
  upsertRoom,
  runSchedulingPreview,
  commitDistribution,
  placeOnWaitlist,
};
