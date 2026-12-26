'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { assertOrganizationAccess } = require('../../utils/organizationScope');
const { isTrainerOnly, assertTrainerProgramAccess } = require('./trainerGuards');
const { isSystemWideAdmin } = require('../../utils/universityScope');
const {
  mapStudentProgress,
  emptyStudentProgress,
  WATCH_STATUSES,
} = require('./trainingRecordedLectures.watch.service');
const { MSG, RECORDED_LECTURE_TYPE } = require('./trainingRecordedLectures.constants');

const SORT_ALLOWLIST = new Set([
  'progress_desc',
  'progress_asc',
  'name_asc',
  'name_desc',
  'completed_at_desc',
  'completed_at_asc',
  'last_activity_desc',
  'last_activity_asc',
]);
const FILTER_ALLOWLIST = new Set([
  'all',
  'completed',
  'in_progress',
  'not_started',
  'present',
  'not_present',
  'needs_sync',
]);
const PRESENT_LIKE = new Set(['present', 'late', 'excused']);

function isPresentLike(status) {
  return PRESENT_LIKE.has(String(status || '').toLowerCase());
}

function requireStaffRead(requester) {
  if (isSystemWideAdmin(requester)) return;
  if (
    requester.roles?.includes('admin') ||
    requester.roles?.includes('instructor') ||
    requester.roles?.includes('trainer') ||
    requester.roles?.includes('reviewer')
  ) {
    return;
  }
  throw new ApiError(403, MSG.forbidden, null, 'RECORDED_LECTURE_FORBIDDEN');
}

async function loadLectureOrThrow(lectureId) {
  const lecture = await prisma.training_materials.findUnique({ where: { id: lectureId } });
  if (!lecture || lecture.material_type !== RECORDED_LECTURE_TYPE) {
    throw new ApiError(404, MSG.notFound, null, 'RECORDED_LECTURE_NOT_FOUND');
  }
  return lecture;
}

async function listEligibleEnrollments(programId, { cohortId } = {}) {
  return prisma.training_enrollments.findMany({
    where: {
      training_cohorts: { program_id: programId },
      status: { in: ['ACTIVE', 'APPROVED', 'REQUIREMENTS_COMPLETED', 'COMPLETED'] },
      ...(cohortId ? { cohort_id: cohortId } : {}),
    },
    include: {
      training_cohorts: { select: { id: true, name: true, program_id: true } },
    },
  });
}

async function loadUserNames(userIds) {
  if (!userIds.length) return new Map();
  const users = await prisma.users.findMany({
    where: { id: { in: userIds } },
    select: { id: true, full_name: true, email: true },
  });
  return new Map(users.map((u) => [u.id, u]));
}

function matchesFilter(row, filter) {
  if (filter === 'completed') return row.watchStatus === WATCH_STATUSES.COMPLETED;
  if (filter === 'in_progress') return row.watchStatus === WATCH_STATUSES.IN_PROGRESS;
  if (filter === 'not_started') return row.watchStatus === WATCH_STATUSES.NOT_STARTED;
  if (filter === 'present') return isPresentLike(row.attendanceStatus);
  if (filter === 'not_present') return !isPresentLike(row.attendanceStatus);
  if (filter === 'needs_sync') return Boolean(row.needsSync);
  return true;
}

