'use strict';

const crypto = require('crypto');
const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { assertOrganizationAccess } = require('../../utils/organizationScope');
const { recordAudit } = require('../../shared/services/audit.service');
const { emitDomainEvent } = require('../notificationEngine');
const { requireOrgWrite, assertTrainerCohortAccess } = require('./trainingPrograms.guards');

async function listCohortSessions(requester, cohortId) {
  const cohort = await prisma.training_cohorts.findUnique({ where: { id: cohortId } });
  if (!cohort) throw new ApiError(404, 'Cohort not found');
  assertOrganizationAccess(requester, cohort.organization_id);
  await assertTrainerCohortAccess(requester, cohortId, 'can_manage_sessions');
  const rows = await prisma.training_sessions.findMany({
    where: { cohort_id: cohortId },
    orderBy: { starts_at: 'asc' },
  });
  return rows.map((r) => ({
    id: r.id,
    title: r.title,
    startsAt: r.starts_at,
    endsAt: r.ends_at,
    hours: r.hours,
    status: r.status,
    location: r.location,
    meetingUrl: r.meeting_url,
  }));
}

async function createSession(requester, cohortId, body) {
  const cohort = await prisma.training_cohorts.findUnique({ where: { id: cohortId } });
  if (!cohort) throw new ApiError(404, 'Cohort not found');
  requireOrgWrite(requester);
  assertOrganizationAccess(requester, cohort.organization_id);
  await assertTrainerCohortAccess(requester, cohortId, 'can_manage_sessions');
  const startsAt = new Date(body.starts_at);
  const endsAt = new Date(body.ends_at);
  if (Number.isNaN(startsAt.getTime()) || Number.isNaN(endsAt.getTime()) || endsAt <= startsAt) {
    throw new ApiError(400, 'وقت نهاية الجلسة يجب أن يكون بعد وقت البداية.');
  }
  const overlap = await prisma.training_sessions.findFirst({
    where: {
      cohort_id: cohortId,
      status: { not: 'CANCELLED' },
      starts_at: { lt: endsAt },
      ends_at: { gt: startsAt },
    },
    select: { id: true, title: true },
  });
  if (overlap) {
    throw new ApiError(409, `يوجد تعارض مع الجلسة: ${overlap.title}`, null, 'SESSION_OVERLAP');
  }
  const row = await prisma.training_sessions.create({
    data: {
      cohort_id: cohortId,
      title: body.title,
      description: body.description ?? null,
      instructor_id: body.instructor_id ?? null,
      starts_at: new Date(body.starts_at),
      ends_at: new Date(body.ends_at),
      hours: body.hours ?? null,
      session_type: body.session_type ?? null,
      meeting_url: body.meeting_url ?? null,
      location: body.location ?? null,
      attendance_required: body.attendance_required ?? true,
      counts_toward_hours: body.counts_toward_hours ?? true,
      status: body.status || 'SCHEDULED',
    },
  });
  await emitDomainEvent('SESSION_CREATED', {
    organizationId: cohort.organization_id,
    entityType: 'training_session',
    entityId: row.id,
    templateVars: { session_title: row.title },
  }).catch(() => null);
  await recordAudit({
    userId: requester.userId,
    organizationId: cohort.organization_id,
    actionType: 'TRAINING_SESSION_CREATED',
    entityType: 'training_session',
    entityId: row.id,
    newValues: { title: row.title, cohort_id: cohortId, program_id: cohort.program_id, startsAt: row.starts_at, endsAt: row.ends_at },
  });
  return { id: row.id, title: row.title, startsAt: row.starts_at, endsAt: row.ends_at };
}

