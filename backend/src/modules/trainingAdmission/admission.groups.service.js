'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { previewDistribution, openSeats, compatibility } = require('./admission.scheduling.engine');
const { transitionApplication } = require('./admission.applications.service');
const { assertTransition } = require('./admission.status');
const seats = require('./admission.seats');
const v = require('./admission.validation');

async function listGroups(filters = {}) {
  await seats.expireReservations();
  if (filters.status && !v.GROUP_STATUS.includes(filters.status)) throw new ApiError(400, 'Invalid group status');
  return prisma.admission_training_groups.findMany({
    where: {
      ...(filters.campaignId ? { campaign_id: v.parseId(filters.campaignId) } : {}),
      ...(filters.status ? { status: filters.status } : {}),
    },
    include: { pathway: true, room: true, trainer_profile: true },
    orderBy: { created_at: 'desc' },
  });
}

async function upsertGroup(body) {
  const input = v.parse(v.groupSchema, {
    ...body,
    nameAr: body.nameAr ?? body.name_ar,
    nameEn: body.nameEn ?? body.name_en,
  });
  if (input.minCapacity > input.maxCapacity) throw new ApiError(400, 'Minimum capacity exceeds maximum capacity');
  if (input.startsOn && input.endsOn && input.endsOn < input.startsOn) {
    throw new ApiError(400, 'End date must be after the start date');
  }
  const [campaign, pathway] = await Promise.all([
    prisma.admission_campaigns.findUnique({ where: { id: input.campaignId } }),
    prisma.admission_pathways.findUnique({ where: { id: input.pathwayId } }),
  ]);
  if (!campaign || !pathway) throw new ApiError(400, 'Campaign or pathway not found');
  if (!campaign.categories.includes(input.category)) throw new ApiError(400, 'Category not supported by this campaign');
  const data = {
    campaign_id: input.campaignId,
    pathway_id: input.pathwayId,
    code: input.code,
    name_ar: input.nameAr,
    name_en: input.nameEn || input.nameAr,
    category: input.category,
    delivery_mode: input.deliveryMode,
    trainer_profile_id: input.trainerProfileId,
    room_id: input.roomId,
    starts_on: input.startsOn,
    ends_on: input.endsOn,
    weekly_schedule: input.weeklySchedule || undefined,
    required_hours: input.requiredHours,
    min_capacity: input.minCapacity,
    max_capacity: input.maxCapacity,
    status: input.status,
    updated_at: new Date(),
  };
  if (!input.id) return prisma.admission_training_groups.create({ data });
  return prisma.$transaction(async (tx) => {
    const group = await seats.lockGroup(tx, input.id);
    if (!group) throw new ApiError(404, 'Group not found');
    if (input.maxCapacity < group.reserved_seats + group.confirmed_seats) {
      throw new ApiError(409, 'Capacity cannot be lower than the seats already taken', null, 'ADMISSION_CAPACITY');
    }
    return tx.admission_training_groups.update({ where: { id: input.id }, data });
  });
}

async function listRooms() {
  return prisma.admission_rooms.findMany({ orderBy: { name_ar: 'asc' } });
}

async function upsertRoom(body) {
  const input = v.parse(v.roomSchema, {
    ...body,
    nameAr: body.nameAr ?? body.name_ar,
    nameEn: body.nameEn ?? body.name_en,
    locationAr: body.locationAr ?? body.location_ar,
    locationEn: body.locationEn ?? body.location_en,
    seatCapacity: body.seatCapacity ?? body.seat_capacity,
    computerCount: body.computerCount ?? body.computer_count,
  });
  const data = {
    name_ar: input.nameAr,
    name_en: input.nameEn,
    location_ar: input.locationAr,
    location_en: input.locationEn,
    seat_capacity: input.seatCapacity,
    computer_count: input.computerCount,
    equipment_json: input.equipmentJson || undefined,
    pathway_tags: input.pathwayTags,
    operating_hours: input.operatingHours || undefined,
    is_active: input.isActive,
    updated_at: new Date(),
  };
  if (input.id) return prisma.admission_rooms.update({ where: { id: input.id }, data });
  return prisma.admission_rooms.create({ data });
}

async function listTrainers() {
  const rows = await prisma.admission_trainer_profiles.findMany({ orderBy: { created_at: 'desc' } });
  const users = await prisma.users.findMany({
    where: { id: { in: rows.map((r) => r.user_id) } },
    select: { id: true, full_name: true, email: true },
  });
  const byId = new Map(users.map((u) => [u.id, u]));
  return rows.map((r) => ({ ...r, user: byId.get(r.user_id) || null }));
}

async function upsertTrainer(body) {
  const input = v.parse(v.trainerSchema, body);
  const user = await prisma.users.findFirst({
    where: { email: { equals: input.email, mode: 'insensitive' } },
    select: { id: true },
  });
  if (!user) throw new ApiError(404, 'No account exists for this email');
  const data = {
    specializations: input.specializations,
    max_weekly_hours: input.maxWeeklyHours,
    is_active: input.isActive,
    updated_at: new Date(),
  };
  return prisma.admission_trainer_profiles.upsert({
    where: { user_id: user.id },
    create: { ...data, user_id: user.id, pathway_codes: [] },
    update: data,
  });
}

