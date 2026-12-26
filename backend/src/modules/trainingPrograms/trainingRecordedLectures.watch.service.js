'use strict';

const crypto = require('crypto');
const { ApiError } = require('../../utils/apiError');
const {
  MAX_SESSION_CURSORS,
  WATCH_STATUSES,
  PLAYER_STATES,
  WATCH_MSG,
  getCompletionThresholdPercent,
} = require('../fieldTraining/fieldTraining.recordedLectures.watch.constants');
const {
  toIntSecond,
  mergeIntervals,
  uniqueWatchedSeconds,
  computeProgressPercentage,
  reachedCompletion,
} = require('../fieldTraining/fieldTraining.recordedLectures.intervals');
const {
  mapStudentProgress,
  emptyStudentProgress,
  normalizePlayerState,
  validatePlaybackRange,
} = require('../fieldTraining/fieldTraining.recordedLectures.watch.service');
const { SEGMENT_GAP_TOLERANCE_SECONDS } = require('../fieldTraining/fieldTraining.recordedLectures.watch.constants');
const { MSG, RECORDED_LECTURE_TYPE, STATUSES, statusFromMaterial } = require('./trainingRecordedLectures.constants');
const watchRepoDefault = require('./trainingRecordedLectures.watch.repository');

const PLAYING_STATES = new Set([PLAYER_STATES.PLAYING]);
const UUID_RE =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function normalizeWatchSessionId(value) {
  const id = String(value || '').trim();
  if (!id) return crypto.randomUUID();
  if (!UUID_RE.test(id)) {
    throw new ApiError(400, WATCH_MSG.sessionRequired, null, 'RECORDED_LECTURE_WATCH_SESSION_INVALID');
  }
  return id;
}

function rememberCursor(cursors, sessionId, sequenceNumber) {
  const next = { ...(cursors && typeof cursors === 'object' ? cursors : {}) };
  next[sessionId] = sequenceNumber;
  const keys = Object.keys(next);
  if (keys.length > MAX_SESSION_CURSORS) {
    const extra = keys.slice(0, keys.length - MAX_SESSION_CURSORS);
    for (const key of extra) delete next[key];
  }
  return next;
}

function isDuplicateHeartbeat(cursors, sessionId, sequenceNumber) {
  const last = toIntSecond(cursors?.[sessionId]);
  if (last == null) return false;
  return sequenceNumber <= last;
}

