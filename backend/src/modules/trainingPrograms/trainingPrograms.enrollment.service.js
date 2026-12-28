'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { assertOrganizationAccess, isSystemWideAdmin } = require('../../utils/organizationScope');
const { recordAudit } = require('../../shared/services/audit.service');
const { emitDomainEvent } = require('../notificationEngine');
const { isTrainerOnly } = require('./trainerGuards');
const { requireOrgWrite, assertTrainerCohortAccess } = require('./trainingPrograms.guards');

async function enrollUser(requester, cohortId, body, { skipAudit = false } = {}) {
  const cohort = await prisma.training_cohorts.findUnique({ where: { id: cohortId } });
  if (!cohort) throw new ApiError(404, 'Cohort not found');
  requireOrgWrite(requester);
  assertOrganizationAccess(requester, cohort.organization_id);
  if (isTrainerOnly(requester)) {
    throw new ApiError(403, 'تسجيل المتدربين متاح لمسؤول المؤسسة فقط.');
  }

  const targetUser = await prisma.users.findUnique({ where: { id: body.user_id }, select: { id: true } });
  if (!targetUser) throw new ApiError(404, 'المستخدم غير موجود');
  const [roleLinks, orgAssignments] = await Promise.all([
    prisma.user_roles.findMany({
      where: { user_id: body.user_id },
      select: { role_id: true },
    }),
    prisma.user_organization_assignments.findMany({
      where: { user_id: body.user_id, organization_id: cohort.organization_id, is_active: true },
      select: { role_code: true, organization_id: true },
    }),
  ]);
  const roleIds = roleLinks.map((r) => r.role_id);
  const roles = roleIds.length
    ? await prisma.roles.findMany({ where: { id: { in: roleIds } }, select: { code: true } })
    : [];
  const roleCodes = new Set([
    ...roles.map((r) => r.code).filter(Boolean),
    ...orgAssignments.map((a) => a.role_code).filter(Boolean),
  ]);
  if (!roleCodes.has('trainee') && !roleCodes.has('student')) {
    throw new ApiError(400, 'يمكن تسجيل مستخدم بدور متدرب فقط في دورات المؤسسة.');
  }
  if (!isSystemWideAdmin(requester) && !orgAssignments.length) {
    throw new ApiError(400, 'المتدرب غير مرتبط بهذه المؤسسة.');
  }

  const status = body.status || (body.invite ? 'INVITED' : 'ACTIVE');
  const management = require('./trainingCourseManagement.service');
  const existingSeat = await prisma.training_enrollments.findUnique({
    where: { cohort_id_user_id: { cohort_id: cohortId, user_id: body.user_id } },
    select: { id: true, status: true },
  });
  if (cohort.program_id && !['WITHDRAWN', 'REJECTED'].includes(status)) {
    await management.assertNoActiveProgramEnrollment(cohort.program_id, body.user_id, {
      exceptEnrollmentId: existingSeat?.id,
    });
  }
  if (['APPROVED', 'ACTIVE', 'REQUIREMENTS_COMPLETED', 'COMPLETED', 'NOT_COMPLETED'].includes(status)) {
    const alreadySeated = existingSeat && ['APPROVED', 'ACTIVE', 'REQUIREMENTS_COMPLETED', 'COMPLETED', 'NOT_COMPLETED'].includes(existingSeat.status);
    if (!alreadySeated) await management.assertCapacityAvailable(cohort, 1);
  }
  const previousEnrollment = skipAudit
    ? null
    : await prisma.training_enrollments.findUnique({
        where: { cohort_id_user_id: { cohort_id: cohortId, user_id: body.user_id } },
        select: { id: true, status: true },
      });
  const row = await prisma.training_enrollments.upsert({
    where: { cohort_id_user_id: { cohort_id: cohortId, user_id: body.user_id } },
    create: {
      cohort_id: cohortId,
      user_id: body.user_id,
      organization_id: cohort.organization_id,
      status,
      invited_by: body.invite ? requester.userId : null,
      approved_by: status === 'ACTIVE' || status === 'APPROVED' ? requester.userId : null,
      approved_at: status === 'ACTIVE' || status === 'APPROVED' ? new Date() : null,
    },
    update: {
      status,
      status_reason: body.status_reason ?? null,
      updated_at: new Date(),
    },
  });

  await prisma.training_progress.upsert({
    where: { enrollment_id: row.id },
    create: { enrollment_id: row.id },
    update: {},
  });

  const event =
    status === 'INVITED' ? 'TRAINEE_INVITED' : status === 'APPROVED' || status === 'ACTIVE' ? 'ENROLLMENT_APPROVED' : null;
  if (event) {
    await emitDomainEvent(event, {
      organizationId: cohort.organization_id,
      affectedUserId: body.user_id,
      entityType: 'training_enrollment',
      entityId: row.id,
    }).catch(() => null);
  }

  if (!skipAudit) {
    const removed =
      Boolean(previousEnrollment) &&
      ['WITHDRAWN', 'REJECTED'].includes(row.status) &&
      previousEnrollment.status !== row.status;
    await recordAudit({
      userId: requester.userId,
      subjectUserId: body.user_id,
      organizationId: cohort.organization_id,
      actionType: !previousEnrollment
        ? 'COURSE_ENROLLMENT_CREATED'
        : removed
          ? 'COURSE_ENROLLMENT_REMOVED'
          : 'COURSE_ENROLLMENT_UPDATED',
      entityType: 'training_enrollment',
      entityId: row.id,
      oldValues: previousEnrollment ? { status: previousEnrollment.status } : undefined,
      newValues: {
        cohort_id: cohortId,
        program_id: cohort.program_id ?? null,
        status: row.status,
        status_reason: body.status_reason ?? null,
      },
    });
  }

  return { id: row.id, status: row.status, userId: row.user_id, cohortId };
}

