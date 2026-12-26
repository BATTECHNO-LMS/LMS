'use strict';

const { prisma } = require('../../config/db');
const { recordAudit } = require('../../shared/services/audit.service');
const {
  upsertPresentInTx,
  finalizeAttendanceSideEffects,
} = require('./trainingRecordedLectures.attendanceFromCompletion.service');

const progressIncludeSegments = {
  training_recorded_lecture_watch_segments: {
    orderBy: [{ start_second: 'asc' }, { end_second: 'asc' }],
  },
};

function mapProgressRow(row) {
  if (!row) return null;
  return {
    id: row.id,
    lecture_id: row.lecture_id,
    enrollment_id: row.enrollment_id,
    application_id: row.enrollment_id,
    student_id: row.user_id,
    user_id: row.user_id,
    video_duration_seconds: row.video_duration_seconds,
    unique_watched_seconds: row.unique_watched_seconds,
    total_playback_seconds: row.total_playback_seconds,
    last_position_seconds: row.last_position_seconds,
    progress_percentage: row.progress_percentage == null ? null : Number(row.progress_percentage),
    started_at: row.started_at,
    last_watched_at: row.last_watched_at,
    completed_at: row.completed_at,
    heartbeat_cursors:
      row.heartbeat_cursors && typeof row.heartbeat_cursors === 'object' ? row.heartbeat_cursors : {},
    created_at: row.created_at,
    updated_at: row.updated_at,
    segments: Array.isArray(row.training_recorded_lecture_watch_segments)
      ? row.training_recorded_lecture_watch_segments.map((seg) => ({
          id: seg.id,
          start_second: seg.start_second,
          end_second: seg.end_second,
        }))
      : [],
  };
}

async function findLecture(lectureId) {
  return prisma.training_materials.findUnique({
    where: { id: lectureId },
    select: {
      id: true,
      program_id: true,
      organization_id: true,
      session_id: true,
      is_published: true,
      lecture_status: true,
      duration_seconds: true,
      provider: true,
      provider_video_id: true,
      title: true,
      material_type: true,
      available_from: true,
    },
  });
}

async function findEnrollmentForProgram(programId, userId) {
  return prisma.training_enrollments.findFirst({
    where: {
      user_id: userId,
      training_cohorts: { program_id: programId },
      status: { in: ['ACTIVE', 'APPROVED', 'REQUIREMENTS_COMPLETED', 'COMPLETED'] },
    },
    select: {
      id: true,
      user_id: true,
      status: true,
      organization_id: true,
      cohort_id: true,
    },
  });
}

async function listProgressByEnrollmentAndLectureIds(enrollmentId, lectureIds) {
  if (!enrollmentId || !Array.isArray(lectureIds) || !lectureIds.length) return [];
  return prisma.training_recorded_lecture_progress.findMany({
    where: { enrollment_id: enrollmentId, lecture_id: { in: lectureIds } },
  });
}

async function ensureProgress({ lectureId, enrollmentId, userId, videoDurationSeconds }) {
  const existing = await prisma.training_recorded_lecture_progress.findUnique({
    where: { lecture_id_enrollment_id: { lecture_id: lectureId, enrollment_id: enrollmentId } },
    include: progressIncludeSegments,
  });
  if (existing) return mapProgressRow(existing);
  try {
    const created = await prisma.training_recorded_lecture_progress.create({
      data: {
        lecture_id: lectureId,
        enrollment_id: enrollmentId,
        user_id: userId,
        video_duration_seconds: videoDurationSeconds ?? null,
      },
      include: progressIncludeSegments,
    });
    return mapProgressRow(created);
  } catch (err) {
    if (err?.code !== 'P2002') throw err;
    const raced = await prisma.training_recorded_lecture_progress.findUnique({
      where: { lecture_id_enrollment_id: { lecture_id: lectureId, enrollment_id: enrollmentId } },
      include: progressIncludeSegments,
    });
    return mapProgressRow(raced);
  }
}

