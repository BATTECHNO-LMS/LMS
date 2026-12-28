'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { recordAudit } = require('../../utils/auditRecorder');
const { denyAllWhere } = require('../../utils/universityScope');
const {
  isSystemWideAdmin,
  isFieldTrainingAdmin,
  isUniversityScopedFieldTrainingUser,
  isFieldTrainingReviewerOnly,
  manageOpportunityListWhere,
  assertManageOpportunityAccess,
  normalizeRoles,
} = require('./fieldTraining.access');
const assignment = require('./fieldTraining.taskAssignment.service');
const analyticsEngine = require('./fieldTraining.analytics.engine');
const warningEngine = require('./fieldTraining.warning.engine');
const { createNotificationForUser } = require('../../shared/services/notification.service');

const ACTIVE_WARNING_STATUSES = ['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS'];

function track(counter) {
  counter.count += 1;
}

function asDate(value) {
  return analyticsEngine.dateOnly(value);
}

function difficultyOf(task) {
  return task.library_snapshot_json?.difficulty || task.library_template?.difficulty || null;
}

async function loadRules() {
  const rows = await prisma.field_training_analytics_warning_rules.findMany();
  const rules = {};
  for (const row of rows) {
    rules[row.indicator_code] = { enabled: row.enabled, definition: row.definition, ...(row.threshold_json || {}) };
  }
  return rules;
}

async function loadNotificationRules() {
  return (
    (await prisma.field_training_analytics_notification_rules.findFirst({ orderBy: { updated_at: 'desc' } })) || {
      reminder_frequency_hours: 72,
      escalate_after_hours: 168,
      recipient_roles: ['instructor', 'admin'],
      enabled: true,
    }
  );
}

function universityOpportunityWhere(universityId) {
  return {
    OR: [
      { university_id: universityId },
      {
        field_training_opportunity_eligibility: {
          some: { is_active: true, university_id: universityId },
        },
      },
    ],
  };
}

function isUniversityStaff(user) {
  if (isSystemWideAdmin(user) || !user?.universityId) return false;
  const roles = normalizeRoles(user);
  if (roles.includes('instructor') && !isFieldTrainingAdmin(user)) return false;
  return isFieldTrainingAdmin(user) || isUniversityScopedFieldTrainingUser(user) || isFieldTrainingReviewerOnly(user);
}

function opportunityWhere(user, query) {
  let where;
  if (isSystemWideAdmin(user)) {
    where = {};
  } else if (
    isFieldTrainingAdmin(user) ||
    isUniversityScopedFieldTrainingUser(user) ||
    isFieldTrainingReviewerOnly(user)
  ) {
    where = user?.universityId ? universityOpportunityWhere(user.universityId) : denyAllWhere();
  } else {
    where = { ...manageOpportunityListWhere(user) };
  }
  const filters = {};
  if (query.opportunity_id || query.cohort_id) filters.id = query.opportunity_id || query.cohort_id;
  if (query.instructor_id) filters.assigned_instructor_id = query.instructor_id;
  if (query.university_id && isSystemWideAdmin(user)) filters.university_id = query.university_id;
  if (query.institution) filters.organization_name = { contains: String(query.institution), mode: 'insensitive' };
  return Object.keys(filters).length ? { AND: [where, filters] } : where;
}