function createWatchService(deps = {}) {
  const watchRepo = deps.watchRepo || watchRepoDefault;
  const nowFn = deps.now || (() => new Date());
  const thresholdFn = deps.getCompletionThresholdPercent || getCompletionThresholdPercent;

  async function requireWatchAccess(programId, lectureId, userId) {
    const lecture = await watchRepo.findLecture(lectureId);
    if (
      !lecture ||
      lecture.material_type !== RECORDED_LECTURE_TYPE ||
      String(lecture.program_id) !== String(programId)
    ) {
      throw new ApiError(404, MSG.notFound, null, 'RECORDED_LECTURE_NOT_FOUND');
    }
    const status = statusFromMaterial(lecture);
    if (status !== STATUSES.PUBLISHED || !lecture.is_published) {
      throw new ApiError(404, MSG.notFound, null, 'RECORDED_LECTURE_NOT_FOUND');
    }
    if (lecture.available_from && new Date(lecture.available_from) > new Date()) {
      throw new ApiError(403, 'المحاضرة غير متاحة بعد', null, 'LECTURE_NOT_AVAILABLE');
    }
    const enrollment = await watchRepo.findEnrollmentForProgram(programId, userId);
    if (!enrollment) {
      throw new ApiError(403, MSG.forbidden, null, 'RECORDED_LECTURE_FORBIDDEN');
    }
    return { lecture, enrollment };
  }

  function buildNextProgress(current, { range, playerState, durationSeconds, sessionId, sequenceNumber, countedPlayback }) {
    const now = nowFn();
    const threshold = thresholdFn();
    const existingSegments = (current.segments || []).map((seg) => [seg.start_second, seg.end_second]);
    const nextSegmentsInput =
      countedPlayback && range.toSecond > range.fromSecond
        ? [...existingSegments, [range.fromSecond, range.toSecond]]
        : existingSegments;
    const merged = mergeIntervals(nextSegmentsInput, { gapTolerance: SEGMENT_GAP_TOLERANCE_SECONDS });
    const unique = uniqueWatchedSeconds(merged, { gapTolerance: SEGMENT_GAP_TOLERANCE_SECONDS });
    const playbackDelta =
      countedPlayback && range.toSecond > range.fromSecond ? range.toSecond - range.fromSecond : 0;
    const startedAt = current.started_at || (playbackDelta > 0 ? now : null);
    const alreadyComplete = Boolean(current.completed_at);
    const completeNow = alreadyComplete || reachedCompletion(unique, durationSeconds, threshold);
    return {
      next: {
        video_duration_seconds: durationSeconds ?? current.video_duration_seconds ?? null,
        unique_watched_seconds: unique,
        total_playback_seconds: (toIntSecond(current.total_playback_seconds) || 0) + playbackDelta,
        last_position_seconds: range.currentTime,
        progress_percentage: computeProgressPercentage(unique, durationSeconds),
        started_at: startedAt,
        last_watched_at: now,
        completed_at: completeNow ? current.completed_at || now : null,
        heartbeat_cursors: rememberCursor(current.heartbeat_cursors, sessionId, sequenceNumber),
      },
      segments: merged,
      unique,
    };
  }

  async function startWatchSession(programId, lectureId, userId, body = {}) {
    const { lecture, enrollment } = await requireWatchAccess(programId, lectureId, userId);
    const progress = await watchRepo.ensureProgress({
      lectureId,
      enrollmentId: enrollment.id,
      userId,
      videoDurationSeconds: lecture.duration_seconds,
    });
    return {
      watchSessionId: normalizeWatchSessionId(body.watchSessionId || body.watch_session_id),
      lectureId: lecture.id,
      progress: mapStudentProgress(progress, {
        durationSeconds: lecture.duration_seconds,
        threshold: thresholdFn(),
      }),
    };
  }

  async function getProgress(programId, lectureId, userId) {
    const { lecture, enrollment } = await requireWatchAccess(programId, lectureId, userId);
    const rows = await watchRepo.listProgressByEnrollmentAndLectureIds(enrollment.id, [lectureId]);
    return {
      lectureId: lecture.id,
      progress: mapStudentProgress(rows[0], {
        durationSeconds: lecture.duration_seconds,
        threshold: thresholdFn(),
      }),
    };
  }

  async function processHeartbeat(programId, lectureId, userId, body = {}) {
    const { lecture, enrollment } = await requireWatchAccess(programId, lectureId, userId);
    const watchSessionId = normalizeWatchSessionId(body.watchSessionId || body.watch_session_id);
    const sequenceNumber = toIntSecond(body.sequenceNumber ?? body.sequence_number);
    if (sequenceNumber == null || sequenceNumber < 0) {
      throw new ApiError(400, WATCH_MSG.sequenceInvalid, null, 'RECORDED_LECTURE_SEQUENCE_INVALID');
    }
    const playerState = normalizePlayerState(body.playerState || body.player_state);
    const durationSeconds = lecture.duration_seconds;
    const range = validatePlaybackRange({
      fromSecond: body.fromSecond ?? body.from_second,
      toSecond: body.toSecond ?? body.to_second,
      currentTime: body.currentTime ?? body.current_time ?? body.toSecond ?? body.to_second,
      durationSeconds,
      playerState,
    });
    const current = await watchRepo.ensureProgress({
      lectureId,
      enrollmentId: enrollment.id,
      userId,
      videoDurationSeconds: durationSeconds,
    });
    const duplicate = isDuplicateHeartbeat(current.heartbeat_cursors, watchSessionId, sequenceNumber);
    const countedPlayback = !duplicate && PLAYING_STATES.has(playerState) && range.toSecond > range.fromSecond;
    const built = buildNextProgress(current, {
      range,
      playerState,
      durationSeconds,
      sessionId: watchSessionId,
      sequenceNumber,
      countedPlayback,
    });
    if (duplicate) {
      built.next = {
        ...built.next,
        unique_watched_seconds: current.unique_watched_seconds,
        total_playback_seconds: current.total_playback_seconds,
        last_position_seconds: current.last_position_seconds,
        progress_percentage:
          current.progress_percentage == null ? null : Number(current.progress_percentage),
        started_at: current.started_at,
        last_watched_at: current.last_watched_at,
        completed_at: current.completed_at,
        heartbeat_cursors: current.heartbeat_cursors,
        video_duration_seconds: current.video_duration_seconds,
      };
      built.segments = (current.segments || []).map((seg) => [seg.start_second, seg.end_second]);
    } else if (!countedPlayback) {
      built.next.last_position_seconds = range.currentTime;
      built.next.last_watched_at = nowFn();
      built.next.heartbeat_cursors = rememberCursor(current.heartbeat_cursors, watchSessionId, sequenceNumber);
      built.next.unique_watched_seconds = current.unique_watched_seconds;
      built.next.total_playback_seconds = current.total_playback_seconds;
      built.next.progress_percentage =
        current.progress_percentage == null
          ? computeProgressPercentage(current.unique_watched_seconds, durationSeconds)
          : Number(current.progress_percentage);
      built.next.started_at = current.started_at;
      built.next.completed_at = current.completed_at;
      built.next.video_duration_seconds = durationSeconds ?? current.video_duration_seconds;
      built.segments = (current.segments || []).map((seg) => [seg.start_second, seg.end_second]);
    }
    const saved = await watchRepo.applyHeartbeatTransaction({
      progressId: current.id,
      next: built.next,
      segments: built.segments,
      duplicate,
    });
    const mapped = mapStudentProgress(saved, { durationSeconds, threshold: thresholdFn() });
    return {
      duplicate,
      watchSessionId,
      sequenceNumber,
      progress: mapped,
      attendanceUpdated: Boolean(saved?.completed_at && lecture.session_id),
    };
  }

  async function processPlayerEvent(programId, lectureId, userId, body = {}) {
    const playerState = normalizePlayerState(body.playerState || body.player_state || body.event);
    const current = body.currentTime ?? body.current_time ?? body.toSecond ?? body.to_second ?? 0;
    return processHeartbeat(programId, lectureId, userId, {
      ...body,
      playerState,
      fromSecond: body.fromSecond ?? body.from_second ?? current,
      toSecond: body.toSecond ?? body.to_second ?? current,
      currentTime: current,
    });
  }

  async function progressByLectureIds(enrollmentId, lectureIds) {
    if (!enrollmentId || !lectureIds?.length) return new Map();
    const rows = await watchRepo.listProgressByEnrollmentAndLectureIds(enrollmentId, lectureIds);
    return new Map(rows.map((row) => [String(row.lecture_id), row]));
  }

  return {
    requireWatchAccess,
    startWatchSession,
    getProgress,
    processHeartbeat,
    processPlayerEvent,
    progressByLectureIds,
    mapStudentProgress,
    emptyStudentProgress,
  };
}

const watchService = createWatchService();

module.exports = {
  ...watchService,
  createWatchService,
  mapStudentProgress,
  emptyStudentProgress,
  WATCH_STATUSES,
};