async function listSessions() {
  return prisma.admission_sessions.findMany({
    include: { group: { select: { id: true, code: true, name_ar: true, name_en: true } }, room: true },
    orderBy: { starts_at: 'asc' },
    take: 500,
  });
}

async function createSession(body) {
  const input = v.parse(v.sessionSchema, body);
  if (input.endsAt <= input.startsAt) throw new ApiError(400, 'Session end must be after its start');
  return prisma.$transaction(async (tx) => {
    const group = await seats.lockGroup(tx, input.groupId);
    if (!group) throw new ApiError(404, 'Group not found');
    const resources = [{ group_id: group.id }];
    if (group.room_id) resources.push({ room_id: group.room_id });
    if (group.trainer_profile_id) resources.push({ trainer_profile_id: group.trainer_profile_id });
    const clash = await tx.admission_sessions.findFirst({
      where: {
        status: 'scheduled',
        starts_at: { lt: input.endsAt },
        ends_at: { gt: input.startsAt },
        OR: resources,
      },
    });
    if (clash) throw new ApiError(409, 'The group, room or trainer is already booked at this time', null, 'ADMISSION_SESSION_CONFLICT');
    return tx.admission_sessions.create({
      data: {
        group_id: group.id,
        room_id: group.room_id,
        trainer_profile_id: group.trainer_profile_id,
        title_ar: input.titleAr,
        title_en: input.titleEn,
        starts_at: input.startsAt,
        ends_at: input.endsAt,
      },
    });
  });
}

async function cancelSession(id) {
  return prisma.admission_sessions.update({
    where: { id: v.parseId(id) },
    data: { status: 'cancelled', updated_at: new Date() },
  });
}

async function runSchedulingPreview(body) {
  const { campaignId, applicationIds, groupIds } = v.parse(v.previewSchema, body);
  await seats.expireReservations();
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
      status: 'open',
    },
    include: { room: true, trainer_profile: true, pathway: true },
  });
  return previewDistribution({ applications, groups });
}

async function commitDistribution(body, actorUserId) {
  const { campaignId, assignments, holdHours } = v.parse(v.commitSchema, body);
  await seats.expireReservations();
  // Lock in a stable order to avoid deadlocks between concurrent commits.
  const ordered = [...assignments].sort((a, b) => a.applicationId.localeCompare(b.applicationId));
  return prisma.$transaction(
    async (tx) => {
      const results = [];
      for (const row of ordered) {
        const app = await seats.lockApplication(tx, row.applicationId);
        if (!app || app.campaign_id !== campaignId) throw new ApiError(404, 'Application not found');
        assertTransition(app.status, 'SCHEDULE_PROPOSED');
        const group = await seats.lockGroup(tx, row.groupId);
        if (!group || group.campaign_id !== campaignId || group.status !== 'open') {
          throw new ApiError(400, 'Group is not open for this campaign');
        }
        const open = openSeats(group, group.room);
        if (open <= 0) throw new ApiError(409, `Group ${group.code} is full`, null, 'ADMISSION_CAPACITY');
        const { reasons } = compatibility(app, group, open);
        if (reasons.length) {
          throw new ApiError(409, `Group ${group.code} is not compatible`, { reasons }, 'ADMISSION_INCOMPATIBLE');
        }

        await tx.admission_training_groups.update({
          where: { id: group.id },
          data: { reserved_seats: { increment: 1 }, updated_at: new Date() },
        });
        const assignment = {
          status: 'proposed',
          score_json: { score: row.score ?? null },
          explanation_ar: row.explanation_ar,
          explanation_en: row.explanation_en,
          assigned_by_id: actorUserId || null,
          confirmed_at: null,
          updated_at: new Date(),
        };
        await tx.admission_group_assignments.upsert({
          where: { group_id_application_id: { group_id: group.id, application_id: app.id } },
          create: { ...assignment, group_id: group.id, application_id: app.id },
          update: assignment,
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
        await tx.admission_waitlist_entries.updateMany({
          where: { application_id: app.id, status: 'waiting' },
          data: { status: 'offered', updated_at: new Date() },
        });
        await tx.admission_reschedule_requests.updateMany({
          where: { application_id: app.id, status: 'pending' },
          data: { status: 'resolved', decided_by_id: actorUserId || null, updated_at: new Date() },
        });
        await seats.setStatus(tx, app, 'SCHEDULE_PROPOSED', { actorUserId, reason: 'scheduling_commit' });
        results.push({ applicationId: app.id, groupId: group.id });
      }
      return results;
    },
    { timeout: 30000 }
  );
}

async function placeOnWaitlist(applicationId, reason, actorUserId) {
  await transitionApplication(applicationId, 'WAITLISTED', { actorUserId, reason });
  return prisma.admission_waitlist_entries.findUnique({ where: { application_id: applicationId } });
}

module.exports = {
  listGroups,
  upsertGroup,
  listRooms,
  upsertRoom,
  listTrainers,
  upsertTrainer,
  listSessions,
  createSession,
  cancelSession,
  runSchedulingPreview,
  commitDistribution,
  placeOnWaitlist,
};