async function buildDataset(user, query = {}) {
  const counter = { count: 0 };
  const started = Date.now();
  const asOfDate = asDate(query.as_of || new Date());
  const asOf = query.as_of ? new Date(query.as_of) : new Date();

  track(counter);
  const opportunities = await prisma.field_training_opportunities.findMany({
    where: opportunityWhere(user, query),
    select: {
      id: true,
      title: true,
      university_id: true,
      specialty_id: true,
      assigned_instructor_id: true,
      organization_name: true,
      start_date: true,
      end_date: true,
      training_started_at: true,
      requires_pre_assessment: true,
      requires_post_assessment: true,
    },
  });
  const opportunityIds = opportunities.map((row) => row.id);
  if (!opportunityIds.length) {
    return {
      instances: [],
      students: [],
      opportunities,
      milestoneDelays: 0,
      competencyGaps: 0,
      query_count: counter.count,
      duration_ms: Date.now() - started,
      asOf,
      asOfDate,
    };
  }

  track(counter);
  const applications = await prisma.field_training_applications.findMany({
    where: {
      opportunity_id: { in: opportunityIds },
      status: 'approved',
      ...(query.student_id ? { student_id: query.student_id } : {}),
    },
    select: {
      id: true,
      opportunity_id: true,
      student_id: true,
      training_started_at: true,
      pre_assessment_score: true,
      post_assessment_score: true,
    },
  });

  track(counter);
  const tasks = await prisma.field_training_tasks.findMany({
    where: {
      opportunity_id: { in: opportunityIds },
      is_published: true,
      ...(query.task_category ? { category: query.task_category } : {}),
      ...(query.assignment_type ? { task_type: query.assignment_type } : {}),
    },
    include: {
      field_training_task_specialization_rules: true,
      field_training_task_student_assignments: true,
      library_template: { select: { difficulty: true } },
    },
  });

  const studentIds = [...new Set(applications.map((row) => row.student_id))];
  track(counter);
  const mappingIndex = await assignment.loadMappingIndex();
  track(counter);
  let students = studentIds.length ? await assignment.loadStudentProfiles(studentIds) : [];
  if (query.specialization_id) {
    students = students.filter(
      (row) => row.specialty_id === query.specialization_id || row.university_specialty_id === query.specialization_id
    );
  }
  if (query.faculty) {
    track(counter);
    const facultyRows = await prisma.university_specialties.findMany({
      where: {
        OR: [
          { college_name_ar: { contains: String(query.faculty), mode: 'insensitive' } },
          { college_name_en: { contains: String(query.faculty), mode: 'insensitive' } },
        ],
      },
      select: { id: true },
    });
    const facultyIds = new Set(facultyRows.map((row) => row.id));
    students = students.filter((row) => facultyIds.has(row.university_specialty_id));
  }
  if (isUniversityStaff(user)) {
    students = students.filter((row) => String(row.primary_university_id) === String(user.universityId));
  }
  if (query.university_id) {
    students = students.filter((row) => String(row.primary_university_id) === String(query.university_id));
  }
  const allowedStudents = new Set(students.map((row) => row.id));
  const scopedApplications = applications.filter((row) => allowedStudents.has(row.student_id));
  const studentById = new Map(students.map((row) => [row.id, row]));

  const taskIds = tasks.map((row) => row.id);
  track(counter);
  const submissions = taskIds.length
    ? await prisma.field_training_task_submissions.findMany({
        where: { task_id: { in: taskIds }, student_id: { in: [...allowedStudents] }, is_draft: false },
        select: {
          id: true,
          task_id: true,
          application_id: true,
          student_id: true,
          review_status: true,
          manual_score: true,
          max_score: true,
          submitted_at: true,
          reviewed_at: true,
          is_draft: true,
        },
      })
    : [];
  const submissionIds = submissions.map((row) => row.id);
  track(counter);
  const attempts = submissionIds.length
    ? await prisma.field_training_submission_attempts.findMany({
        where: { submission_id: { in: submissionIds } },
        select: { submission_id: true, attempt_number: true },
      })
    : [];
  const attemptCount = new Map();
  for (const row of attempts) {
    attemptCount.set(row.submission_id, Math.max(attemptCount.get(row.submission_id) || 0, row.attempt_number));
  }
  const submissionByKey = new Map(submissions.map((row) => [`${row.student_id}:${row.task_id}`, row]));

  const instances = [];
  const opportunityById = new Map(opportunities.map((row) => [row.id, row]));
  const tasksByOpportunity = new Map();
  for (const task of tasks) {
    if (query.difficulty && String(difficultyOf(task) || '') !== String(query.difficulty)) continue;
    const list = tasksByOpportunity.get(task.opportunity_id) || [];
    list.push(task);
    tasksByOpportunity.set(task.opportunity_id, list);
  }

  for (const application of scopedApplications) {
    const student = studentById.get(application.student_id) || { id: application.student_id };
    for (const task of tasksByOpportunity.get(application.opportunity_id) || []) {
      const resolution = assignment.resolveForStudent(task, student, mappingIndex);
      if (!resolution.applies) continue;
      const requirement = resolution.requirement;
      if (requirement !== 'MANDATORY' && requirement !== 'OPTIONAL') continue;
      const submission = submissionByKey.get(`${application.student_id}:${task.id}`) || null;
      if (!analyticsEngine.matchesDateRange({ due_date: task.due_date, submission }, query.date_from, query.date_to)) {
        continue;
      }
      const classified = analyticsEngine.classifyInstance(
        {
          opportunity_id: application.opportunity_id,
          application_id: application.id,
          student_id: application.student_id,
          student_name: student.full_name || student.email || null,
          task_id: task.id,
          task_title: task.title,
          requirement,
          due_date: task.due_date,
          passing_threshold: task.passing_threshold,
          category: task.category,
          task_type: task.task_type,
          difficulty: difficultyOf(task),
          submission,
          attempt_count: submission ? attemptCount.get(submission.id) || 1 : 0,
          failed_attempt_count: submission && ['rejected', 'needs_revision'].includes(submission.review_status) ? attemptCount.get(submission.id) || 1 : 0,
        },
        asOfDate
      );
      if (query.status) {
        const status = String(query.status).toLowerCase();
        if (status === 'submitted' && !classified.submitted) continue;
        if (status === 'awaiting_grading' && !classified.awaiting_grading) continue;
        if (status === 'passed' && !classified.passed) continue;
        if (status === 'failed' && !classified.failed) continue;
        if (status === 'overdue' && !classified.overdue) continue;
      }
      instances.push(classified);
    }
  }

  track(counter);
  const paths = await prisma.field_training_learning_paths.findMany({
    where: { opportunity_id: { in: opportunityIds }, status: 'published' },
    include: { stages: true, stage_tasks: true },
  });
  track(counter);
  const rules = await loadRules();
  track(counter);
  const delayDays = Number(rules.DELAYED_MILESTONES?.days || 7);
  let milestoneDelays = 0;
  const milestonesByStudent = new Map();
  for (const application of scopedApplications) {
    const path = paths.find((row) => row.opportunity_id === application.opportunity_id);
    if (!path) continue;
    const studentInstances = instances.filter((row) => row.application_id === application.id);
    const milestones = [];
    for (const stage of path.stages.filter((row) => row.is_milestone)) {
      const stageTaskIds = path.stage_tasks.filter((row) => row.stage_id === stage.id).map((row) => row.task_id);
      const stageInstances = studentInstances.filter((row) => stageTaskIds.includes(row.task_id) && row.requirement === 'MANDATORY');
      const incomplete = stageInstances.filter((row) => !row.passed);
      const anchor = stage.release_at || opportunityById.get(application.opportunity_id)?.training_started_at || opportunityById.get(application.opportunity_id)?.start_date;
      const elapsed = anchor ? Math.floor((asOf.getTime() - new Date(anchor).getTime()) / 86400000) : 0;
      const delayed = incomplete.length > 0 && elapsed >= delayDays;
      if (delayed) milestoneDelays += 1;
      milestones.push({
        stage_id: stage.id,
        title: stage.title_en || stage.title_ar,
        delayed,
        incomplete_task_ids: incomplete.map((row) => row.task_id),
      });
    }
    milestonesByStudent.set(application.id, milestones);
  }

  track(counter);
  const snapshots = allowedStudents.size
    ? await prisma.field_training_competency_snapshots.findMany({
        where: {
          student_id: { in: [...allowedStudents] },
          is_current: true,
          evidence_scope: 'MANDATORY',
          level: { in: ['NOT_ASSESSED', 'DEVELOPING'] },
          OR: [{ opportunity_id: { in: opportunityIds } }, { opportunity_id: null }],
        },
        select: { id: true, student_id: true, skill_id: true, level: true },
      })
    : [];

  track(counter);
  const assessments = await prisma.field_training_assessments.findMany({
    where: { opportunity_id: { in: opportunityIds }, status: { in: ['published', 'closed'] } },
    select: { id: true, opportunity_id: true, type: true },
  });
  track(counter);
  const assessmentAttempts = assessments.length
    ? await prisma.field_training_assessment_attempts.findMany({
        where: { assessment_id: { in: assessments.map((row) => row.id) }, student_id: { in: [...allowedStudents] } },
        select: { assessment_id: true, student_id: true, submitted_at: true },
      })
    : [];

  return {
    instances,
    students: scopedApplications.map((application) => {
      const opportunity = opportunityById.get(application.opportunity_id);
      const studentInstances = instances.filter((row) => row.application_id === application.id);
      const lastSubmission = studentInstances
        .map((row) => row.submission?.submitted_at)
        .filter(Boolean)
        .sort()
        .pop();
      const missing = [];
      if (opportunity?.requires_pre_assessment) {
        const pre = assessments.find((row) => row.opportunity_id === application.opportunity_id && row.type === 'pre');
        const attempt = pre && assessmentAttempts.find((row) => row.assessment_id === pre.id && row.student_id === application.student_id && row.submitted_at);
        if (!attempt && application.pre_assessment_score == null) {
          missing.push({ type: 'pre', assessment_id: pre?.id || null, application_id: application.id });
        }
      }
      if (opportunity?.requires_post_assessment) {
        const post = assessments.find((row) => row.opportunity_id === application.opportunity_id && row.type === 'post');
        const attempt = post && assessmentAttempts.find((row) => row.assessment_id === post.id && row.student_id === application.student_id && row.submitted_at);
        if (!attempt && application.post_assessment_score == null) {
          missing.push({ type: 'post', assessment_id: post?.id || null, application_id: application.id });
        }
      }
      return {
        application_id: application.id,
        opportunity_id: application.opportunity_id,
        student_id: application.student_id,
        instances: studentInstances,
        last_activity_at: lastSubmission || application.training_started_at || opportunity?.training_started_at,
        training_started_at: application.training_started_at || opportunity?.training_started_at,
        end_date: opportunity?.end_date,
        milestones: milestonesByStudent.get(application.id) || [],
        missing_assessments: missing,
      };
    }),
    opportunities,
    milestoneDelays,
    competencyGaps: snapshots.length,
    query_count: counter.count,
    duration_ms: Date.now() - started,
    asOf,
    asOfDate,
    rules,
  };
}

