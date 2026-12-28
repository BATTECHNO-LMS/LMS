'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { assertOrganizationAccess, isSystemWideAdmin } = require('../../utils/organizationScope');
const { recordAudit } = require('../../shared/services/audit.service');
const { getAuditActionMeta } = require('../../shared/audit/auditActions');
const { isTrainerOnly, assertTrainerProgramAccess } = require('./trainerGuards');
const { requireOrgWrite } = require('./trainingPrograms.guards');
const enrollmentService = require('./trainingPrograms.enrollment.service');

const ACTIVE_ENROLLMENT = ['INVITED', 'PENDING', 'APPROVED', 'NEEDS_UPDATE', 'ACTIVE', 'REQUIREMENTS_COMPLETED'];
const SEATED_ENROLLMENT = ['APPROVED', 'ACTIVE', 'REQUIREMENTS_COMPLETED', 'COMPLETED', 'NOT_COMPLETED'];

function isOrgAdmin(requester) {
  return isSystemWideAdmin(requester) || requester.roles?.includes('admin');
}

function requireCourseAdmin(requester) {
  requireOrgWrite(requester);
  if (isTrainerOnly(requester) || requester.roles?.includes('reviewer')) {
    throw new ApiError(403, 'هذا الإجراء متاح لمسؤول المؤسسة فقط.');
  }
  if (!isOrgAdmin(requester) && !requester.roles?.includes('instructor')) {
    throw new ApiError(403, 'Forbidden');
  }
}

const COURSE_STAFF_ROLES = ['admin', 'instructor', 'trainer', 'reviewer'];

async function loadProgram(requester, programId, permissionKey = null) {
  if (!isSystemWideAdmin(requester) && !COURSE_STAFF_ROLES.some((role) => requester.roles?.includes(role))) {
    throw new ApiError(403, 'Forbidden');
  }
  const program = await prisma.training_programs.findUnique({
    where: { id: programId },
    include: { organizations: { select: { id: true, name: true } } },
  });
  if (!program || program.type !== 'TRAINING_COURSE') {
    throw new ApiError(404, 'الدورة التدريبية غير موجودة');
  }
  assertOrganizationAccess(requester, program.organization_id);
  if (isTrainerOnly(requester)) {
    await assertTrainerProgramAccess(requester, programId, permissionKey);
  }
  return program;
}

async function loadCohort(requester, cohortId) {
  const cohort = await prisma.training_cohorts.findUnique({ where: { id: cohortId } });
  if (!cohort) throw new ApiError(404, 'الدفعة غير موجودة');
  assertOrganizationAccess(requester, cohort.organization_id);
  return cohort;
}

function mapCohort(row, extras = {}) {
  const enrolledCount = extras.enrolledCount ?? 0;
  const capacity = row.capacity == null ? null : Number(row.capacity);
  return {
    id: row.id,
    programId: row.program_id,
    organizationId: row.organization_id,
    name: row.name,
    code: row.code || null,
    status: row.status,
    capacity,
    enrolledCount,
    availableSeats: capacity == null ? null : Math.max(capacity - enrolledCount, 0),
    startDate: row.start_date,
    endDate: row.end_date,
    branchId: row.branch_id,
    deliveryMode: row.delivery_mode,
    instructorIds: extras.instructorIds || [],
    trainerNames: extras.trainerNames || [],
  };
}

async function countSeated(cohortId) {
  return prisma.training_enrollments.count({
    where: { cohort_id: cohortId, status: { in: SEATED_ENROLLMENT } },
  });
}

async function assertCapacityAvailable(cohort, additional = 1) {
  if (cohort.capacity == null) return;
  const seated = await countSeated(cohort.id);
  if (seated + additional > Number(cohort.capacity)) {
    throw new ApiError(409, 'لا توجد مقاعد متاحة في هذه الدفعة.', null, 'COHORT_CAPACITY_EXCEEDED');
  }
}

async function assertNoActiveProgramEnrollment(programId, userId, { exceptEnrollmentId } = {}) {
  const existing = await prisma.training_enrollments.findFirst({
    where: {
      user_id: userId,
      status: { in: ACTIVE_ENROLLMENT },
      training_cohorts: { program_id: programId },
      ...(exceptEnrollmentId ? { id: { not: exceptEnrollmentId } } : {}),
    },
    select: { id: true, cohort_id: true, status: true },
  });
  if (existing) {
    throw new ApiError(409, 'المتدرب مسجّل بالفعل في هذه الدورة.', null, 'DUPLICATE_PROGRAM_ENROLLMENT');
  }
}