async function updateSession(requester, sessionId, body = {}) {
  const session = await prisma.training_sessions.findUnique({
    where: { id: sessionId },
    include: { training_cohorts: true },
  });
  if (!session) throw new ApiError(404, 'Session not found');
  requireOrgWrite(requester);
  assertOrganizationAccess(requester, session.training_cohorts.organization_id);
  await assertTrainerCohortAccess(requester, session.cohort_id, 'can_manage_sessions');

  const payload = body && typeof body === 'object' ? body : {};
  const nextStarts = payload.starts_at !== undefined ? new Date(payload.starts_at) : session.starts_at;
  const nextEnds = payload.ends_at !== undefined ? new Date(payload.ends_at) : session.ends_at;
  if (Number.isNaN(nextStarts.getTime()) || Number.isNaN(nextEnds.getTime()) || nextEnds <= nextStarts) {
    throw new ApiError(400, 'وقت نهاية الجلسة يجب أن يكون بعد وقت البداية.');
  }
  const restoring = session.status === 'CANCELLED' && payload.status !== undefined && payload.status !== 'CANCELLED';
  if (payload.starts_at !== undefined || payload.ends_at !== undefined || restoring) {
    const overlap = await prisma.training_sessions.findFirst({
      where: {
        cohort_id: session.cohort_id,
        id: { not: sessionId },
        status: { not: 'CANCELLED' },
        starts_at: { lt: nextEnds },
        ends_at: { gt: nextStarts },
      },
      select: { id: true, title: true },
    });
    if (overlap) throw new ApiError(409, `يوجد تعارض مع الجلسة: ${overlap.title}`, null, 'SESSION_OVERLAP');
  }
  const row = await prisma.training_sessions.update({
    where: { id: sessionId },
    data: {
      ...(payload.title !== undefined ? { title: payload.title } : {}),
      ...(payload.description !== undefined ? { description: payload.description } : {}),
      ...(payload.starts_at !== undefined ? { starts_at: nextStarts } : {}),
      ...(payload.ends_at !== undefined ? { ends_at: nextEnds } : {}),
      ...(payload.hours !== undefined ? { hours: payload.hours } : {}),
      ...(payload.session_type !== undefined ? { session_type: payload.session_type } : {}),
      ...(payload.meeting_url !== undefined ? { meeting_url: payload.meeting_url } : {}),
      ...(payload.location !== undefined ? { location: payload.location } : {}),
      ...(payload.status !== undefined ? { status: payload.status } : {}),
      ...(payload.attendance_required !== undefined
        ? { attendance_required: Boolean(payload.attendance_required) }
        : {}),
      updated_at: new Date(),
    },
  });

  await recordAudit({
    userId: requester.userId,
    organizationId: session.training_cohorts.organization_id,
    actionType: row.status === 'CANCELLED' && session.status !== 'CANCELLED' ? 'TRAINING_SESSION_CANCELLED' : 'TRAINING_SESSION_UPDATED',
    entityType: 'training_session',
    entityId: row.id,
    oldValues: { title: session.title, status: session.status, startsAt: session.starts_at, endsAt: session.ends_at },
    newValues: {
      title: row.title,
      status: row.status,
      startsAt: row.starts_at,
      endsAt: row.ends_at,
      program_id: session.training_cohorts.program_id,
    },
  });

  return {
    id: row.id,
    title: row.title,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
    location: row.location,
    meetingUrl: row.meeting_url,
    hours: row.hours,
  };
}

async function setAttendanceStatus(requester, sessionId, body = {}) {
  const session = await prisma.training_sessions.findUnique({
    where: { id: sessionId },
    include: { training_cohorts: true },
  });
  if (!session) throw new ApiError(404, 'Session not found');
  requireOrgWrite(requester);
  assertOrganizationAccess(requester, session.training_cohorts.organization_id);
  await assertTrainerCohortAccess(requester, session.cohort_id, 'can_manage_attendance');

  const enrollmentId = body.enrollment_id;
  const status = String(body.status || '').trim().toLowerCase();
  const allowed = new Set(['present', 'absent', 'late', 'excused']);
  if (!enrollmentId || !allowed.has(status)) {
    throw new ApiError(400, 'enrollment_id وحالة حضور صالحة مطلوبان (present|absent|late|excused).');
  }

  const enrollment = await prisma.training_enrollments.findFirst({
    where: { id: enrollmentId, cohort_id: session.cohort_id },
  });
  if (!enrollment) throw new ApiError(404, 'التسجيل غير موجود في دفعة هذه الجلسة.');

  const previous = await prisma.training_attendance_records.findUnique({
    where: { session_id_enrollment_id: { session_id: sessionId, enrollment_id: enrollmentId } },
  });
  const reason = String(body.reason || body.note || '').trim();
  if (previous && previous.status !== status && reason.length < 3) {
    throw new ApiError(400, 'سبب تصحيح الحضور مطلوب عند تغيير سجل قائم.');
  }

  const now = new Date();
  const record = await prisma.training_attendance_records.upsert({
    where: {
      session_id_enrollment_id: { session_id: sessionId, enrollment_id: enrollmentId },
    },
    create: {
      session_id: sessionId,
      enrollment_id: enrollmentId,
      user_id: enrollment.user_id,
      status,
      marked_via: 'TRAINER_MANUAL',
      marked_by: requester.userId,
      confirmed_at: now,
      reason: body.note || body.reason || null,
    },
    update: {
      status,
      marked_via: 'TRAINER_MANUAL',
      marked_by: requester.userId,
      reason: body.note || body.reason || null,
      confirmed_at: now,
      updated_at: now,
    },
  });

  await recordAudit({
    userId: requester.userId,
    subjectUserId: enrollment.user_id,
    organizationId: session.training_cohorts.organization_id,
    actionType: previous && previous.status !== status ? 'TRAINING_ATTENDANCE_CORRECTED' : 'TRAINING_ATTENDANCE_SET',
    entityType: 'training_attendance_record',
    entityId: record.id,
    oldValues: previous ? { status: previous.status, sessionId, enrollmentId } : undefined,
    newValues: { sessionId, enrollmentId, status, reason: reason || null, program_id: session.training_cohorts.program_id },
  });
  if (enrollment.status !== 'COMPLETED') {
    const { computeAndPersistProgress } = require('./trainingPrograms.service');
    await computeAndPersistProgress(enrollmentId).catch(() => null);
  }

  return {
    id: record.id,
    sessionId,
    enrollmentId,
    status: record.status,
    markedVia: record.marked_via,
  };
}