async function getAnalytics(user, query = {}) {
  const dataset = await buildDataset(user, query);
  const metrics = analyticsEngine.aggregateMetrics(dataset.instances, {
    asOfDate: dataset.asOfDate,
    milestoneDelays: dataset.milestoneDelays,
    competencyGaps: dataset.competencyGaps,
  });
  const page = analyticsEngine.paginate(dataset.instances, query.page, query.page_size);
  return {
    metrics,
    instances: page,
    filters: query,
    meta: {
      query_count: dataset.query_count,
      duration_ms: dataset.duration_ms,
      generated_at: new Date().toISOString(),
      empty_scope: dataset.opportunities.length === 0,
    },
  };
}

async function evaluateWarnings(user, query = {}) {
  const dataset = await buildDataset(user, query);
  const applicationIds = dataset.students.map((row) => row.application_id);
  const existingRows = applicationIds.length
    ? await prisma.field_training_task_warnings.findMany({
        where: { application_id: { in: applicationIds }, status: { in: ACTIVE_WARNING_STATUSES } },
      })
    : [];
  const existingByKey = new Map(existingRows.map((row) => [`${row.application_id}:${row.indicator_code}`, row]));
  const created = [];
  for (const student of dataset.students) {
    const warnings = warningEngine.evaluateStudentWarnings(student, dataset.rules, dataset.asOf);
    for (const item of warnings) {
      const existing = existingByKey.get(`${student.application_id}:${item.indicator_code}`);
      if (existing) {
        const updated = await prisma.field_training_task_warnings.update({
          where: { id: existing.id },
          data: { trigger_json: item.trigger, title: item.title, severity: item.severity, updated_at: new Date() },
        });
        created.push(updated);
        continue;
      }
      const row = await prisma.field_training_task_warnings.create({
        data: {
          opportunity_id: student.opportunity_id,
          application_id: student.application_id,
          student_id: student.student_id,
          indicator_code: item.indicator_code,
          status: 'OPEN',
          severity: item.severity,
          title: item.title,
          trigger_json: item.trigger,
        },
      });
      await prisma.field_training_task_warning_events.create({
        data: { warning_id: row.id, action: 'OPENED', actor_user_id: user.userId, note: item.title },
      });
      created.push(row);
    }
  }
  return {
    warnings: created,
    meta: { query_count: dataset.query_count + 1, duration_ms: dataset.duration_ms },
  };
}