async function getCourseOverview(requester, programId) {
  const program = await loadProgram(requester, programId, 'can_view_progress');
  const cohorts = await prisma.training_cohorts.findMany({
    where: { program_id: programId },
    select: { id: true, name: true, status: true },
  });
  const cohortIds = cohorts.map((c) => c.id);
  const [
    enrollments,
    trainers,
    sessions,
    attendance,
    tasks,
    submissions,
    assessments,
    attempts,
    progressRows,
  ] = await Promise.all([
    prisma.training_enrollments.findMany({
      where: { training_cohorts: { program_id: programId } },
      select: { id: true, status: true, user_id: true },
    }),
    prisma.training_trainer_assignments.count({
      where: { training_program_id: programId, is_active: true, revoked_at: null },
    }),
    cohortIds.length
      ? prisma.training_sessions.findMany({
          where: { cohort_id: { in: cohortIds } },
          select: { id: true, status: true, starts_at: true, title: true, hours: true, cohort_id: true },
          orderBy: { starts_at: 'asc' },
        })
      : Promise.resolve([]),
    cohortIds.length
      ? prisma.training_attendance_records.findMany({
          where: { training_sessions: { cohort_id: { in: cohortIds } } },
          select: { status: true, session_id: true },
        })
      : Promise.resolve([]),
    prisma.training_tasks.findMany({
      where: { program_id: programId },
      select: { id: true, is_required: true, published_at: true },
    }),
    prisma.training_task_submissions.findMany({
      where: { training_tasks: { program_id: programId } },
      select: { status: true, score: true, graded_at: true },
    }),
    prisma.training_assessments.findMany({
      where: { program_id: programId, kind: { in: ['PRE_TEST', 'POST_TEST'] } },
      select: { id: true, kind: true, is_published: true },
    }),
    prisma.training_assessment_attempts.findMany({
      where: { training_assessments: { program_id: programId } },
      select: { assessment_id: true, status: true, enrollment_id: true },
    }),
    prisma.training_progress.findMany({
      where: { training_enrollments: { training_cohorts: { program_id: programId } } },
      select: { hours_completed: true, attendance_pct: true, enrollment_id: true },
    }),
  ]);

  const enrolled = enrollments.filter((e) => !['WITHDRAWN', 'REJECTED'].includes(e.status));
  const active = enrollments.filter((e) => ['ACTIVE', 'APPROVED'].includes(e.status));
  const completed = enrollments.filter((e) => ['COMPLETED', 'REQUIREMENTS_COMPLETED'].includes(e.status));
  const scheduledSessions = sessions.filter((s) => ['SCHEDULED', 'LIVE', 'RESCHEDULED'].includes(s.status));
  const completedSessions = sessions.filter((s) => s.status === 'COMPLETED');
  const recordedAttendance = attendance.length;
  const presentLike = attendance.filter((a) => a.status === 'present' || a.status === 'late').length;
  const publishedTasks = tasks.filter((t) => t.published_at);
  const participants = enrollments.filter((e) => SEATED_ENROLLMENT.includes(e.status));
  const expectedSubmissions = publishedTasks.length * participants.length;
  const pendingCorrections = submissions.filter((s) => !s.graded_at && String(s.status || '').toUpperCase() !== 'GRADED').length;
  const pre = assessments.find((a) => a.kind === 'PRE_TEST');
  const post = assessments.find((a) => a.kind === 'POST_TEST');
  const completedAttempts = (assessmentId) =>
    new Set(
      attempts
        .filter((a) => a.assessment_id === assessmentId && ['SUBMITTED', 'GRADED'].includes(String(a.status || '').toUpperCase()))
        .map((a) => a.enrollment_id)
    ).size;
  const requirementRows = await prisma.training_requirements.findMany({ where: { program_id: programId } });
  const reqMap = Object.fromEntries(requirementRows.map((r) => [r.code, r]));
  const recognizedHours = progressRows.reduce((sum, row) => sum + Number(row.hours_completed || 0), 0);
  const upcoming = sessions
    .filter((s) => s.status !== 'CANCELLED' && new Date(s.starts_at) >= new Date())
    .slice(0, 5)
    .map((s) => ({ id: s.id, title: s.title, startsAt: s.starts_at, status: s.status, cohortId: s.cohort_id }));

  let eligibility = null;
  try {
    const completion = require('./trainingCompletion.service');
    const readiness = await completion.getProgramCompletionReadiness(requester, programId);
    eligibility = readiness.counts;
  } catch {
    eligibility = null;
  }

  const sessionsMissingAttendance = sessions.filter((session) => {
    if (session.status === 'CANCELLED') return false;
    if (!['COMPLETED', 'LIVE'].includes(session.status) && new Date(session.starts_at) > new Date()) return false;
    return !attendance.some((row) => row.session_id === session.id);
  }).length;

  return {
    programId,
    definitions: {
      enrolledTrainees: 'التسجيلات غير الملغاة وغير المرفوضة',
      activeTrainees: 'التسجيلات بحالة نشط أو موافق عليه',
      completedTrainees: 'التسجيلات بحالة مكتمل أو متطلبات مكتملة',
      attendanceRate: 'سجلات الحضور حاضر أو متأخر مقسومة على جميع سجلات الحضور المسجّلة',
      taskSubmissionRate: 'التسليمات المسجّلة مقسومة على عدد المهمات المنشورة × المتدربين المشاركين',
      recognizedHours: 'مجموع الساعات المعترف بها من سجلات التقدم المعتمدة',
    },
    metrics: {
      enrolledTrainees: enrolled.length,
      activeTrainees: active.length,
      completedTrainees: completed.length,
      trainers,
      cohorts: cohorts.length,
      scheduledSessions: scheduledSessions.length,
      completedSessions: completedSessions.length,
      plannedHours: program.required_hours == null ? null : Number(program.required_hours),
      recognizedHours,
      attendanceRate: recordedAttendance ? Math.round((presentLike / recordedAttendance) * 1000) / 10 : null,
      attendanceRecords: recordedAttendance,
      taskSubmissionRate: expectedSubmissions ? Math.round((submissions.length / expectedSubmissions) * 1000) / 10 : null,
      pendingCorrections,
      preParticipation: pre ? { completed: completedAttempts(pre.id), assigned: participants.length } : null,
      postParticipation: post ? { completed: completedAttempts(post.id), assigned: participants.length } : null,
      completionEligibility: eligibility,
    },
    upcomingSessions: upcoming,
    health: [
      trainers === 0
        ? { code: 'MISSING_TRAINER', count: 1, section: 'trainers', urgency: 'high', label: 'لا يوجد مدرب معيّن على الدورة' }
        : null,
      sessionsMissingAttendance
        ? {
            code: 'SESSIONS_WITHOUT_ATTENDANCE',
            count: sessionsMissingAttendance,
            section: 'attendance',
            urgency: 'medium',
            label: 'جلسات مكتملة أو جارية بلا سجلات حضور',
          }
        : null,
      pendingCorrections
        ? {
            code: 'PENDING_CORRECTIONS',
            count: pendingCorrections,
            section: 'tasks',
            urgency: 'medium',
            label: 'تسليمات بانتظار التصحيح',
          }
        : null,
      eligibility?.pending
        ? {
            code: 'PENDING_COMPLETION',
            count: eligibility.pending,
            section: 'finalization',
            urgency: 'low',
            label: 'متدربون لم يستوفوا متطلبات الإكمال بعد',
          }
        : null,
      !program.start_date || !program.end_date
        ? {
            code: 'INCOMPLETE_DATES',
            count: 1,
            section: 'settings',
            urgency: 'medium',
            label: 'تواريخ الدورة غير مكتملة',
          }
        : null,
      !program.delivery_mode
        ? {
            code: 'MISSING_DELIVERY_MODE',
            count: 1,
            section: 'settings',
            urgency: 'low',
            label: 'طريقة التدريب غير محددة',
          }
        : null,
    ].filter(Boolean),
    recentActivity: await loadRecentActivity(requester, programId),
    completionRequirements: {
      requiredHours: program.required_hours == null ? null : Number(program.required_hours),
      requiredAttendancePct: program.required_attendance_pct == null ? null : Number(program.required_attendance_pct),
      requiresPreTest: Boolean(reqMap.PRE_TEST?.is_required),
      requiresPostTest: Boolean(reqMap.POST_TEST?.is_required),
      requiresTasks: reqMap.TASKS ? Boolean(reqMap.TASKS.is_required) : true,
      requiresEvaluation: Boolean(reqMap.EVALUATION?.is_required),
    },
  };
}