async function openAttendanceWindow(requester, sessionId, body = {}) {
  const session = await prisma.training_sessions.findUnique({
    where: { id: sessionId },
    include: { training_cohorts: true },
  });
  if (!session) throw new ApiError(404, 'Session not found');
  requireOrgWrite(requester);
  assertOrganizationAccess(requester, session.training_cohorts.organization_id);
  await assertTrainerCohortAccess(requester, session.cohort_id, 'can_manage_attendance');

  const code = String(body.code || Math.floor(100000 + Math.random() * 900000));
  const codeHash = crypto.createHash('sha256').update(code).digest('hex');
  const duration = Number(body.duration_seconds || 120);
  const opensAt = new Date();
  const closesAt = new Date(opensAt.getTime() + duration * 1000);
  const lateClosesAt = new Date(closesAt.getTime() + (Number(body.late_seconds || 120) * 1000));

  await prisma.training_attendance_windows.updateMany({
    where: { session_id: sessionId, is_active: true },
    data: { is_active: false, updated_at: new Date() },
  });

  const window = await prisma.training_attendance_windows.create({
    data: {
      session_id: sessionId,
      code_hash: codeHash,
      opens_at: opensAt,
      closes_at: closesAt,
      late_closes_at: lateClosesAt,
      duration_seconds: duration,
      is_active: true,
      created_by: requester.userId,
    },
  });

  await emitDomainEvent('ATTENDANCE_WINDOW_OPENED', {
    organizationId: session.training_cohorts.organization_id,
    entityType: 'training_attendance_window',
    entityId: window.id,
  }).catch(() => null);

  // Never expose code via public APIs except to opener response.
  return {
    id: window.id,
    opensAt: window.opens_at,
    closesAt: window.closes_at,
    lateClosesAt: window.late_closes_at,
    code,
  };
}

async function confirmAttendance(requester, sessionId, code) {
  const session = await prisma.training_sessions.findUnique({
    where: { id: sessionId },
    include: { training_cohorts: true },
  });
  if (!session) throw new ApiError(404, 'Session not found');

  const enrollment = await prisma.training_enrollments.findFirst({
    where: {
      cohort_id: session.cohort_id,
      user_id: requester.userId,
      status: { in: ['ACTIVE', 'APPROVED', 'REQUIREMENTS_COMPLETED', 'COMPLETED'] },
    },
  });
  if (!enrollment) throw new ApiError(403, 'Not enrolled in this cohort');

  const window = await prisma.training_attendance_windows.findFirst({
    where: { session_id: sessionId, is_active: true },
    orderBy: { created_at: 'desc' },
  });
  if (!window) {
    throw new ApiError(400, 'لا توجد نافذة حضور مفتوحة', null, 'ATTENDANCE_WINDOW_CLOSED');
  }

  const now = new Date();
  const hash = crypto.createHash('sha256').update(String(code || '')).digest('hex');
  if (hash !== window.code_hash) {
    throw new ApiError(400, 'رمز الحضور غير صحيح', null, 'ATTENDANCE_CODE_INVALID');
  }

  let status = 'present';
  if (now > window.closes_at) {
    if (window.late_closes_at && now <= window.late_closes_at) status = 'late';
    else throw new ApiError(400, 'انتهت نافذة الحضور', null, 'ATTENDANCE_CODE_EXPIRED');
  }

  const record = await prisma.training_attendance_records.upsert({
    where: {
      session_id_enrollment_id: { session_id: sessionId, enrollment_id: enrollment.id },
    },
    create: {
      session_id: sessionId,
      enrollment_id: enrollment.id,
      user_id: requester.userId,
      window_id: window.id,
      status,
      marked_via: 'CODE',
      confirmed_at: now,
    },
    update: {
      status,
      window_id: window.id,
      marked_via: 'CODE',
      confirmed_at: now,
      updated_at: now,
    },
  });

  await emitDomainEvent('ATTENDANCE_CONFIRMED', {
    organizationId: session.training_cohorts.organization_id,
    affectedUserId: requester.userId,
    entityType: 'training_attendance_record',
    entityId: record.id,
  }).catch(() => null);

  const { computeAndPersistProgress } = require('./trainingPrograms.service');
  await computeAndPersistProgress(enrollment.id).catch(() => null);

  return { id: record.id, status: record.status };
}