async function listWarnings(user, query = {}) {
  const where = {};
  if (query.opportunity_id || query.cohort_id) where.opportunity_id = query.opportunity_id || query.cohort_id;
  if (query.student_id) where.student_id = query.student_id;
  const warningStatus = String(query.status || '').toUpperCase();
  if (['OPEN', 'ACKNOWLEDGED', 'IN_PROGRESS', 'RESOLVED'].includes(warningStatus)) {
    where.status = warningStatus;
  }
  if (query.indicator_code) where.indicator_code = query.indicator_code;
  if (!isSystemWideAdmin(user)) {
    const opportunities = await prisma.field_training_opportunities.findMany({
      where: opportunityWhere(user, query),
      select: { id: true },
    });
    const scopedIds = opportunities.map((row) => row.id);
    if (where.opportunity_id && typeof where.opportunity_id === 'string') {
      where.opportunity_id = scopedIds.includes(where.opportunity_id) ? where.opportunity_id : { in: [] };
    } else {
      where.opportunity_id = { in: scopedIds };
    }
    if (isUniversityStaff(user)) {
      const applications = await prisma.field_training_applications.findMany({
        where: {
          opportunity_id: typeof where.opportunity_id === 'string' ? where.opportunity_id : { in: scopedIds },
          status: 'approved',
        },
        select: { student_id: true },
      });
      const profiles = await assignment.loadStudentProfiles(applications.map((row) => row.student_id));
      const allowed = profiles
        .filter((row) => String(row.primary_university_id) === String(user.universityId))
        .map((row) => row.id);
      where.student_id = query.student_id && allowed.includes(query.student_id) ? query.student_id : { in: allowed };
    }
  }
  const page = Math.max(1, Number(query.page) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(query.page_size) || 25));
  const [total, rows] = await Promise.all([
    prisma.field_training_task_warnings.count({ where }),
    prisma.field_training_task_warnings.findMany({
      where,
      orderBy: { created_at: 'desc' },
      skip: (page - 1) * pageSize,
      take: pageSize,
      include: { field_training_task_warning_events: { orderBy: { created_at: 'asc' } } },
    }),
  ]);
  return { page, page_size: pageSize, total, warnings: rows };
}