async function loadRecentActivity(requester, programId) {
  if (isTrainerOnly(requester) || requester.roles?.includes('trainee') || requester.roles?.includes('student')) {
    return [];
  }
  try {
    const activity = await listCourseActivity(requester, programId, { page: 1, limit: 6 });
    return activity.items || [];
  } catch {
    return [];
  }
}

async function searchCourse(requester, programId, query = {}) {
  const program = await loadProgram(requester, programId);
  const q = String(query.q || '').trim();
  if (q.length < 2) return { query: q, groups: [] };
  const take = Math.min(Math.max(Number(query.limit) || 8, 1), 12);
  const like = { contains: q, mode: 'insensitive' };
  const cohorts = await prisma.training_cohorts.findMany({
    where: { program_id: programId },
    select: { id: true, name: true, code: true },
  });
  const cohortIds = cohorts.map((c) => c.id);
  const [enrollments, trainers, sessions, lectures, materials, tasks, assessments] = await Promise.all([
    prisma.training_enrollments.findMany({
      where: {
        cohort_id: { in: cohortIds.length ? cohortIds : ['00000000-0000-4000-8000-000000000000'] },
      },
      take: 200,
      include: { training_cohorts: { select: { name: true } } },
    }),
    prisma.training_trainer_assignments.findMany({
      where: { training_program_id: programId, is_active: true, revoked_at: null },
      take: 40,
    }),
    prisma.training_sessions.findMany({
      where: { cohort_id: { in: cohortIds.length ? cohortIds : ['00000000-0000-4000-8000-000000000000'] }, title: like },
      take,
      select: { id: true, title: true, starts_at: true, status: true },
    }),
    prisma.training_materials.findMany({
      where: { program_id: programId, title: like, material_type: 'RECORDED_LECTURE' },
      take,
      select: { id: true, title: true },
    }),
    prisma.training_materials.findMany({
      where: { program_id: programId, title: like, NOT: { material_type: 'RECORDED_LECTURE' } },
      take,
      select: { id: true, title: true, material_type: true },
    }),
    prisma.training_tasks.findMany({
      where: { program_id: programId, title: like },
      take,
      select: { id: true, title: true },
    }),
    prisma.training_assessments.findMany({
      where: { program_id: programId, title: like },
      take,
      select: { id: true, title: true, kind: true },
    }),
  ]);

  const traineeIds = [...new Set(enrollments.map((row) => row.user_id))];
  const matchedTrainees = traineeIds.length
    ? await prisma.users.findMany({
        where: { id: { in: traineeIds }, OR: [{ full_name: like }, { email: like }] },
        select: { id: true, full_name: true, email: true },
      })
    : [];
  const matchedTraineeMap = new Map(matchedTrainees.map((u) => [u.id, u]));
  const traineeHits = enrollments
    .filter((row) => matchedTraineeMap.has(row.user_id))
    .slice(0, take)
    .map((row) => ({
      id: row.id,
      title: matchedTraineeMap.get(row.user_id)?.full_name || matchedTraineeMap.get(row.user_id)?.email || 'متدرب',
      subtitle: row.training_cohorts?.name || null,
      section: 'trainees',
    }));

  const trainerIds = [...new Set(trainers.map((t) => t.trainer_user_id))];
  const trainerUsers = trainerIds.length
    ? await prisma.users.findMany({
        where: { id: { in: trainerIds }, OR: [{ full_name: like }, { email: like }] },
        select: { id: true, full_name: true, email: true },
        take,
      })
    : [];

  const groups = [
    {
      type: 'trainees',
      items: traineeHits,
    },
    {
      type: 'trainers',
      items: trainerUsers.map((row) => ({
        id: row.id,
        title: row.full_name || row.email,
        subtitle: row.email,
        section: 'trainers',
      })),
    },
    {
      type: 'cohorts',
      items: cohorts
        .filter((c) => `${c.name} ${c.code || ''}`.toLowerCase().includes(q.toLowerCase()))
        .slice(0, take)
        .map((c) => ({ id: c.id, title: c.name, subtitle: c.code, section: 'cohorts' })),
    },
    {
      type: 'sessions',
      items: sessions.map((s) => ({ id: s.id, title: s.title, subtitle: s.status, section: 'sessions' })),
    },
    {
      type: 'lectures',
      items: lectures.map((l) => ({ id: l.id, title: l.title, section: 'lectures' })),
    },
    {
      type: 'materials',
      items: materials.map((m) => ({ id: m.id, title: m.title, subtitle: m.material_type, section: 'materials' })),
    },
    { type: 'tasks', items: tasks.map((t) => ({ id: t.id, title: t.title, section: 'tasks' })) },
    {
      type: 'assessments',
      items: assessments.map((a) => ({
        id: a.id,
        title: a.title,
        subtitle: a.kind,
        section: a.kind === 'POST_TEST' ? 'posttest' : 'pretest',
      })),
    },
  ].filter((group) => group.items.length);

  return { programId: program.id, query: q, groups };
}