async function markAllPresent(requester, sessionId, { mode = 'safe' } = {}) {
  const session = await prisma.training_sessions.findUnique({
    where: { id: sessionId },
    include: { training_cohorts: true },
  });
  if (!session) throw new ApiError(404, 'Session not found');
  requireOrgWrite(requester);
  assertOrganizationAccess(requester, session.training_cohorts.organization_id);
  await assertTrainerCohortAccess(requester, session.cohort_id, 'can_manage_attendance');

  const enrollments = await prisma.training_enrollments.findMany({
    where: {
      cohort_id: session.cohort_id,
      status: { in: ['ACTIVE', 'APPROVED'] },
    },
    select: { id: true, user_id: true },
  });
  const enrollmentIds = enrollments.map((e) => e.id);
  const existingRows = enrollmentIds.length
    ? await prisma.training_attendance_records.findMany({
        where: { session_id: sessionId, enrollment_id: { in: enrollmentIds } },
        select: { id: true, enrollment_id: true, status: true },
      })
    : [];
  const existingByEnrollment = new Map(existingRows.map((row) => [row.enrollment_id, row]));
  const toCreate = [];
  const toUpdateIds = [];
  const affectedUserIds = [];
  const now = new Date();
  for (const enrollment of enrollments) {
    const existing = existingByEnrollment.get(enrollment.id);
    if (mode === 'safe' && existing && !['absent', 'unconfirmed'].includes(String(existing.status).toLowerCase())) {
      continue;
    }
    affectedUserIds.push(enrollment.user_id);
    if (!existing) {
      toCreate.push({
        session_id: sessionId,
        enrollment_id: enrollment.id,
        user_id: enrollment.user_id,
        status: 'present',
        marked_via: 'MARK_ALL_PRESENT',
        marked_by: requester.userId,
        confirmed_at: now,
        reason: 'mark_all_present',
      });
    } else {
      toUpdateIds.push(existing.id);
    }
  }
  if (toCreate.length) {
    await prisma.training_attendance_records.createMany({ data: toCreate });
  }
  if (toUpdateIds.length) {
    await prisma.training_attendance_records.updateMany({
      where: { id: { in: toUpdateIds } },
      data: {
        status: 'present',
        marked_via: 'MARK_ALL_PRESENT',
        marked_by: requester.userId,
        reason: 'mark_all_present',
        updated_at: now,
      },
    });
  }
  const updated = toCreate.length + toUpdateIds.length;
  await recordAudit({
    userId: requester.userId,
    organizationId: session.training_cohorts.organization_id,
    actionType: 'TRAINING_MARK_ALL_PRESENT',
    entityType: 'training_session',
    entityId: sessionId,
    newValues: {
      mode,
      updated,
      affected_count: affectedUserIds.length,
      affected_student_ids: affectedUserIds.slice(0, 1000),
    },
  });
  const { computeAndPersistProgress } = require('./trainingPrograms.service');
  const affected = new Set(affectedUserIds);
  for (const enrollment of enrollments) {
    if (affected.has(enrollment.user_id)) await computeAndPersistProgress(enrollment.id).catch(() => null);
  }
  return { updated };
}

async function listSessionAttendance(requester, sessionId) {
  const session = await prisma.training_sessions.findUnique({
    where: { id: sessionId },
    include: { training_cohorts: true },
  });
  if (!session) throw new ApiError(404, 'Session not found', null, 'TRAINING_PROGRAM_NOT_FOUND');
  assertOrganizationAccess(requester, session.training_cohorts.organization_id);
  await assertTrainerCohortAccess(requester, session.cohort_id, 'can_manage_attendance');
  const rows = await prisma.training_attendance_records.findMany({
    where: { session_id: sessionId },
    orderBy: { updated_at: 'desc' },
  });
  const windows = await prisma.training_attendance_windows.findMany({
    where: { session_id: sessionId },
    orderBy: { created_at: 'desc' },
    take: 5,
  });
  return {
    sessionId,
    records: rows.map((r) => ({
      id: r.id,
      enrollmentId: r.enrollment_id,
      userId: r.user_id,
      status: r.status,
      confirmedAt: r.confirmed_at,
      markedVia: r.marked_via,
    })),
    windows: windows.map((w) => ({
      id: w.id,
      opensAt: w.opens_at,
      closesAt: w.closes_at,
      lateClosesAt: w.late_closes_at,
      isActive: w.is_active,
    })),
  };
}

module.exports = {
  listCohortSessions,
  createSession,
  updateSession,
  setAttendanceStatus,
  openAttendanceWindow,
  confirmAttendance,
  markAllPresent,
  listSessionAttendance,
};