async function loadWarningForStaff(warningId, user) {
  const warning = await prisma.field_training_task_warnings.findUnique({
    where: { id: warningId },
    include: { field_training_task_warning_events: { orderBy: { created_at: 'asc' } } },
  });
  if (!warning) throw new ApiError(404, 'Warning not found');
  const opportunity = await prisma.field_training_opportunities.findUnique({ where: { id: warning.opportunity_id } });
  await assertManageOpportunityAccess(user, opportunity);
  return warning;
}

async function addEvent(warningId, action, user, note) {
  await prisma.field_training_task_warning_events.create({
    data: { warning_id: warningId, action, actor_user_id: user.userId, note: note || null },
  });
}

async function acknowledgeWarning(warningId, user, note) {
  const warning = await loadWarningForStaff(warningId, user);
  const updated = await prisma.field_training_task_warnings.update({
    where: { id: warning.id },
    data: { status: 'ACKNOWLEDGED', acknowledged_at: new Date(), acknowledged_by_id: user.userId, updated_at: new Date() },
  });
  await addEvent(warning.id, 'ACKNOWLEDGED', user, note);
  return { warning: updated };
}

async function addSupportNote(warningId, user, note) {
  const warning = await loadWarningForStaff(warningId, user);
  if (!String(note || '').trim()) throw new ApiError(400, 'Support note is required');
  await addEvent(warning.id, 'NOTE_ADDED', user, note);
  if (warning.status === 'OPEN') {
    await prisma.field_training_task_warnings.update({
      where: { id: warning.id },
      data: { status: 'IN_PROGRESS', updated_at: new Date() },
    });
  }
  return loadWarningForStaff(warningId, user);
}