async function listCourseActivity(requester, programId, query = {}) {
  const program = await loadProgram(requester, programId);
  if (isTrainerOnly(requester) || requester.roles?.includes('trainee') || requester.roles?.includes('student')) {
    throw new ApiError(403, 'سجل النشاط الإداري متاح للمسؤولين فقط.');
  }
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 50);
  const [cohorts, sessions, enrollments, tasks, materials, assessments, assignments, attendance, submissions] = await Promise.all([
    prisma.training_cohorts.findMany({ where: { program_id: programId }, select: { id: true } }),
    prisma.training_sessions.findMany({
      where: { training_cohorts: { program_id: programId } },
      select: { id: true },
    }),
    prisma.training_enrollments.findMany({
      where: { training_cohorts: { program_id: programId } },
      select: { id: true },
    }),
    prisma.training_tasks.findMany({ where: { program_id: programId }, select: { id: true } }),
    prisma.training_materials.findMany({ where: { program_id: programId }, select: { id: true } }),
    prisma.training_assessments.findMany({ where: { program_id: programId }, select: { id: true } }),
    prisma.training_trainer_assignments.findMany({
      where: { training_program_id: programId },
      select: { id: true },
    }),
    prisma.training_attendance_records.findMany({
      where: { training_sessions: { training_cohorts: { program_id: programId } } },
      select: { id: true },
    }),
    prisma.training_task_submissions.findMany({
      where: { training_tasks: { program_id: programId } },
      select: { id: true },
    }),
  ]);
  const enrollmentIds = enrollments.map((r) => r.id);
  const related = await Promise.all([
    prisma.training_assessment_attempts.findMany({ where: { enrollment_id: { in: enrollmentIds } }, select: { id: true } }),
    prisma.training_certificates.findMany({ where: { enrollment_id: { in: enrollmentIds } }, select: { id: true } }),
    prisma.training_evaluation_assignments.findMany({ where: { program_id: programId }, select: { id: true } }),
    prisma.training_evaluation_responses.findMany({ where: { enrollment_id: { in: enrollmentIds } }, select: { id: true } }),
    prisma.training_individual_reports.findMany({ where: { program_id: programId }, select: { id: true } }),
    prisma.audit_logs.findMany({
      where: {
        organization_id: program.organization_id,
        entity_type: { in: ['training_material', 'training_recorded_lecture'] },
        new_values: { path: ['programId'], equals: programId },
      },
      select: { entity_id: true },
      distinct: ['entity_id'],
    }),
  ]);
  const entityIds = [
    programId,
    ...[cohorts, sessions, enrollments, tasks, materials, assessments, assignments, attendance, submissions, ...related.slice(0, 5)].flatMap(
      (rows) => rows.map((r) => r.id)
    ),
    ...related[5].map((r) => r.entity_id).filter(Boolean),
  ];
  const fromDate = query.from ? new Date(query.from) : null;
  const toDate = query.to ? new Date(/^\d{4}-\d{2}-\d{2}$/.test(query.to) ? `${query.to}T23:59:59.999Z` : query.to) : null;
  if ((fromDate && Number.isNaN(fromDate.getTime())) || (toDate && Number.isNaN(toDate.getTime()))) {
    throw new ApiError(400, 'نطاق التاريخ غير صالح.');
  }
  const where = {
    organization_id: program.organization_id,
    entity_id: query.entityId
      ? { in: entityIds.includes(String(query.entityId)) ? [String(query.entityId)] : [] }
      : { in: [...new Set(entityIds)] },
    ...(query.action ? { action_type: String(query.action) } : {}),
    ...(query.entityType ? { entity_type: String(query.entityType) } : {}),
    ...(query.actorId ? { user_id: String(query.actorId) } : {}),
    ...(fromDate || toDate
      ? {
          created_at: {
            ...(fromDate ? { gte: fromDate } : {}),
            ...(toDate ? { lte: toDate } : {}),
          },
        }
      : {}),
    ...(query.search
      ? {
          OR: [
            { action_type: { contains: String(query.search), mode: 'insensitive' } },
            { entity_type: { contains: String(query.search), mode: 'insensitive' } },
          ],
        }
      : {}),
  };
  const [total, rows] = await Promise.all([
    prisma.audit_logs.count({ where }),
    prisma.audit_logs.findMany({
      where,
      orderBy: { created_at: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  const actorIds = [...new Set(rows.flatMap((r) => [r.user_id, r.subject_user_id]).filter(Boolean))];
  const actors = actorIds.length
    ? await prisma.users.findMany({ where: { id: { in: actorIds } }, select: { id: true, full_name: true } })
    : [];
  const actorMap = new Map(actors.map((a) => [a.id, a.full_name]));
  return {
    page,
    limit,
    total,
    items: rows.map((row) => ({
      id: row.id,
      actionType: row.action_type,
      actionLabelAr: getAuditActionMeta(row.action_type)?.labelAr || null,
      actionLabelEn: getAuditActionMeta(row.action_type)?.labelEn || null,
      entityType: row.entity_type,
      entityId: row.entity_id,
      actorId: row.user_id,
      actorName: actorMap.get(row.user_id) || null,
      subjectName: row.subject_user_id ? actorMap.get(row.subject_user_id) || null : null,
      actorRole: row.actor_role,
      oldValues: row.old_values,
      newValues: row.new_values,
      createdAt: row.created_at,
    })),
  };
}

async function listProgramRoster(requester, programId, query = {}) {
  await loadProgram(requester, programId, 'can_view_trainees');
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 20, 1), 50);
  const where = {
    training_cohorts: { program_id: programId },
    ...(query.cohortId ? { cohort_id: String(query.cohortId) } : {}),
    ...(query.status ? { status: String(query.status) } : {}),
  };
  if (query.q) {
    const enrolledUsers = await prisma.training_enrollments.findMany({ where, select: { user_id: true } });
    const matched = await prisma.users.findMany({
      where: {
        id: { in: enrolledUsers.map((row) => row.user_id) },
        OR: [
          { full_name: { contains: String(query.q), mode: 'insensitive' } },
          { email: { contains: String(query.q), mode: 'insensitive' } },
        ],
      },
      select: { id: true },
    });
    where.user_id = { in: matched.length ? matched.map((u) => u.id) : ['00000000-0000-4000-8000-000000000000'] };
  }
  const [total, rows] = await Promise.all([
    prisma.training_enrollments.count({ where }),
    prisma.training_enrollments.findMany({
      where,
      include: {
        training_cohorts: { select: { id: true, name: true } },
        training_progress: true,
      },
      orderBy: { created_at: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
  ]);
  const userIds = [...new Set(rows.map((row) => row.user_id))];
  const users = userIds.length
    ? await prisma.users.findMany({
        where: { id: { in: userIds } },
        select: { id: true, full_name: true, email: true },
      })
    : [];
  const userMap = new Map(users.map((u) => [u.id, u]));
  return {
    page,
    limit,
    total,
    items: rows.map((row) => ({
      id: row.id,
      userId: row.user_id,
      fullName: userMap.get(row.user_id)?.full_name || null,
      email: userMap.get(row.user_id)?.email || null,
      cohortId: row.cohort_id,
      cohortName: row.training_cohorts?.name || null,
      status: row.status,
      enrolledAt: row.created_at,
      attendancePct: row.training_progress?.attendance_pct == null ? null : Number(row.training_progress.attendance_pct),
      hoursCompleted: row.training_progress?.hours_completed == null ? null : Number(row.training_progress.hours_completed),
      completionPct: row.training_progress?.completion_pct == null ? null : Number(row.training_progress.completion_pct),
      progressStatus: row.training_progress?.status || null,
    })),
  };
}

async function getTraineeProfile(requester, programId, enrollmentId) {
  await loadProgram(requester, programId, 'can_view_trainees');
  const enrollment = await prisma.training_enrollments.findUnique({
    where: { id: enrollmentId },
    include: {
      training_cohorts: true,
      training_progress: true,
    },
  });
  if (!enrollment || enrollment.training_cohorts.program_id !== programId) {
    throw new ApiError(404, 'تسجيل المتدرب غير موجود في هذه الدورة.');
  }
  const traineeUser = await prisma.users.findUnique({
    where: { id: enrollment.user_id },
    select: { id: true, full_name: true, email: true },
  });
  const [attendance, submissions, attempts, evaluation] = await Promise.all([
    prisma.training_attendance_records.findMany({
      where: { enrollment_id: enrollmentId },
      include: { training_sessions: { select: { id: true, title: true, starts_at: true } } },
      orderBy: { updated_at: 'desc' },
    }),
    prisma.training_task_submissions.findMany({
      where: { enrollment_id: enrollmentId },
      include: { training_tasks: { select: { id: true, title: true, is_required: true } } },
    }),
    prisma.training_assessment_attempts.findMany({
      where: { enrollment_id: enrollmentId },
      include: { training_assessments: { select: { id: true, title: true, kind: true } } },
    }),
    prisma.training_evaluation_assignments.findFirst({
      where: { enrollment_id: enrollmentId },
    }),
  ]);
  let eligibility = null;
  try {
    const completion = require('./trainingCompletion.service');
    const readiness = await completion.getProgramCompletionReadiness(requester, programId, {
      cohortId: enrollment.cohort_id,
    });
    eligibility = (readiness.trainees || []).find((t) => t.enrollmentId === enrollmentId) || null;
  } catch {
    eligibility = null;
  }
  return {
    enrollment: {
      id: enrollment.id,
      status: enrollment.status,
      statusReason: enrollment.status_reason,
      enrolledAt: enrollment.created_at,
      cohortId: enrollment.cohort_id,
      cohortName: enrollment.training_cohorts.name,
    },
    trainee: {
      userId: enrollment.user_id,
      fullName: traineeUser?.full_name || null,
      email: traineeUser?.email || null,
    },
    progress: enrollment.training_progress
      ? {
          completionPct: Number(enrollment.training_progress.completion_pct),
          hoursCompleted: Number(enrollment.training_progress.hours_completed),
          hoursRequired: enrollment.training_progress.hours_required == null ? null : Number(enrollment.training_progress.hours_required),
          attendancePct: enrollment.training_progress.attendance_pct == null ? null : Number(enrollment.training_progress.attendance_pct),
          status: enrollment.training_progress.status,
        }
      : null,
    attendance: attendance.map((row) => ({
      id: row.id,
      status: row.status,
      sessionId: row.session_id,
      sessionTitle: row.training_sessions?.title || null,
      startsAt: row.training_sessions?.starts_at || null,
      reason: row.reason,
    })),
    submissions: submissions.map((row) => ({
      id: row.id,
      taskId: row.task_id,
      title: row.training_tasks?.title || null,
      status: row.status,
      score: row.score == null ? null : Number(row.score),
      required: Boolean(row.training_tasks?.is_required),
    })),
    assessments: attempts.map((row) => ({
      id: row.id,
      kind: row.training_assessments?.kind || null,
      title: row.training_assessments?.title || null,
      status: row.status,
      score: row.score == null ? null : Number(row.score),
    })),
    evaluation: evaluation
      ? { id: evaluation.id, status: evaluation.status, submittedAt: evaluation.submitted_at || null }
      : null,
    eligibility,
  };
}

async function listManagedCohorts(requester, programId) {
  await loadProgram(requester, programId);
  const rows = await prisma.training_cohorts.findMany({
    where: { program_id: programId },
    include: {
      training_cohort_instructors: true,
      training_enrollments: { select: { status: true } },
      training_trainer_assignments: {
        where: { is_active: true, revoked_at: null },
        select: { trainer_user_id: true },
      },
    },
    orderBy: { created_at: 'desc' },
  });
  const trainerIds = [...new Set(rows.flatMap((r) => r.training_trainer_assignments.map((a) => a.trainer_user_id)))];
  const trainers = trainerIds.length
    ? await prisma.users.findMany({ where: { id: { in: trainerIds } }, select: { id: true, full_name: true } })
    : [];
  const trainerMap = new Map(trainers.map((t) => [t.id, t.full_name]));
  return rows.map((row) =>
    mapCohort(row, {
      enrolledCount: row.training_enrollments.filter((e) => SEATED_ENROLLMENT.includes(e.status)).length,
      instructorIds: row.training_cohort_instructors.map((i) => i.instructor_id),
      trainerNames: row.training_trainer_assignments.map((a) => trainerMap.get(a.trainer_user_id)).filter(Boolean),
    })
  );
}

async function updateCohort(requester, cohortId, body = {}) {
  requireCourseAdmin(requester);
  const cohort = await loadCohort(requester, cohortId);
  if (body.start_date && body.end_date && new Date(body.end_date) < new Date(body.start_date)) {
    throw new ApiError(400, 'تاريخ نهاية الدفعة لا يمكن أن يسبق تاريخ البداية.');
  }
  if (body.capacity != null) {
    const seated = await countSeated(cohortId);
    if (Number(body.capacity) < seated) {
      throw new ApiError(400, 'لا يمكن تخفيض السعة إلى أقل من عدد المتدربين المسجّلين.');
    }
  }
  const nextStatus = body.status || cohort.status;
  const row = await prisma.training_cohorts.update({
    where: { id: cohortId },
    data: {
      ...(body.name !== undefined ? { name: body.name } : {}),
      ...(body.capacity !== undefined ? { capacity: body.capacity } : {}),
      ...(body.start_date !== undefined ? { start_date: body.start_date ? new Date(body.start_date) : null } : {}),
      ...(body.end_date !== undefined ? { end_date: body.end_date ? new Date(body.end_date) : null } : {}),
      ...(body.branch_id !== undefined ? { branch_id: body.branch_id || null } : {}),
      ...(body.status !== undefined ? { status: body.status } : {}),
      updated_at: new Date(),
    },
  });
  const archived = nextStatus === 'ARCHIVED' && cohort.status !== 'ARCHIVED';
  const restored = cohort.status === 'ARCHIVED' && nextStatus !== 'ARCHIVED';
  await recordAudit({
    userId: requester.userId,
    organizationId: cohort.organization_id,
    actionType: archived ? 'TRAINING_COHORT_ARCHIVED' : restored ? 'TRAINING_COHORT_RESTORED' : 'TRAINING_COHORT_UPDATED',
    entityType: 'training_cohort',
    entityId: cohortId,
    oldValues: { name: cohort.name, status: cohort.status, capacity: cohort.capacity },
    newValues: {
      name: row.name,
      status: row.status,
      capacity: row.capacity,
      program_id: cohort.program_id,
      reason: body.reason || null,
    },
  });
  return mapCohort(row, { enrolledCount: await countSeated(cohortId) });
}

async function bulkEnroll(requester, cohortId, body = {}) {
  requireCourseAdmin(requester);
  const cohort = await loadCohort(requester, cohortId);
  const userIds = [...new Set((body.user_ids || []).map(String))];
  if (!userIds.length) throw new ApiError(400, 'اختر متدربًا واحدًا على الأقل.');
  if (userIds.length > 50) throw new ApiError(400, 'الحد الأقصى للتسجيل الجماعي هو 50 متدربًا في الطلب الواحد.');
  const results = [];
  for (const userId of userIds) {
    try {
      await assertNoActiveProgramEnrollment(cohort.program_id, userId);
      await assertCapacityAvailable(cohort, 1);
      const created = await enrollmentService.enrollUser(requester, cohortId, {
        user_id: userId,
        status: body.status || 'ACTIVE',
        status_reason: body.status_reason || null,
      });
      results.push({ userId, ok: true, enrollmentId: created.id, status: created.status });
    } catch (err) {
      results.push({
        userId,
        ok: false,
        message: err.message || 'تعذر التسجيل',
        code: err.code || null,
      });
    }
  }
  const createdCount = results.filter((r) => r.ok).length;
  await recordAudit({
    userId: requester.userId,
    organizationId: cohort.organization_id,
    actionType: 'COURSE_ENROLLMENTS_BULK_CREATED',
    entityType: 'training_cohort',
    entityId: cohortId,
    newValues: {
      program_id: cohort.program_id,
      requested: userIds.length,
      created: createdCount,
      failed: results.length - createdCount,
    },
  });
  return {
    requested: userIds.length,
    createdCount,
    failedCount: results.length - createdCount,
    results,
  };
}

async function transferEnrollment(requester, enrollmentId, body = {}) {
  requireCourseAdmin(requester);
  const reason = String(body.reason || '').trim();
  if (reason.length < 3) throw new ApiError(400, 'سبب النقل مطلوب.');
  const enrollment = await prisma.training_enrollments.findUnique({
    where: { id: enrollmentId },
    include: { training_cohorts: true },
  });
  if (!enrollment) throw new ApiError(404, 'التسجيل غير موجود');
  assertOrganizationAccess(requester, enrollment.organization_id);
  const target = await loadCohort(requester, body.target_cohort_id);
  if (target.program_id !== enrollment.training_cohorts.program_id) {
    throw new ApiError(400, 'لا يمكن نقل المتدرب إلى دفعة خارج هذه الدورة.');
  }
  if (target.id === enrollment.cohort_id) throw new ApiError(400, 'المتدرب موجود بالفعل في هذه الدفعة.');
  if (['ARCHIVED', 'CANCELLED', 'COMPLETED'].includes(target.status)) {
    throw new ApiError(400, 'لا يمكن النقل إلى دفعة مؤرشفة أو ملغاة أو مكتملة.');
  }
  const duplicate = await prisma.training_enrollments.findUnique({
    where: { cohort_id_user_id: { cohort_id: target.id, user_id: enrollment.user_id } },
  });
  if (duplicate) throw new ApiError(409, 'المتدرب مسجّل مسبقًا في الدفعة الهدف.');
  await assertCapacityAvailable(target, 1);
  const row = await prisma.training_enrollments.update({
    where: { id: enrollmentId },
    data: {
      cohort_id: target.id,
      status_reason: reason,
      updated_at: new Date(),
    },
  });
  await recordAudit({
    userId: requester.userId,
    subjectUserId: enrollment.user_id,
    organizationId: enrollment.organization_id,
    actionType: 'COURSE_ENROLLMENT_TRANSFERRED',
    entityType: 'training_enrollment',
    entityId: enrollmentId,
    oldValues: { cohort_id: enrollment.cohort_id, status: enrollment.status },
    newValues: { cohort_id: target.id, program_id: target.program_id, reason },
  });
  return { id: row.id, cohortId: row.cohort_id, status: row.status };
}

async function cancelEnrollment(requester, enrollmentId, body = {}) {
  requireCourseAdmin(requester);
  const reason = String(body.reason || '').trim();
  if (reason.length < 3) throw new ApiError(400, 'سبب إلغاء التسجيل مطلوب.');
  const enrollment = await prisma.training_enrollments.findUnique({
    where: { id: enrollmentId },
    include: { training_cohorts: true },
  });
  if (!enrollment) throw new ApiError(404, 'التسجيل غير موجود');
  assertOrganizationAccess(requester, enrollment.organization_id);
  if (['COMPLETED', 'REQUIREMENTS_COMPLETED'].includes(enrollment.status)) {
    throw new ApiError(400, 'لا يمكن إلغاء تسجيل مكتمل. استخدم مسار إعادة الفتح المعتمد إن لزم.');
  }
  const updated = await enrollmentService.enrollUser(requester, enrollment.cohort_id, {
    user_id: enrollment.user_id,
    status: 'WITHDRAWN',
    status_reason: reason,
  });
  return updated;
}

async function restoreEnrollment(requester, enrollmentId, body = {}) {
  requireCourseAdmin(requester);
  const reason = String(body.reason || '').trim();
  if (reason.length < 3) throw new ApiError(400, 'سبب استعادة التسجيل مطلوب.');
  const enrollment = await prisma.training_enrollments.findUnique({
    where: { id: enrollmentId },
    include: { training_cohorts: true },
  });
  if (!enrollment) throw new ApiError(404, 'التسجيل غير موجود');
  assertOrganizationAccess(requester, enrollment.organization_id);
  if (!['WITHDRAWN', 'REJECTED', 'PENDING', 'INVITED', 'NEEDS_UPDATE', 'APPROVED'].includes(enrollment.status)) {
    throw new ApiError(400, 'لا يمكن تفعيل هذا التسجيل في حالته الحالية.');
  }
  if (['ARCHIVED', 'CANCELLED', 'COMPLETED'].includes(enrollment.training_cohorts.status)) {
    throw new ApiError(400, 'لا يمكن تفعيل تسجيل في دفعة مؤرشفة أو ملغاة أو مكتملة.');
  }
  return enrollmentService.enrollUser(requester, enrollment.cohort_id, {
    user_id: enrollment.user_id,
    status: 'ACTIVE',
    status_reason: reason,
  });
}

async function listProgramSessions(requester, programId, query = {}) {
  await loadProgram(requester, programId, 'can_manage_sessions');
  const rows = await prisma.training_sessions.findMany({
    where: {
      training_cohorts: { program_id: programId },
      ...(query.cohortId ? { cohort_id: String(query.cohortId) } : {}),
      ...(query.status ? { status: String(query.status) } : {}),
    },
    include: {
      training_cohorts: { select: { id: true, name: true } },
      training_attendance_records: { select: { id: true, status: true } },
    },
    orderBy: { starts_at: 'asc' },
  });
  return rows.map((row) => ({
    id: row.id,
    title: row.title,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    hours: row.hours == null ? null : Number(row.hours),
    status: row.status,
    location: row.location,
    meetingUrl: row.meeting_url,
    instructorId: row.instructor_id,
    cohortId: row.cohort_id,
    cohortName: row.training_cohorts?.name || null,
    attendanceCount: row.training_attendance_records.length,
    presentCount: row.training_attendance_records.filter((a) => a.status === 'present' || a.status === 'late').length,
  }));
}

module.exports = {
  ACTIVE_ENROLLMENT,
  SEATED_ENROLLMENT,
  assertCapacityAvailable,
  assertNoActiveProgramEnrollment,
  getCourseOverview,
  searchCourse,
  listCourseActivity,
  listProgramRoster,
  getTraineeProfile,
  listManagedCohorts,
  updateCohort,
  bulkEnroll,
  transferEnrollment,
  cancelEnrollment,
  restoreEnrollment,
  listProgramSessions,
};