async function listLectureStudentProgress(requester, lectureId, query = {}) {
  requireStaffRead(requester);
  const lecture = await loadLectureOrThrow(lectureId);
  const program = await prisma.training_programs.findUnique({ where: { id: lecture.program_id } });
  if (!program) throw new ApiError(404, 'الدورة غير موجودة', null, 'TRAINING_PROGRAM_NOT_FOUND');
  assertOrganizationAccess(requester, program.organization_id);
  if (isTrainerOnly(requester)) {
    await assertTrainerProgramAccess(requester, program.id);
  }

  const page = Math.max(1, Number(query.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(query.page_size || query.pageSize) || 25));
  const search = String(query.search || '').trim().toLowerCase();
  const filter = FILTER_ALLOWLIST.has(String(query.filter || 'all')) ? String(query.filter || 'all') : 'all';
  const sort = SORT_ALLOWLIST.has(String(query.sort || 'progress_desc'))
    ? String(query.sort || 'progress_desc')
    : 'progress_desc';
  const cohortId = query.cohort_id || query.cohortId || null;

  const enrollments = await listEligibleEnrollments(program.id, { cohortId });
  const users = await loadUserNames(enrollments.map((e) => e.user_id));
  const progressRows = await prisma.training_recorded_lecture_progress.findMany({
    where: { lecture_id: lecture.id, enrollment_id: { in: enrollments.map((e) => e.id) } },
  });
  const progressByEnrollment = new Map(progressRows.map((row) => [row.enrollment_id, row]));
  let attendanceByEnrollment = new Map();
  if (lecture.session_id) {
    const attendance = await prisma.training_attendance_records.findMany({
      where: { session_id: lecture.session_id, enrollment_id: { in: enrollments.map((e) => e.id) } },
    });
    attendanceByEnrollment = new Map(attendance.map((row) => [row.enrollment_id, row]));
  }

  const allRows = enrollments.map((enrollment) => {
    const user = users.get(enrollment.user_id) || {};
    const progress = mapStudentProgress(progressByEnrollment.get(enrollment.id), {
      durationSeconds: lecture.duration_seconds,
    });
    const attendance = attendanceByEnrollment.get(enrollment.id);
    const attendanceStatus = attendance?.status ? String(attendance.status).toLowerCase() : null;
    const completionStatus = progress.watchStatus || WATCH_STATUSES.NOT_STARTED;
    const needsSync =
      Boolean(lecture.session_id) &&
      completionStatus === WATCH_STATUSES.COMPLETED &&
      !isPresentLike(attendanceStatus);
    const name = user.full_name || user.email || enrollment.user_id;
    return {
      applicationId: enrollment.id,
      enrollmentId: enrollment.id,
      studentId: enrollment.user_id,
      userId: enrollment.user_id,
      name,
      traineeName: name,
      studentNumber: null,
      email: user.email || null,
      cohortId: enrollment.cohort_id,
      cohortTitle: enrollment.training_cohorts?.name || null,
      enrollmentStatus: enrollment.status,
      watchStatus: completionStatus,
      completionStatus,
      uniqueWatchedSeconds: progress.uniqueWatchedSeconds,
      progressPercentage: progress.progressPercentage,
      progressPercent: Number(progress.progressPercentage) || 0,
      lastPositionSeconds: progress.lastPositionSeconds,
      startedAt: progress.startedAt,
      lastWatchedAt: progress.lastWatchedAt,
      lastProgressAt: progress.lastWatchedAt || null,
      completedAt: progress.completedAt,
      attendanceStatus,
      attendanceAvailable: Boolean(lecture.session_id),
      needsSync,
      sessionId: lecture.session_id,
    };
  });

  const started = allRows.filter((r) => r.watchStatus !== WATCH_STATUSES.NOT_STARTED).length;
  const completed = allRows.filter((r) => r.watchStatus === WATCH_STATUSES.COMPLETED).length;
  const inProgress = allRows.filter((r) => r.watchStatus === WATCH_STATUSES.IN_PROGRESS).length;
  const notStarted = allRows.filter((r) => r.watchStatus === WATCH_STATUSES.NOT_STARTED).length;
  const linkedSessionPresent = lecture.session_id
    ? allRows.filter((r) => isPresentLike(r.attendanceStatus)).length
    : null;
  const needsSyncCount = allRows.filter((r) => r.needsSync).length;
  const avg =
    allRows.length === 0
      ? 0
      : Math.round(
          (allRows.reduce((sum, row) => sum + (Number(row.progressPercent) || 0), 0) / allRows.length) * 10
        ) / 10;

  let rows = allRows;
  if (search) {
    rows = rows.filter(
      (row) =>
        String(row.traineeName || '').toLowerCase().includes(search) ||
        String(row.email || '').toLowerCase().includes(search)
    );
  }
  rows = rows.filter((row) => matchesFilter(row, filter));
  rows.sort((a, b) => {
    if (sort === 'progress_desc') return (b.progressPercent || 0) - (a.progressPercent || 0);
    if (sort === 'progress_asc') return (a.progressPercent || 0) - (b.progressPercent || 0);
    if (sort === 'name_desc') return String(b.traineeName).localeCompare(String(a.traineeName), 'ar');
    if (sort === 'completed_at_desc') return new Date(b.completedAt || 0) - new Date(a.completedAt || 0);
    if (sort === 'completed_at_asc') return new Date(a.completedAt || 0) - new Date(b.completedAt || 0);
    if (sort === 'last_activity_desc') return new Date(b.lastWatchedAt || 0) - new Date(a.lastWatchedAt || 0);
    if (sort === 'last_activity_asc') return new Date(a.lastWatchedAt || 0) - new Date(b.lastWatchedAt || 0);
    return String(a.traineeName).localeCompare(String(b.traineeName), 'ar');
  });

  const totalFiltered = rows.length;
  const totalPages = Math.max(1, Math.ceil(totalFiltered / pageSize) || 1);
  const safePage = Math.min(page, totalPages);
  const pageRows = rows.slice((safePage - 1) * pageSize, safePage * pageSize);

  let linkedSession = null;
  if (lecture.session_id) {
    const session = await prisma.training_sessions.findUnique({
      where: { id: lecture.session_id },
      select: { id: true, title: true, starts_at: true },
    });
    if (session) {
      linkedSession = {
        id: session.id,
        title: session.title,
        sessionDate: session.starts_at ? session.starts_at.toISOString().slice(0, 10) : null,
      };
    }
  }

  return {
    lecture: {
      id: lecture.id,
      title: lecture.title,
      durationSeconds: lecture.duration_seconds,
      sessionId: lecture.session_id,
      programId: lecture.program_id,
    },
    linkedSession,
    summary: {
      totalStudents: enrollments.length,
      completed,
      inProgress,
      notStarted,
      averageProgress: avg,
      linkedSessionPresent,
      needsSync: needsSyncCount,
    },
    kpis: {
      totalTrainees: enrollments.length,
      started,
      completed,
      incomplete: enrollments.length - completed,
      averageProgress: avg,
      zeroProgress: enrollments.length - started,
    },
    pagination: {
      page: safePage,
      pageSize,
      total: totalFiltered,
      totalPages,
    },
    page: safePage,
    pageSize,
    total: totalFiltered,
    students: pageRows,
  };
}