async function assignFollowUp(warningId, user, body = {}) {
  const warning = await loadWarningForStaff(warningId, user);
  const updated = await prisma.field_training_task_warnings.update({
    where: { id: warning.id },
    data: {
      assigned_to_id: body.assigned_to_id || user.userId,
      status: 'IN_PROGRESS',
      updated_at: new Date(),
    },
  });
  await addEvent(warning.id, 'FOLLOW_UP_ASSIGNED', user, body.note || body.action || 'Follow-up assigned');
  return { warning: updated };
}

async function contactStudent(warningId, user, note) {
  const warning = await loadWarningForStaff(warningId, user);
  await createNotificationForUser({
    userId: warning.student_id,
    title: 'Training support follow-up',
    body: note || 'A staff member recorded a support follow-up for a training warning.',
    type: 'info',
    actionUrl: '/student/field-training',
  });
  await addEvent(warning.id, 'STUDENT_CONTACTED', user, note);
  return loadWarningForStaff(warningId, user);
}

async function resolveWarning(warningId, user, note) {
  const warning = await loadWarningForStaff(warningId, user);
  const updated = await prisma.field_training_task_warnings.update({
    where: { id: warning.id },
    data: { status: 'RESOLVED', resolved_at: new Date(), resolved_by_id: user.userId, updated_at: new Date() },
  });
  await addEvent(warning.id, 'RESOLVED', user, note);
  return { warning: updated };
}

async function reopenWarning(warningId, user, note) {
  const warning = await loadWarningForStaff(warningId, user);
  const updated = await prisma.field_training_task_warnings.update({
    where: { id: warning.id },
    data: { status: 'OPEN', resolved_at: null, resolved_by_id: null, updated_at: new Date() },
  });
  await addEvent(warning.id, 'REOPENED', user, note);
  return { warning: updated };
}

