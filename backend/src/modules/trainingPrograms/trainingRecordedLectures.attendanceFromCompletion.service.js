'use strict';

/**
 * Institution course policy:
 * - Lecture completion may mark attendance PRESENT only when the lecture is linked to a session.
 * - Do not overwrite present/late/excused records.
 * - Do not change attendance after the enrollment is COMPLETED.
 * - Hours remain session-based; completing a lecture never adds video duration as hours.
 */

const { prisma } = require('../../config/db');
const { recordAudit } = require('../../shared/services/audit.service');

const SOURCE = 'RECORDED_LECTURE_COMPLETION';
const PRESENT_LIKE = new Set(['present', 'late', 'excused']);

async function upsertPresentInTx(tx, { lectureId, enrollmentId, userId }) {
  const lecture = await tx.training_materials.findUnique({
    where: { id: lectureId },
    select: { id: true, session_id: true, program_id: true, title: true, material_type: true },
  });
  if (!lecture || lecture.material_type !== 'RECORDED_LECTURE') return { skipped: 'LECTURE_NOT_FOUND' };
  if (!lecture.session_id) return { skipped: 'NO_LINKED_SESSION' };

  const session = await tx.training_sessions.findUnique({
    where: { id: lecture.session_id },
    select: { id: true, cohort_id: true, title: true },
  });
  if (!session) return { skipped: 'SESSION_MISMATCH' };

  const enrollment = await tx.training_enrollments.findUnique({
    where: { id: enrollmentId },
    select: { id: true, user_id: true, cohort_id: true, status: true, organization_id: true },
  });
  if (
    !enrollment ||
    String(enrollment.user_id) !== String(userId) ||
    String(enrollment.cohort_id) !== String(session.cohort_id)
  ) {
    return { skipped: 'ENROLLMENT_INVALID' };
  }
  if (!['ACTIVE', 'APPROVED', 'REQUIREMENTS_COMPLETED'].includes(enrollment.status)) {
    return { skipped: enrollment.status === 'COMPLETED' ? 'ENROLLMENT_FINALIZED' : 'ENROLLMENT_INVALID' };
  }

  const existing = await tx.training_attendance_records.findUnique({
    where: {
      session_id_enrollment_id: { session_id: session.id, enrollment_id: enrollment.id },
    },
  });
  if (existing && PRESENT_LIKE.has(String(existing.status).toLowerCase())) {
    return {
      skipped: 'ALREADY_ATTENDED',
      changed: false,
      attendanceId: existing.id,
      sessionId: session.id,
      lectureTitle: lecture.title,
      sessionTitle: session.title,
    };
  }

  const row = existing
    ? await tx.training_attendance_records.update({
        where: { id: existing.id },
        data: {
          status: 'present',
          marked_via: SOURCE,
          marked_by: userId,
          reason: 'Automatically marked present after completing linked Recorded Lecture',
          confirmed_at: existing.confirmed_at || new Date(),
          updated_at: new Date(),
        },
      })
    : await tx.training_attendance_records.create({
        data: {
          session_id: session.id,
          enrollment_id: enrollment.id,
          user_id: userId,
          status: 'present',
          marked_via: SOURCE,
          marked_by: userId,
          reason: 'Automatically marked present after completing linked Recorded Lecture',
          confirmed_at: new Date(),
        },
      });

  return {
    changed: true,
    created: !existing,
    oldStatus: existing?.status || null,
    attendanceId: row.id,
    sessionId: session.id,
    enrollmentId: enrollment.id,
    organizationId: enrollment.organization_id,
    lectureTitle: lecture.title,
    sessionTitle: session.title,
  };
}

async function finalizeAttendanceSideEffects(effect) {
  if (!effect?.changed || !effect.enrollmentId) return;
  try {
    const { computeAndPersistProgress } = require('./trainingPrograms.service');
    await computeAndPersistProgress(effect.enrollmentId);
  } catch {
    // Progress recompute is best-effort; attendance row is already committed.
  }
  await recordAudit({
    userId: effect.userId || null,
    organizationId: effect.organizationId || null,
    actionType: 'ATTENDANCE_MARKED_PRESENT_FROM_RECORDED_LECTURE',
    entityType: 'training_attendance',
    entityId: effect.attendanceId,
    newValues: {
      sessionId: effect.sessionId,
      enrollmentId: effect.enrollmentId,
      source: SOURCE,
      oldStatus: effect.oldStatus,
    },
  }).catch(() => null);
}

module.exports = {
  SOURCE,
  upsertPresentInTx,
  finalizeAttendanceSideEffects,
};