async function getProgramProgressSummary(requester, programId, query = {}) {
  requireStaffRead(requester);
  const program = await prisma.training_programs.findUnique({ where: { id: programId } });
  if (!program || program.type !== 'TRAINING_COURSE') {
    throw new ApiError(404, 'الدورة غير موجودة', null, 'TRAINING_PROGRAM_NOT_FOUND');
  }
  assertOrganizationAccess(requester, program.organization_id);
  if (isTrainerOnly(requester)) await assertTrainerProgramAccess(requester, program.id);

  const lectures = await prisma.training_materials.findMany({
    where: { program_id: programId, material_type: RECORDED_LECTURE_TYPE },
    select: { id: true, duration_seconds: true, is_published: true, lecture_status: true, session_id: true },
  });
  const enrollments = await listEligibleEnrollments(programId, {
    cohortId: query.cohort_id || query.cohortId || null,
  });
  const progress = lectures.length
    ? await prisma.training_recorded_lecture_progress.findMany({
        where: {
          lecture_id: { in: lectures.map((l) => l.id) },
          enrollment_id: { in: enrollments.map((e) => e.id) },
        },
      })
    : [];
  const published = lectures.filter((l) => l.is_published);
  const totalDuration = lectures.reduce((sum, l) => sum + (Number(l.duration_seconds) || 0), 0);
  const watchedDuration = progress.reduce((sum, row) => sum + (Number(row.unique_watched_seconds) || 0), 0);
  const startedUsers = new Set(progress.filter((p) => (p.unique_watched_seconds || 0) > 0).map((p) => p.enrollment_id));
  const completedPairs = progress.filter((p) => p.completed_at).length;
  return {
    lectureCount: lectures.length,
    publishedLectureCount: published.length,
    totalAvailableDurationSeconds: totalDuration,
    traineeCount: enrollments.length,
    traineesStarted: startedUsers.size,
    traineesWithZeroProgress: enrollments.length - startedUsers.size,
    completedLectureWatches: completedPairs,
    watchedDurationSeconds: watchedDuration,
    recognizedHoursNote:
      'ساعات التدريب المعتمدة تُحتسب من حضور الجلسات فقط. مدة الفيديو المستوردة لا تُضاف تلقائيًا.',
  };
}

async function getEnrollmentLectureSummary(enrollmentId, programId) {
  const lectures = await prisma.training_materials.findMany({
    where: {
      program_id: programId,
      material_type: RECORDED_LECTURE_TYPE,
      is_published: true,
      OR: [{ available_from: null }, { available_from: { lte: new Date() } }],
    },
    select: {
      id: true,
      title: true,
      duration_seconds: true,
      session_id: true,
      sort_order: true,
    },
    orderBy: [{ sort_order: 'asc' }, { created_at: 'asc' }],
  });
  const progressRows = lectures.length
    ? await prisma.training_recorded_lecture_progress.findMany({
        where: { enrollment_id: enrollmentId, lecture_id: { in: lectures.map((row) => row.id) } },
      })
    : [];
  const progressByLecture = new Map(progressRows.map((row) => [String(row.lecture_id), row]));
  const rows = lectures.map((lecture) => {
    const progress = mapStudentProgress(progressByLecture.get(String(lecture.id)), {
      durationSeconds: lecture.duration_seconds,
    });
    return {
      lectureId: lecture.id,
      title: lecture.title,
      durationSeconds: lecture.duration_seconds,
      sessionId: lecture.session_id,
      watchStatus: progress.watchStatus,
      uniqueWatchedSeconds: progress.uniqueWatchedSeconds,
      progressPercentage: progress.progressPercentage,
      completedAt: progress.completedAt,
    };
  });
  const availableDurationSeconds = lectures.reduce((sum, row) => sum + (Number(row.duration_seconds) || 0), 0);
  const watchedDurationSeconds = rows.reduce((sum, row) => sum + (Number(row.uniqueWatchedSeconds) || 0), 0);
  const completedCount = rows.filter((row) => row.watchStatus === WATCH_STATUSES.COMPLETED).length;
  return {
    lectureCount: lectures.length,
    completedCount,
    startedCount: rows.filter((row) => row.watchStatus !== WATCH_STATUSES.NOT_STARTED).length,
    availableDurationSeconds,
    watchedDurationSeconds,
    completionPct: lectures.length ? Math.round((completedCount / lectures.length) * 10000) / 100 : 0,
    recognizedHoursNote:
      'ساعات التدريب المعتمدة تُحتسب من حضور الجلسات فقط. مدة الفيديو المستوردة لا تُضاف تلقائيًا.',
    lectures: rows,
  };
}

module.exports = {
  listLectureStudentProgress,
  getProgramProgressSummary,
  getEnrollmentLectureSummary,
  emptyStudentProgress,
};