async function notifyWarnings(user, query = {}) {
  const rules = await loadNotificationRules();
  if (!rules.enabled) return { sent: 0, skipped: 0, sink: 'disabled' };
  const roles = Array.isArray(rules.recipient_roles) ? rules.recipient_roles : ['instructor', 'admin'];
  let sent = 0;
  let skipped = 0;
  const sink = [];
  const warnings = [];
  for (let page = 1; page <= 20; page += 1) {
    const listed = await listWarnings(user, { ...query, status: query.status || 'OPEN', page, page_size: 100 });
    warnings.push(...(listed.warnings || []));
    if ((listed.warnings || []).length < 100 || warnings.length >= listed.total) break;
  }
  for (const warning of warnings) {
    const opportunity = await prisma.field_training_opportunities.findUnique({
      where: { id: warning.opportunity_id },
      select: { assigned_instructor_id: true, created_by_id: true },
    });
    const recipients = new Set();
    if (roles.includes('instructor') && opportunity?.assigned_instructor_id) recipients.add(opportunity.assigned_instructor_id);
    if (roles.includes('admin') && opportunity?.created_by_id) recipients.add(opportunity.created_by_id);
    if (roles.includes('student')) recipients.add(warning.student_id);
    const ageHours = (Date.now() - new Date(warning.created_at).getTime()) / 36e5;
    const escalate = ageHours >= Number(rules.escalate_after_hours || 168);
    for (const recipient of recipients) {
      const windowKey = Math.floor(Date.now() / (Number(rules.reminder_frequency_hours || 72) * 36e5));
      const dedupeKey = `${warning.id}:${recipient}:${escalate ? 'escalate' : 'remind'}:${windowKey}`;
      const existing = await prisma.field_training_analytics_notification_log.findUnique({ where: { dedupe_key: dedupeKey } });
      if (existing) {
        skipped += 1;
        continue;
      }
      const payload = {
        userId: recipient,
        title: escalate ? 'Escalated training warning' : 'Training warning reminder',
        body: warning.title,
        type: 'warning',
        actionUrl: '/admin/field-training/task-analytics',
        dedupeWindowHours: Number(rules.reminder_frequency_hours || 72),
      };
      await createNotificationForUser(payload);
      await prisma.field_training_analytics_notification_log.create({
        data: {
          dedupe_key: dedupeKey,
          warning_id: warning.id,
          recipient_user_id: recipient,
          channel: process.env.EMAIL_PROVIDER === 'mock' || process.env.NODE_ENV === 'test' ? 'local_sink' : 'in_app',
          payload_json: payload,
        },
      });
      sink.push({ recipient, warning_id: warning.id, dedupe_key: dedupeKey });
      sent += 1;
    }
  }
  await recordAudit({
    userId: user.userId,
    actionType: 'FIELD_TRAINING_ANALYTICS_WARNINGS_NOTIFIED',
    entityType: 'field_training_task_warning',
    entityId: user.userId,
    newValues: { sent, skipped },
  });
  return { sent, skipped, sink, rules };
}

async function saveWarningRules(body, user) {
  if (!isSystemWideAdmin(user) && !isFieldTrainingAdmin(user)) {
    throw new ApiError(403, 'غير مصرح', null, 'FIELD_TRAINING_FORBIDDEN');
  }
  const code = String(body.indicator_code || '').toUpperCase();
  if (!warningEngine.DEFAULT_RULES[code]) throw new ApiError(400, 'Unknown warning indicator');
  const row = await prisma.field_training_analytics_warning_rules.upsert({
    where: { indicator_code: code },
    update: {
      enabled: body.enabled !== false,
      threshold_json: body.threshold_json || {},
      definition: body.definition || warningEngine.DEFAULT_RULES[code] && code,
      updated_at: new Date(),
    },
    create: {
      indicator_code: code,
      enabled: body.enabled !== false,
      threshold_json: body.threshold_json || {},
      definition: body.definition || code,
    },
  });
  return { rule: row };
}

async function saveNotificationRules(body, user) {
  if (!isSystemWideAdmin(user) && !isFieldTrainingAdmin(user)) {
    throw new ApiError(403, 'غير مصرح', null, 'FIELD_TRAINING_FORBIDDEN');
  }
  const current = await loadNotificationRules();
  const data = {
    reminder_frequency_hours: Math.max(1, Number(body.reminder_frequency_hours || current.reminder_frequency_hours || 72)),
    escalate_after_hours: Math.max(1, Number(body.escalate_after_hours || current.escalate_after_hours || 168)),
    recipient_roles: body.recipient_roles || current.recipient_roles || ['instructor', 'admin'],
    enabled: body.enabled !== false,
    updated_at: new Date(),
  };
  const row = current.id
    ? await prisma.field_training_analytics_notification_rules.update({ where: { id: current.id }, data })
    : await prisma.field_training_analytics_notification_rules.create({ data });
  return { rules: row };
}

module.exports = {
  getAnalytics,
  evaluateWarnings,
  listWarnings,
  acknowledgeWarning,
  addSupportNote,
  assignFollowUp,
  contactStudent,
  resolveWarning,
  reopenWarning,
  notifyWarnings,
  loadRules,
  saveWarningRules,
  loadNotificationRules,
  saveNotificationRules,
  buildDataset,
};