async function recordWatchMilestones({ row, started, completed }) {
  const base = {
    userId: row.user_id,
    subjectUserId: row.user_id,
    entityType: 'training_recorded_lecture',
    entityId: row.lecture_id,
  };
  if (started) {
    await recordAudit({
      ...base,
      actionType: 'RECORDED_LECTURE_STARTED',
      newValues: { enrollmentId: row.enrollment_id },
    });
  }
  if (completed) {
    await recordAudit({
      ...base,
      actionType: 'RECORDED_LECTURE_COMPLETED',
      newValues: { enrollmentId: row.enrollment_id },
    });
  }
}

function isRetryableTxError(err) {
  const code = String(err?.code || '');
  return code === 'P2034' || code === 'P2024';
}

async function applyHeartbeatTransaction({ progressId, next, segments, duplicate }) {
  const maxAttempts = 3;
  let lastErr;
  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      const transitions = { started: false, completed: false, row: null };
      let attendanceSideEffect = null;
      const result = await prisma.$transaction(async (tx) => {
        const current = await tx.training_recorded_lecture_progress.findUnique({
          where: { id: progressId },
          include: progressIncludeSegments,
        });
        if (!current) return null;
        if (duplicate) return mapProgressRow(current);
        transitions.started = !current.started_at && Boolean(next.started_at);
        transitions.row = current;
        await tx.training_recorded_lecture_watch_segments.deleteMany({
          where: { progress_id: progressId },
        });
        if (segments.length) {
          await tx.training_recorded_lecture_watch_segments.createMany({
            data: segments.map(([start, end]) => ({
              progress_id: progressId,
              start_second: start,
              end_second: end,
            })),
          });
        }
        const progressData = {
          video_duration_seconds: next.video_duration_seconds,
          unique_watched_seconds: next.unique_watched_seconds,
          total_playback_seconds: next.total_playback_seconds,
          last_position_seconds: next.last_position_seconds,
          progress_percentage: next.progress_percentage,
          started_at: next.started_at,
          last_watched_at: next.last_watched_at,
          completed_at: next.completed_at,
          heartbeat_cursors: next.heartbeat_cursors,
          updated_at: new Date(),
        };
        if (!current.completed_at && next.completed_at) {
          const claimed = await tx.training_recorded_lecture_progress.updateMany({
            where: { id: progressId, completed_at: null },
            data: progressData,
          });
          transitions.completed = claimed.count === 1;
          if (!transitions.completed) {
            await tx.training_recorded_lecture_progress.update({
              where: { id: progressId },
              data: {
                video_duration_seconds: next.video_duration_seconds,
                unique_watched_seconds: next.unique_watched_seconds,
                total_playback_seconds: next.total_playback_seconds,
                last_position_seconds: next.last_position_seconds,
                progress_percentage: next.progress_percentage,
                started_at: next.started_at,
                last_watched_at: next.last_watched_at,
                heartbeat_cursors: next.heartbeat_cursors,
                updated_at: new Date(),
              },
            });
          }
        } else {
          await tx.training_recorded_lecture_progress.update({
            where: { id: progressId },
            data: progressData,
          });
        }
        const updated = await tx.training_recorded_lecture_progress.findUnique({
          where: { id: progressId },
          include: progressIncludeSegments,
        });
        if (transitions.completed) {
          attendanceSideEffect = await upsertPresentInTx(tx, {
            lectureId: current.lecture_id,
            enrollmentId: current.enrollment_id,
            userId: current.user_id,
          });
          if (attendanceSideEffect) {
            attendanceSideEffect.userId = current.user_id;
            attendanceSideEffect.completedAt = next.completed_at;
            attendanceSideEffect.lectureId = current.lecture_id;
          }
        }
        return mapProgressRow(updated);
      });
      if (transitions.row && (transitions.started || transitions.completed)) {
        await recordWatchMilestones({
          row: transitions.row,
          started: transitions.started,
          completed: transitions.completed,
        });
      }
      if (attendanceSideEffect?.changed) {
        await finalizeAttendanceSideEffects(attendanceSideEffect);
      }
      return result;
    } catch (err) {
      lastErr = err;
      if (!isRetryableTxError(err) || attempt === maxAttempts) throw err;
      await new Promise((resolve) => setTimeout(resolve, 50 * attempt));
    }
  }
  throw lastErr;
}

module.exports = {
  mapProgressRow,
  findLecture,
  findEnrollmentForProgram,
  listProgressByEnrollmentAndLectureIds,
  ensureProgress,
  applyHeartbeatTransaction,
};