async function listEnrollments(requester, cohortId) {
  const cohort = await prisma.training_cohorts.findUnique({ where: { id: cohortId } });
  if (!cohort) throw new ApiError(404, 'Cohort not found');
  assertOrganizationAccess(requester, cohort.organization_id);
  await assertTrainerCohortAccess(requester, cohortId, 'can_view_trainees');
  const rows = await prisma.training_enrollments.findMany({
    where: { cohort_id: cohortId },
    orderBy: { created_at: 'desc' },
  });
  const userIds = [...new Set(rows.map((r) => r.user_id))];
  const users = userIds.length
    ? await prisma.users.findMany({
        where: { id: { in: userIds } },
        select: { id: true, full_name: true, email: true },
      })
    : [];
  const userMap = new Map(users.map((u) => [u.id, u]));
  return rows.map((r) => ({
    id: r.id,
    userId: r.user_id,
    userName: userMap.get(r.user_id)?.full_name || null,
    fullName: userMap.get(r.user_id)?.full_name || null,
    email: userMap.get(r.user_id)?.email || null,
    status: r.status,
    statusReason: r.status_reason,
    enrolledAt: r.created_at,
  }));
}

async function importEnrollmentsPreview(requester, cohortId, rows) {
  const cohort = await prisma.training_cohorts.findUnique({ where: { id: cohortId } });
  if (!cohort) throw new ApiError(404, 'Cohort not found');
  requireOrgWrite(requester);
  assertOrganizationAccess(requester, cohort.organization_id);
  if (isTrainerOnly(requester)) {
    throw new ApiError(403, 'استيراد المتدربين متاح لمسؤول المؤسسة فقط.');
  }

  const results = [];
  for (const row of rows || []) {
    const email = String(row.email || '').trim().toLowerCase();
    if (!email || !email.includes('@')) {
      results.push({ email, status: 'error', message: 'Invalid email' });
      continue;
    }
    const user = await prisma.users.findUnique({ where: { email } });
    if (!user) {
      results.push({ email, status: 'missing_user', message: 'User not registered' });
      continue;
    }
    const existing = await prisma.training_enrollments.findUnique({
      where: { cohort_id_user_id: { cohort_id: cohortId, user_id: user.id } },
    });
    if (existing) {
      results.push({ email, status: 'duplicate', userId: user.id });
      continue;
    }
    results.push({ email, status: 'ok', userId: user.id, fullName: user.full_name });
  }
  return { preview: results };
}

async function importEnrollmentsCommit(requester, cohortId, rows) {
  const preview = await importEnrollmentsPreview(requester, cohortId, rows);
  const created = [];
  for (const item of preview.preview) {
    if (item.status !== 'ok') continue;
    const enrollment = await enrollUser(
      requester,
      cohortId,
      {
        user_id: item.userId,
        status: 'ACTIVE',
      },
      { skipAudit: true }
    );
    created.push(enrollment);
  }
  const cohort = await prisma.training_cohorts.findUnique({
    where: { id: cohortId },
    select: { organization_id: true, program_id: true },
  });
  const countByStatus = (s) => preview.preview.filter((p) => p.status === s).length;
  await recordAudit({
    userId: requester.userId,
    organizationId: cohort?.organization_id ?? null,
    actionType: 'COURSE_ENROLLMENTS_IMPORTED',
    entityType: 'training_cohort',
    entityId: cohortId,
    newValues: {
      cohort_id: cohortId,
      program_id: cohort?.program_id ?? null,
      total_rows: preview.preview.length,
      created_count: created.length,
      duplicate_count: countByStatus('duplicate'),
      missing_user_count: countByStatus('missing_user'),
      error_count: countByStatus('error'),
      affected_user_ids: created.map((e) => e.userId).slice(0, 500),
      affected_user_ids_truncated: created.length > 500,
    },
  });
  return { createdCount: created.length, created };
}

module.exports = {
  enrollUser,
  listEnrollments,
  importEnrollmentsPreview,
  importEnrollmentsCommit,
};