const { prisma } = require('../../config/db');
const repo = require('./fieldTraining.repository');
const ftEligibility = require('./fieldTraining.eligibility');
const progressBuilder = require('./fieldTraining.progress');
const hoursMod = require('./fieldTraining.hours');
const taskProgress = require('./fieldTraining.taskProgress');
const metrics = require('./fieldTrainingReport.metrics');
const labels = require('./fieldTrainingReport.labels');
const dates = require('./fieldTrainingReport.dates');
const aggregations = require('./fieldTrainingReport.aggregations');
const standardizedPost = require('./fieldTraining.standardizedPostAssessment');
const taskSemantics = require('./fieldTraining.taskSemantics');

function parseDateFilter(filters = {}) {
  const where = {};
  if (filters.from) where.gte = new Date(filters.from);
  if (filters.to) {
    const end = new Date(filters.to);
    if (!Number.isNaN(end.getTime()) && String(filters.to).length <= 10) {
      end.setHours(23, 59, 59, 999);
    }
    where.lte = end;
  }
  return Object.keys(where).length ? where : null;
}

async function loadUniversity(universityId) {
  if (!universityId) return null;
  return prisma.universities.findFirst({
    where: { id: universityId, status: 'active' },
    select: {
      id: true,
      name: true,
      name_en: true,
      short_name: true,
      code: true,
      logo_url: true,
    },
  });
}

async function loadApplicationReportContext(applicationId) {
  const row = await prisma.field_training_applications.findUnique({
    where: { id: applicationId },
    include: {
      field_training_opportunities: {
        include: {
          universities: { select: { id: true, name: true } },
          specialties: {
            select: { id: true, name_ar: true, name_en: true, code: true, status: true },
          },
        },
      },
    },
  });
  if (!row) return null;
  const { field_training_opportunities: opp, ...app } = row;
  return { app, opp: opp || null };
}

async function loadUniversitySpecialties(universityId) {
  return prisma.university_specialties.findMany({
    where: { university_id: universityId, status: 'active' },
    select: { id: true, name_ar: true, name_en: true, code: true },
    orderBy: { name_ar: 'asc' },
  });
}

function extractEligibilityReasons(app) {
  const raw = app?.eligibility_reason;
  if (!raw) return [];
  if (Array.isArray(raw.reasons)) return raw.reasons.filter(Boolean);
  if (Array.isArray(raw)) return raw.filter(Boolean);
  return [];
}

async function loadReportDetailBatches(applicationIds, opportunityIds) {
  const emptyIds = applicationIds.length ? applicationIds : ['00000000-0000-0000-0000-000000000000'];
  const emptyOppIds = opportunityIds.length ? opportunityIds : ['00000000-0000-0000-0000-000000000000'];
  const [attendanceRows, sessions, tasks, submissions, attempts, letters] = await Promise.all([
    applicationIds.length
      ? prisma.field_training_attendance.findMany({
          where: { application_id: { in: emptyIds } },
          select: {
            id: true,
            application_id: true,
            session_id: true,
            status: true,
            method: true,
            note: true,
            recorded_at: true,
            field_training_sessions: {
              select: {
                id: true,
                title: true,
                session_date: true,
                start_time: true,
                end_time: true,
                opportunity_id: true,
                is_required: true,
              },
            },
          },
        })
      : Promise.resolve([]),
    opportunityIds.length
      ? prisma.field_training_sessions.findMany({
          where: { opportunity_id: { in: emptyOppIds } },
          select: {
            id: true,
            opportunity_id: true,
            title: true,
            session_date: true,
            start_time: true,
            end_time: true,
            is_required: true,
          },
        })
      : Promise.resolve([]),
    opportunityIds.length
      ? prisma.field_training_tasks.findMany({
          where: { opportunity_id: { in: emptyOppIds } },
          select: {
            id: true,
            opportunity_id: true,
            title: true,
            due_date: true,
            is_final_task: true,
          },
        })
      : Promise.resolve([]),
    applicationIds.length
      ? prisma.field_training_task_submissions.findMany({
          where: { application_id: { in: emptyIds } },
          select: {
            id: true,
            application_id: true,
            task_id: true,
            submitted_at: true,
            is_late: true,
            review_status: true,
            reviewed_at: true,
            manual_score: true,
            max_score: true,
            instructor_feedback: true,
          },
        })
      : Promise.resolve([]),
    applicationIds.length
      ? prisma.field_training_assessment_attempts.findMany({
          where: { application_id: { in: emptyIds } },
          select: {
            id: true,
            application_id: true,
            assessment_id: true,
            score: true,
            max_score: true,
            submitted_at: true,
            grading_details: true,
            field_training_assessments: { select: { id: true, type: true, title: true, passing_score: true } },
          },
        })
      : Promise.resolve([]),
    applicationIds.length
      ? prisma.field_training_completion_letters.findMany({
          where: { application_id: { in: emptyIds } },
          select: {
            id: true,
            application_id: true,
            letter_no: true,
            issued_at: true,
            status: true,
            verification_code: true,
          },
        })
      : Promise.resolve([]),
  ]);
  return { attendanceRows, sessions, tasks, submissions, attempts, letters };
}

function scheduledHoursForOpportunity(sessions) {
  let minutes = 0;
  let known = false;
  for (const session of sessions || []) {
    const dur = hoursMod.sessionDurationMinutes(session.start_time, session.end_time);
    if (dur != null) {
      minutes += dur;
      known = true;
    }
  }
  return known ? hoursMod.minutesToHours(minutes) : null;
}

function matchesExtraFilters(row, filters = {}) {
  if (filters.instructor_id && String(row.instructor_id || '') !== String(filters.instructor_id)) {
    return false;
  }
  if (filters.organization_name) {
    const q = String(filters.organization_name).trim().toLowerCase();
    if (!String(row.training_organization || '').toLowerCase().includes(q)) return false;
  }
  if (filters.certificate_status) {
    if (filters.certificate_status === 'issued' && row.completion_letter_status !== 'issued') return false;
    if (filters.certificate_status === 'not_issued' && row.completion_letter_status === 'issued') return false;
  }
  if (filters.completion_status) {
    const ts = row.training_status;
    if (filters.completion_status === 'completed' && ts !== 'completed') return false;
    if (filters.completion_status === 'in_progress' && !aggregations.IN_TRAINING_STATUSES.has(ts) && ts !== 'eligible_for_completion') {
      return false;
    }
    if (filters.completion_status === 'not_completed' && !['failed', 'expelled'].includes(ts)) return false;
  }
  if (filters.student_id && String(row.student_id) !== String(filters.student_id)) return false;
  return true;
}

async function studentIdsForUniversity(universityId) {
  const rows = await prisma.users.findMany({
    where: { primary_university_id: universityId },
    select: { id: true },
  });
  return rows.map((row) => row.id);
}

async function countEligibleOpportunities(universityId) {
  return prisma.field_training_opportunities.count({
    where: {
      status: { in: ['published', 'in_progress'] },
      field_training_opportunity_eligibility: {
        some: { university_id: universityId, is_active: true },
      },
    },
  });
}

function average(nums) {
  const values = nums.filter((n) => n != null && !Number.isNaN(Number(n)));
  if (!values.length) return null;
  return Math.round((values.reduce((sum, n) => sum + Number(n), 0) / values.length) * 100) / 100;
}

const IN_TRAINING_STATUSES = new Set([
  'in_training',
  'task_pending',
  'task_submitted',
  'post_assessment_pending',
  'ready_for_training',
  'pre_assessment_completed',
]);

function emptyUniversitySummary(eligibleOpportunities = 0) {
  return {
    eligible_opportunities: eligibleOpportunities,
    total_applicants: 0,
    pending_review: 0,
    accepted_students: 0,
    rejected_students: 0,
    expelled_students: 0,
    in_training_students: 0,
    completed_students: 0,
    eligible_students: 0,
    completion_letters_issued: 0,
    average_attendance: null,
    average_pre_assessment_score: null,
    average_post_assessment_score: null,
    tasks_submitted: 0,
    task_submission_rate: null,
  };
}

function summarizeApplications(apps, { eligibleOpportunities = 0, submissions = 0, expectedSubmissions = 0 } = {}) {
  const approved = apps.filter((app) => app.status === 'approved');
  return {
    eligible_opportunities: eligibleOpportunities,
    total_applicants: apps.length,
    pending_review: apps.filter((app) => app.status === 'pending').length,
    accepted_students: approved.length,
    rejected_students: apps.filter((app) => app.status === 'rejected').length,
    expelled_students: approved.filter((app) => app.training_status === 'expelled').length,
    in_training_students: approved.filter((app) => IN_TRAINING_STATUSES.has(app.training_status)).length,
    completed_students: approved.filter((app) => app.training_status === 'completed').length,
    eligible_students: approved.filter((app) => app.completion_eligibility_status === 'eligible').length,
    completion_letters_issued: approved.filter((app) => app.completion_letter_issued_at).length,
    average_attendance: average(approved.map((app) => app.attendance_percentage)),
    average_pre_assessment_score: average(approved.map((app) => app.pre_assessment_score)),
    average_post_assessment_score: average(approved.map((app) => app.post_assessment_score)),
    tasks_submitted: submissions,
    task_submission_rate:
      expectedSubmissions > 0
        ? Math.round((Math.min(submissions, expectedSubmissions) / expectedSubmissions) * 10000) / 100
        : null,
  };
}

async function buildUniversityDashboard(universityId, filters = {}) {
  const { buildApplicationWhere } = require('./fieldTrainingGlobalReport.repository');
  const appWhere = await buildApplicationWhere({ ...filters, university_id: universityId });
  const eligibleOpportunities = await countEligibleOpportunities(universityId);

  const apps = await prisma.field_training_applications.findMany({
    where: appWhere,
    select: {
      id: true,
      status: true,
      training_status: true,
      attendance_percentage: true,
      pre_assessment_score: true,
      post_assessment_score: true,
      final_task_status: true,
      completion_eligibility_status: true,
      completion_letter_issued_at: true,
      student_id: true,
      opportunity_id: true,
    },
  });

  if (!apps.length) {
    return {
      university_id: universityId,
      summary: emptyUniversitySummary(eligibleOpportunities),
      opportunities_count: eligibleOpportunities,
      applications_count: 0,
    };
  }

  const approvedApps = apps.filter((app) => app.status === 'approved');
  const createdAt = parseDateFilter(filters);
  const submissions = approvedApps.length
    ? await prisma.field_training_task_submissions.count({
        where: {
          application_id: { in: approvedApps.map((app) => app.id) },
          ...(createdAt ? { submitted_at: createdAt } : {}),
        },
      })
    : 0;
  const taskCounts = approvedApps.length
    ? await prisma.field_training_tasks.groupBy({
        by: ['opportunity_id'],
        where: { opportunity_id: { in: [...new Set(approvedApps.map((app) => app.opportunity_id))] } },
        _count: { _all: true },
      })
    : [];
  const tasksByOpportunity = new Map(taskCounts.map((row) => [row.opportunity_id, row._count._all]));
  const expectedSubmissions = approvedApps.reduce(
    (sum, app) => sum + (tasksByOpportunity.get(app.opportunity_id) || 0),
    0
  );

  const summary = summarizeApplications(apps, {
    eligibleOpportunities,
    submissions,
    expectedSubmissions,
  });

  return {
    university_id: universityId,
    summary,
    opportunities_count: summary.eligible_opportunities,
    applications_count: apps.length,
  };
}

async function buildUniversityReport(universityId, filters = {}) {
  const university = await loadUniversity(universityId);
  if (!university) return null;

  const dashboard = await buildUniversityDashboard(universityId, filters);
  const { buildApplicationWhere } = require('./fieldTrainingGlobalReport.repository');
  const appWhere = await buildApplicationWhere({ ...filters, university_id: universityId });

  const apps = await prisma.field_training_applications.findMany({
    where: appWhere,
    orderBy: { created_at: 'desc' },
  });

  const profiles = await repo.findStudentProfilesByIds([...new Set(apps.map((app) => app.student_id))]);
  const profileById = Object.fromEntries(profiles.map((profile) => [profile.id, profile]));
  const opportunityIds = [...new Set(apps.map((app) => app.opportunity_id))];
  const opportunities = opportunityIds.length
    ? await prisma.field_training_opportunities.findMany({
        where: { id: { in: opportunityIds } },
        include: {
          specialties: { select: { id: true, name_ar: true, name_en: true, code: true } },
        },
      })
    : [];
  const oppById = Object.fromEntries(opportunities.map((opp) => [opp.id, opp]));

  const instructorIds = [...new Set(opportunities.map((opp) => opp.assigned_instructor_id).filter(Boolean))];
  const instructors = instructorIds.length ? await repo.findUsersByIds(instructorIds) : [];
  const instructorById = Object.fromEntries(instructors.map((row) => [row.id, row]));

  const specialtyBreakdown = new Map();
  for (const app of apps) {
    const profile = profileById[app.student_id];
    const specialtyId = profile?.university_specialty?.id ?? profile?.university_specialty_id ?? 'unknown';
    if (!specialtyBreakdown.has(specialtyId)) {
      specialtyBreakdown.set(specialtyId, {
        university_specialty_id: specialtyId === 'unknown' ? null : specialtyId,
        university_specialty: profile?.university_specialty ?? null,
        applicants_count: 0,
        accepted_count: 0,
        attendance_values: [],
        post_assessment_values: [],
        completion_count: 0,
        task_completed_count: 0,
      });
    }
    const row = specialtyBreakdown.get(specialtyId);
    row.applicants_count += 1;
    if (app.status === 'approved') {
      row.accepted_count += 1;
      if (app.attendance_percentage != null) row.attendance_values.push(Number(app.attendance_percentage));
      if (app.post_assessment_score != null) row.post_assessment_values.push(Number(app.post_assessment_score));
      if (app.training_status === 'completed' || app.completion_letter_issued_at) row.completion_count += 1;
      if (app.final_task_status === 'approved' || app.final_task_status === 'submitted') row.task_completed_count += 1;
    }
  }

  const by_specialty = [...specialtyBreakdown.values()].map((row) => ({
    university_specialty_id: row.university_specialty_id,
    university_specialty: row.university_specialty,
    label: repo.formatSpecialtyLabel(row.university_specialty),
    applicants_count: row.applicants_count,
    accepted_count: row.accepted_count,
    attendance_average: average(row.attendance_values),
    post_assessment_average: average(row.post_assessment_values),
    task_completion_rate:
      row.accepted_count > 0
        ? Math.round((row.task_completed_count / row.accepted_count) * 10000) / 100
        : null,
    completion_count: row.completion_count,
  }));

  const hoursByApp = await hoursMod.calculateHoursProgressForApplications(
    apps.map((app) => ({ id: app.id, opportunity_id: app.opportunity_id })),
    new Map(
      opportunities.map((opp) => [opp.id, opp.required_training_hours != null ? Number(opp.required_training_hours) : null])
    )
  );
  const progressByApp = await taskProgress.calculateTaskProgressForApplications(
    apps.map((app) => ({
      id: app.id,
      opportunity_id: app.opportunity_id,
      student_id: app.student_id,
      status: app.status,
    })),
    { opportunitiesById: new Map(opportunities.map((opp) => [opp.id, opp])) }
  );

  const batches = await loadReportDetailBatches(
    apps.map((app) => app.id),
    opportunityIds
  );
    const sessionsByOpp = new Map();
  for (const session of batches.sessions) {
    if (!sessionsByOpp.has(session.opportunity_id)) sessionsByOpp.set(session.opportunity_id, []);
    sessionsByOpp.get(session.opportunity_id).push(session);
  }
  const submissionsByApp = new Map();
  for (const sub of batches.submissions) {
    if (!submissionsByApp.has(sub.application_id)) submissionsByApp.set(sub.application_id, []);
    submissionsByApp.get(sub.application_id).push(sub);
  }
  const postAttemptByApp = new Map();
  for (const attempt of batches.attempts || []) {
    if (attempt.field_training_assessments?.type !== 'post') continue;
    postAttemptByApp.set(attempt.application_id, attempt);
  }

  const officialMod = require('./fieldTraining.officialResult.service');
  const officialRows = await officialMod.resolveFieldTrainingApprovedResults(
    apps.map((app) => app.id),
    { applications: apps }
  );
  const officialByApp = new Map(
    officialRows.filter(Boolean).map((row) => [row.applicationId, row])
  );

  const students = apps.map((app) => {
    const profile = profileById[app.student_id];
    const opp = oppById[app.opportunity_id];
    const hours = hoursMod.overlayRecordedHoursProgress(
      app,
      opp,
      hoursByApp.get(app.id) ||
        hoursMod.buildHoursProgress({
          requiredHours: opp?.required_training_hours,
          completedMinutes: 0,
        })
    );
    const instructor = opp?.assigned_instructor_id ? instructorById[opp.assigned_instructor_id] : null;
    const appSubs = submissionsByApp.get(app.id) || [];
    const pendingGrading = appSubs.some((s) => ['pending', 'submitted', 'under_review'].includes(s.review_status));
    const progress = progressByApp.get(app.id) || taskProgress.deriveTaskProgress({
      applicationStatus: app.status,
      opportunityStatus: opp?.status,
      totalRequired: 0,
      submittedRequired: 0,
    });
    const taskTotal = progress.total_required ?? 0;
    const taskDone = progress.submitted_required ?? 0;
    const taskCompletion =
      progress.status === 'no_required_tasks' ? null : taskTotal > 0 ? metrics.rate(taskDone, taskTotal) : null;
    const scheduled = scheduledHoursForOpportunity(sessionsByOpp.get(app.opportunity_id) || []);
    const official = officialByApp.get(app.id);
    const eligibilityStatus = official?.eligibilityDb || app.completion_eligibility_status;
    const letterIssued =
      official?.eligibility === 'ELIGIBLE' && Boolean(app.completion_letter_issued_at);
    const eligibilityReasons = extractEligibilityReasons(app);
    const progressPct =
      hours.hours_completion_percentage != null
        ? hours.hours_completion_percentage
        : app.attendance_percentage != null
          ? Number(app.attendance_percentage)
          : taskCompletion;
    return {
      application_id: app.id,
      student_id: app.student_id,
      student_name: profile?.full_name ?? null,
      student_email: profile?.email ?? null,
      student_phone: profile?.phone ?? null,
      student_account_status: profile?.status ?? null,
      university_name: profile?.university?.name ?? university.name,
      university_specialty: profile?.university_specialty ?? null,
      university_specialty_id: profile?.university_specialty_id ?? null,
      university_specialty_label: repo.formatSpecialtyLabel(profile?.university_specialty),
      canonical_specialty: profile?.canonical_specialty ?? null,
      opportunity_id: app.opportunity_id,
      opportunity_title: opp?.title ?? null,
      training_track: repo.mapSpecialtySummary(opp?.specialties) ?? null,
      training_organization: opp?.organization_name ?? null,
      instructor_id: opp?.assigned_instructor_id ?? null,
      instructor_name: instructor?.full_name ?? null,
      start_date: opp?.start_date ?? null,
      end_date: opp?.end_date ?? null,
      application_status: app.status,
      application_status_label: labels.labelOf(labels.APPLICATION_STATUS_AR, app.status),
      training_status: app.training_status,
      training_status_label: labels.labelOf(labels.TRAINING_STATUS_AR, app.training_status),
      attendance_percentage: app.attendance_percentage != null ? Number(app.attendance_percentage) : null,
      attendance_threshold:
        opp?.minimum_attendance_percentage != null ? Number(opp.minimum_attendance_percentage) : null,
      required_training_hours: hours.required_training_hours,
      completed_training_hours: hours.completed_training_hours,
      remaining_training_hours: hours.remaining_training_hours,
      scheduled_training_hours: scheduled,
      hours_completion_percentage: hours.hours_completion_percentage,
      hours_completion_status: hours.hours_completion_status,
      hours_completion_status_label: hoursMod.hoursStatusLabelAr(hours.hours_completion_status),
      hours_progress_percentage: hours.hours_completion_percentage,
      pre_assessment_score: app.pre_assessment_score != null ? Number(app.pre_assessment_score) : null,
      post_assessment_score: app.post_assessment_score != null ? Number(app.post_assessment_score) : null,
      post_assessment_attempt_status: standardizedPost.resolveAttemptStatus(
        postAttemptByApp.get(app.id),
        app.post_assessment_score
      ).key,
      post_assessment_attempt_status_label: standardizedPost.resolveAttemptStatus(
        postAttemptByApp.get(app.id),
        app.post_assessment_score
      ).label_ar,
      task_completion: taskCompletion,
      task_progress: progress,
      pending_grading: pendingGrading,
      final_task_status: app.final_task_status,
      eligibility_status: eligibilityStatus,
      eligibility_status_label: labels.labelOf(labels.ELIGIBILITY_AR, eligibilityStatus),
      eligibility_reasons: eligibilityReasons,
      completion_letter_status: letterIssued ? 'issued' : 'not_issued',
      completion_letter_status_label: labels.labelOf(
        labels.CERTIFICATE_AR,
        letterIssued ? 'issued' : 'not_issued'
      ),
      official_final_score: official?.finalScore ?? null,
      official_attendance_points: official?.attendancePoints ?? null,
      official_post_points: official?.postPoints ?? null,
      official_task_points: official?.taskPoints ?? null,
      official_behavior_points: official?.behaviorPoints ?? null,
      submitted_task_count: official?.submittedTaskCount ?? progress.submitted_required ?? null,
      required_task_count: official?.requiredTaskCount ?? progress.total_required ?? null,
      submitted_at: app.created_at,
      progress_percentage: progressPct,
      risk_severity: pendingGrading || eligibilityReasons.length ? 'متابعة' : null,
    };
  }).filter((row) => {
    if (filters.eligibility_status && row.eligibility_status !== filters.eligibility_status) {
      return false;
    }
    if (filters.search) {
      const q = String(filters.search).trim().toLowerCase();
      if (!q) return true;
      const hay = [row.student_name, row.student_email, row.opportunity_title, row.university_specialty_label]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return matchesExtraFilters(row, filters);
  });

  const scopedApps = apps.filter((app) => students.some((row) => row.application_id === app.id));
  const analytics = aggregations.buildUniversityAnalytics({
    apps: scopedApps,
    students,
    opportunities,
    attendanceRows: batches.attendanceRows.filter((row) =>
      students.some((s) => s.application_id === row.application_id)
    ),
    sessions: batches.sessions,
    tasks: batches.tasks,
    submissions: batches.submissions.filter((row) =>
      students.some((s) => s.application_id === row.application_id)
    ),
    attempts: batches.attempts.filter((row) =>
      students.some((s) => s.application_id === row.application_id)
    ),
    letters: batches.letters.filter((row) =>
      students.some((s) => s.application_id === row.application_id)
    ),
    bySpecialty: by_specialty,
    eligibleOpportunities: dashboard.summary.eligible_opportunities,
  });

  const specialtiesCatalog = await loadUniversitySpecialties(universityId);

  return {
    report_title: 'التقرير الشامل للتدريب الميداني للجامعة',
    report_type: 'UNIVERSITY_FIELD_TRAINING_REPORT',
    university: {
      ...university,
      specialties: specialtiesCatalog,
      participating_students: students.length,
      instructors_count: instructorIds.length,
    },
    filters: {
      university_id: universityId,
      university_specialty_id: filters.university_specialty_id || null,
      opportunity_id: filters.opportunity_id || null,
      instructor_id: filters.instructor_id || null,
      organization_name: filters.organization_name || null,
      status: filters.status || null,
      training_status: filters.training_status || null,
      completion_status: filters.completion_status || null,
      certificate_status: filters.certificate_status || null,
      eligibility_status: filters.eligibility_status || null,
      search: filters.search || null,
      from: filters.from || null,
      to: filters.to || null,
    },
    summary: analytics.summary,
    by_specialty: analytics.by_specialty,
    students,
    funnel: analytics.funnel,
    opportunities: analytics.opportunities,
    organizations: analytics.organizations,
    attendance: analytics.attendance,
    hours: analytics.hours,
    tasks: analytics.tasks,
    assessments: analytics.assessments,
    progress: analytics.progress,
    completion: analytics.completion,
    certificates: analytics.certificates,
    instructors: analytics.instructors,
    risk: analytics.risk,
    recommendations: analytics.recommendations,
    data_quality_warnings: analytics.data_quality_warnings,
    charts: analytics.charts,
  };
}

function buildTimeline(app, opp, sessions, submissions, letter, attempts) {
  const events = [];
  if (app.created_at) events.push({ at: app.created_at, key: 'application_submitted', label_ar: 'تقديم الطلب' });
  if (app.reviewed_at) {
    events.push({
      at: app.reviewed_at,
      key: app.status === 'approved' ? 'application_approved' : 'application_rejected',
      label_ar: app.status === 'approved' ? 'قبول الطلب' : 'رفض الطلب',
    });
  }
  if (app.pre_assessment_score != null || attempts.pre) {
    events.push({
      at: attempts.pre?.submitted_at ?? app.updated_at,
      key: 'pre_assessment_completed',
      label_ar: 'إكمال التقييم القبلي',
    });
  }
  if (app.training_started_at || opp.training_started_at) {
    events.push({
      at: app.training_started_at ?? opp.training_started_at,
      key: 'training_started',
      label_ar: 'بدء التدريب',
    });
  }
  for (const session of sessions) {
    if (session.attendance?.recorded_at || session.attendance?.status) {
      events.push({
        at: session.attendance?.recorded_at ?? session.session_date,
        key: `session_${session.attendance?.status ?? 'recorded'}`,
        label_ar: `جلسة: ${session.title} (${labels.labelOf(
          labels.ATTENDANCE_STATUS_AR,
          session.attendance?.status,
          'غير محدد'
        )})`,
      });
    }
  }
  for (const submission of submissions) {
    if (submission.submitted_at) {
      events.push({
        at: submission.submitted_at,
        key: 'task_submitted',
        label_ar: `تسليم مهمة: ${submission.task_title ?? submission.task_id}`,
      });
    }
    if (submission.ai_response_inserted_text || submission.student_self_evaluation_input) {
      events.push({
        at: submission.submitted_at ?? submission.updated_at ?? app.updated_at,
        key: 'ai_self_evaluation',
        label_ar: `تقييم ذاتي بالذكاء الاصطناعي: ${submission.task_title ?? submission.task_id}`,
      });
    }
    if (submission.instructor_feedback || submission.reviewed_at) {
      events.push({
        at: submission.reviewed_at ?? submission.updated_at ?? submission.submitted_at,
        key: 'instructor_feedback',
        label_ar: `ملاحظات المدرب: ${submission.task_title ?? submission.task_id}`,
      });
    }
  }
  if (attempts.post?.submitted_at || app.post_assessment_score != null) {
    events.push({
      at: attempts.post?.submitted_at ?? app.updated_at,
      key: 'post_assessment_completed',
      label_ar: 'إكمال التقييم البعدي',
    });
  }
  if (app.completion_eligibility_status && app.completion_eligibility_status !== 'pending') {
    events.push({
      at: app.updated_at,
      key: 'eligibility_calculated',
      label_ar: `أهلية الإنهاء: ${app.completion_eligibility_status}`,
    });
  }
  if (letter?.issued_at || app.completion_letter_issued_at) {
    events.push({
      at: letter?.issued_at ?? app.completion_letter_issued_at,
      key: 'completion_letter_issued',
      label_ar: 'إصدار كتاب الإنهاء',
    });
  }
  if (app.expelled_at) {
    events.push({
      at: app.expelled_at,
      key: 'expelled',
      label_ar: 'استبعاد من التدريب',
    });
  }
  return events.sort((a, b) => new Date(a.at) - new Date(b.at));
}

async function buildStudentDetailedReport(applicationId, options = {}) {
  let app = options.app || null;
  let opp = options.opp || null;
  if (!app || !opp) {
    const ctx = await loadApplicationReportContext(applicationId);
    if (!ctx?.app || !ctx?.opp) return null;
    app = ctx.app;
    opp = ctx.opp;
  }

  const [
    profiles,
    sessionsRaw,
    tasks,
    submissionsRaw,
    letter,
    assessments,
    attempts,
    eligibility,
    instructorRows,
    universityFull,
  ] = await Promise.all([
    repo.findStudentProfilesByIds([app.student_id]),
    repo.findSessionsByOpportunity(app.opportunity_id, { applicationId: app.id }),
    repo.findTasksByOpportunity(app.opportunity_id, { applicationId: app.id }),
    prisma.field_training_task_submissions.findMany({
      where: { application_id: app.id },
      include: {
        field_training_tasks: {
          select: {
            id: true,
            title: true,
            due_date: true,
            is_final_task: true,
            requires_ai_self_evaluation: true,
            instruction_file_name: true,
            instruction_file_path: true,
          },
        },
      },
      orderBy: { submitted_at: 'asc' },
    }),
    repo.findCompletionLetterByApplication(applicationId),
    prisma.field_training_assessments.findMany({
      where: { opportunity_id: app.opportunity_id },
      select: { id: true, type: true, title: true, passing_score: true },
      orderBy: { type: 'asc' },
    }),
    prisma.field_training_assessment_attempts.findMany({
      where: { application_id: app.id },
      select: {
        score: true,
        max_score: true,
        level: true,
        submitted_at: true,
        grading_details: true,
        field_training_assessments: { select: { id: true, type: true, title: true, passing_score: true } },
      },
    }),
    ftEligibility.findActiveByOpportunityId(app.opportunity_id),
    opp.assigned_instructor_id
      ? repo.findUsersByIds([opp.assigned_instructor_id])
      : Promise.resolve([]),
    prisma.users
      .findUnique({
        where: { id: app.student_id },
        select: { primary_university_id: true },
      })
      .then((row) => loadUniversity(row?.primary_university_id)),
  ]);

  const profile = profiles[0] ?? null;
  const attemptByType = {
    pre: attempts.find((row) => row.field_training_assessments?.type === 'pre') ?? null,
    post: attempts.find((row) => row.field_training_assessments?.type === 'post') ?? null,
  };

  const sessions = sessionsRaw.map((session) => ({
    ...session,
    attendance: session.attendance ?? null,
  }));

  const attendanceCounts = sessions.reduce(
    (acc, session) => {
      const status = session.attendance?.status;
      if (status === 'present') acc.present += 1;
      else if (status === 'absent') acc.absent += 1;
      else if (status === 'late') acc.late += 1;
      else if (status === 'excused') acc.excused += 1;
      else if (status === 'unconfirmed') acc.unconfirmed += 1;
      return acc;
    },
    { present: 0, absent: 0, late: 0, excused: 0, unconfirmed: 0 }
  );

  const submissions = submissionsRaw.map((row) => ({
    ...repo.mapSubmissionRow(row, { exposeAiAudit: Boolean(options.exposeAiAudit) }),
    task_title: row.field_training_tasks?.title ?? null,
    due_date: row.field_training_tasks?.due_date ?? null,
    is_final_task: row.field_training_tasks?.is_final_task ?? false,
    requires_ai_self_evaluation: row.field_training_tasks?.requires_ai_self_evaluation ?? false,
    has_instruction_file: Boolean(row.field_training_tasks?.instruction_file_path),
    instruction_file_name: row.field_training_tasks?.instruction_file_name ?? null,
    solution_file_name: row.file_name ?? null,
    has_solution_file: Boolean(row.file_path),
  }));
  const assignment = require('./fieldTraining.taskAssignment.service');
  const personalizedTasks = await assignment.personalizeMappedTasksForStudent(app.student_id, tasks);
  const requiredTaskProgress = taskProgress.countProgressFromLoadedRows({
    application: { ...app, opportunity_status: opp.status },
    tasks: personalizedTasks,
    submissions,
  });

  const eligibilityMatch = eligibility.find(
    (row) =>
      row.university_id === profile?.primary_university_id &&
      row.university_specialty_id === profile?.university_specialty_id
  );

  const instructor = instructorRows[0]
    ? { id: instructorRows[0].id, full_name: instructorRows[0].full_name, email: instructorRows[0].email }
    : null;

  const hoursProgress = hoursMod.mergeStoredHoursIntoProgress(
    hoursMod.buildHoursProgress({
      requiredHours: opp.required_training_hours,
      completedMinutes: hoursMod.sumCompletedMinutesFromRecords(
        sessions
          .filter((session) => session.attendance)
          .map((session) => ({
            status: session.attendance.status,
            session_id: session.id,
            field_training_sessions: {
              id: session.id,
              start_time: session.start_time,
              end_time: session.end_time,
            },
          }))
      ),
    }),
    app.completed_training_hours
  );

  const progress = progressBuilder.buildParticipantProgress(app, opp, {
    sessionsCount: sessions.length,
    tasksCount: personalizedTasks.length,
    tasksSubmitted: submissions.filter((sub) =>
      personalizedTasks.some((task) => String(task.id) === String(sub.task_id))
    ).length,
    hoursProgress,
  });

  const attendancePct = app.attendance_percentage != null ? Number(app.attendance_percentage) : null;
  const minAttendance =
    opp.minimum_attendance_percentage != null ? Number(opp.minimum_attendance_percentage) : null;
  const attendanceState = metrics.requirementState({
    required: minAttendance != null,
    complete: attendancePct == null ? null : attendancePct >= minAttendance,
  });
  const hoursState = metrics.requirementState({
    required: opp.required_training_hours != null,
    complete:
      hoursProgress.hours_completion_status == null
        ? null
        : hoursProgress.hours_completion_status === hoursMod.HOURS_STATUS.COMPLETED,
  });
  const taskPending = submissions.some((s) =>
    ['pending', 'submitted', 'under_review', 'needs_revision'].includes(s.review_status)
  );
  const mandatoryTaskCount = Number(requiredTaskProgress.total_required) || 0;
  const tasksState = metrics.requirementState({
    required: true,
    complete: mandatoryTaskCount > 0 && requiredTaskProgress.status === 'completed',
    pending: taskPending || mandatoryTaskCount === 0,
  });
  const postScore = attemptByType.post?.score != null
    ? Number(attemptByType.post.score)
    : app.post_assessment_score != null
      ? Number(app.post_assessment_score)
      : null;
  const assessmentState = metrics.requirementState({
    required: Boolean(opp.requires_post_assessment),
    complete: postScore != null,
  });
  const preScore = attemptByType.pre?.score != null
    ? Number(attemptByType.pre.score)
    : app.pre_assessment_score != null
      ? Number(app.pre_assessment_score)
      : null;
  const learning = {
    pre_pct: preScore,
    post_pct: postScore,
    difference_pp: metrics.prePostDelta(preScore, postScore),
    relative_improvement: metrics.relativeImprovement(preScore, postScore),
    classification: metrics.classifyPrePost(preScore, postScore),
    observation: preScore != null && postScore != null ? 'الفرق الملحوظ بين نتائج القياس القبلي والبعدي' : null,
    caveat: 'لا يُفسَّر الفرق على أنه أثر سببي للتدريب.',
  };

  const officialMod = require('./fieldTraining.officialResult.service');
  const official = await officialMod.resolveFieldTrainingApprovedResult(applicationId, {
    application: app,
    opportunity: opp,
  });

  const letterIssued =
    Boolean(letter?.issued_at || app.completion_letter_issued_at) &&
    letter?.status === 'issued' &&
    officialMod.isOfficiallyEligible(official);
  const completed = app.training_status === 'completed';
  const certificateStatus = letterIssued
    ? 'issued'
    : official?.eligibility === 'NOT_ELIGIBLE' || app.completion_eligibility_status === 'ineligible'
      ? 'not_eligible'
      : 'not_issued';
  const scheduledHours = scheduledHoursForOpportunity(sessions);
  const remainingHours =
    hoursProgress.required_training_hours != null && hoursProgress.completed_training_hours != null
      ? Math.max(0, hoursProgress.required_training_hours - hoursProgress.completed_training_hours)
      : hoursProgress.remaining_training_hours;

  const requirements = [
    { key: 'attendance', label: 'متطلب الحضور', state: attendanceState, label_ar: metrics.requirementLabel(attendanceState) },
    { key: 'hours', label: 'متطلب الساعات التدريبية', state: hoursState, label_ar: metrics.requirementLabel(hoursState) },
    { key: 'tasks', label: 'المهام المطلوبة', state: tasksState, label_ar: metrics.requirementLabel(tasksState) },
    { key: 'assessments', label: 'الاختبارات المطلوبة', state: assessmentState, label_ar: metrics.requirementLabel(assessmentState) },
    (() => {
      const eligibilityState =
        official?.eligibility === 'ELIGIBLE'
          ? 'complete'
          : official?.eligibility === 'PENDING' || official?.eligibility === 'NEEDS_REVIEW'
            ? 'pending'
            : official?.eligibility === 'NOT_ELIGIBLE'
              ? 'incomplete'
              : app.completion_eligibility_status === 'eligible'
                ? 'complete'
                : app.completion_eligibility_status === 'pending' ||
                    app.completion_eligibility_status === 'needs_review'
                  ? 'pending'
                  : opp.requires_post_assessment || opp.requires_final_task
                    ? 'incomplete'
                    : 'not_required';
      return {
        key: 'eligibility',
        label: 'أهلية الإنهاء',
        state: eligibilityState,
        label_ar: metrics.requirementLabel(eligibilityState),
      };
    })(),
  ];

  const missingRequirements = requirements
    .filter((r) => r.state === 'incomplete' || r.state === 'pending')
    .map((r) => r.label);

  const recommendations = metrics.buildStudentRecommendations({
    completed,
    attendanceState,
    hoursState,
    tasksState,
    assessmentState,
    eligibilityStatus: official?.eligibilityDb || app.completion_eligibility_status,
  });

  const overallProgress =
    hoursProgress.hours_completion_percentage != null
      ? hoursProgress.hours_completion_percentage
      : attendancePct;

  return {
    report_title: 'التقرير الفردي للتدريب الميداني للطالب',
    report_type: 'STUDENT_FIELD_TRAINING_REPORT',
    student: {
      id: profile?.id ?? app.student_id,
      full_name: profile?.full_name ?? null,
      email: profile?.email ?? null,
      phone: profile?.phone ?? null,
      university: universityFull || profile?.university || null,
      university_specialty: profile?.university_specialty ?? null,
      university_specialty_label: repo.formatSpecialtyLabel(profile?.university_specialty),
      canonical_specialty: profile?.canonical_specialty ?? null,
      canonical_specialty_label: repo.formatSpecialtyLabel(profile?.canonical_specialty),
      account_status: profile?.status ?? null,
    },
    opportunity: {
      ...repo.mapOpportunityRow(opp),
      training_track: repo.mapSpecialtySummary(opp.specialties) ?? null,
      assigned_instructor: instructor,
      training_organization: opp.organization_name || null,
      eligibility_used: eligibilityMatch ?? null,
      eligibility_grouped: ftEligibility.groupEligibilityByUniversity(eligibility),
    },
    application: {
      ...repo.mapApplicationRow(app),
      task_progress: requiredTaskProgress,
    },
    training_hours: {
      ...hoursProgress,
      scheduled_training_hours: scheduledHours,
      remaining_training_hours: remainingHours,
      hours_requirement_percentage: hoursProgress.hours_completion_percentage,
    },
    executive_summary: {
      overall_progress: overallProgress,
      attendance_percentage: attendancePct,
      completed_hours: hoursProgress.completed_training_hours,
      required_hours: hoursProgress.required_training_hours,
      task_completion:
        requiredTaskProgress.status === 'no_required_tasks'
          ? null
          : requiredTaskProgress.total_required
            ? metrics.rate(requiredTaskProgress.submitted_required, requiredTaskProgress.total_required)
            : null,
      task_progress: requiredTaskProgress,
      tasks_required: requiredTaskProgress.status !== 'no_required_tasks',
      assessment_result: postScore,
      training_status: app.training_status,
      training_status_label: labels.labelOf(labels.TRAINING_STATUS_AR, app.training_status),
      certificate_status: certificateStatus,
      certificate_status_label: labels.labelOf(labels.CERTIFICATE_AR, certificateStatus),
    },
    pre_assessment: attemptByType.pre
      ? {
          name: attemptByType.pre.field_training_assessments?.title || 'الاختبار القبلي',
          type: 'pre',
          score: preScore,
          max_score: attemptByType.pre.max_score != null ? Number(attemptByType.pre.max_score) : null,
          percentage: preScore,
          level: attemptByType.pre.level ?? app.pre_assessment_level,
          submitted_at: attemptByType.pre.submitted_at,
          attempt_number: 1,
          answers: null,
          assessment: attemptByType.pre.field_training_assessments ?? null,
        }
      : {
          name: 'الاختبار القبلي',
          type: 'pre',
          score: preScore,
          max_score: null,
          percentage: preScore,
          level: app.pre_assessment_level,
          submitted_at: null,
          attempt_number: preScore != null ? 1 : null,
          answers: null,
          assessment: assessments.find((row) => row.type === 'pre') ?? null,
        },
    post_assessment: attemptByType.post
      ? {
          name: attemptByType.post.field_training_assessments?.title || 'الاختبار البعدي',
          type: 'post',
          score: postScore,
          max_score: attemptByType.post.max_score != null ? Number(attemptByType.post.max_score) : null,
          percentage: postScore,
          level: attemptByType.post.level,
          submitted_at: attemptByType.post.submitted_at,
          attempt_number: 1,
          passed:
            postScore != null && attemptByType.post.field_training_assessments?.passing_score != null
              ? postScore >= Number(attemptByType.post.field_training_assessments.passing_score)
              : null,
          answers: null,
          assessment: attemptByType.post.field_training_assessments ?? null,
          attempt_status: standardizedPost.resolveAttemptStatus(attemptByType.post, postScore).key,
          attempt_status_label: standardizedPost.resolveAttemptStatus(attemptByType.post, postScore)
            .label_ar,
        }
      : {
          name: 'الاختبار البعدي',
          type: 'post',
          score: postScore,
          max_score: null,
          percentage: postScore,
          level: null,
          submitted_at: null,
          attempt_number: postScore != null ? 1 : null,
          passed: null,
          answers: null,
          assessment: assessments.find((row) => row.type === 'post') ?? null,
          attempt_status: standardizedPost.resolveAttemptStatus(null, postScore).key,
          attempt_status_label: standardizedPost.resolveAttemptStatus(null, postScore).label_ar,
        },
    learning_improvement: learning,
    sessions: sessions.map((session) => ({
      ...session,
      attendance_status_label: labels.labelOf(labels.ATTENDANCE_STATUS_AR, session.attendance?.status),
      attendance_method_label: labels.labelOf(labels.ATTENDANCE_METHOD_AR, session.attendance?.method),
      duration_minutes: hoursMod.sessionDurationMinutes(session.start_time, session.end_time),
    })),
    attendance_summary: {
      total_sessions: sessions.length,
      required_attendance_percentage: minAttendance,
      ...attendanceCounts,
      attendance_percentage: attendancePct,
      attendance_eligibility:
        minAttendance == null || attendancePct == null ? null : attendancePct >= minAttendance,
    },
    tasks: personalizedTasks,
    submissions: submissions.map((sub) => ({
      ...sub,
      review_status_label: labels.labelOf(labels.TASK_REVIEW_AR, sub.review_status),
      submission_status_label: taskSemantics.SUBMISSION_LABEL_AR.submitted,
      evaluation_status_label: taskSemantics.resolveTaskPresentation({
        task: { id: sub.task_id, title: sub.task_title },
        submission: sub,
      }).evaluationLabelAr,
      required: Boolean(sub.is_final_task) || true,
    })),
    task_items: taskSemantics.presentOpportunityTasks(personalizedTasks, submissions),
    tasks_required: requiredTaskProgress.status !== 'no_required_tasks',
    completion_eligibility: {
      status: official?.eligibilityDb || app.completion_eligibility_status,
      status_label: labels.labelOf(labels.ELIGIBILITY_AR, official?.eligibilityDb || app.completion_eligibility_status),
      reason: app.eligibility_reason,
      missing_requirements: missingRequirements,
      attendance_rule: minAttendance == null || attendancePct == null ? null : attendancePct >= minAttendance,
      hours_rule:
        opp.required_training_hours != null
          ? hoursProgress.hours_completion_status === hoursMod.HOURS_STATUS.COMPLETED
          : null,
      task_rule: opp.requires_final_task ? app.final_task_status === 'approved' : null,
      post_assessment_rule:
        opp.requires_post_assessment
          ? postScore != null &&
            (opp.minimum_post_assessment_score == null ||
              postScore >= Number(opp.minimum_post_assessment_score))
          : null,
      official_result: officialMod.toOfficialSnapshot(official),
    },
    official_result: official,
    requirements,
    completion_decision: {
      final_status: app.training_status,
      final_status_label: labels.labelOf(labels.TRAINING_STATUS_AR, app.training_status),
      eligibility: official?.eligibilityDb || app.completion_eligibility_status,
      completion_date: completed ? app.updated_at : null,
      missing_requirements: missingRequirements,
    },
    completion_letter: letterIssued
      ? {
          issued: true,
          letter_no: letter.letter_no,
          issued_at: letter.issued_at,
          verification_code: letter.verification_code ?? null,
          has_pdf: Boolean(letter.pdf_url),
          status: letter.status,
          status_label: labels.labelOf(labels.CERTIFICATE_AR, 'issued'),
        }
      : {
          issued: false,
          status: certificateStatus,
          status_label: labels.labelOf(labels.CERTIFICATE_AR, certificateStatus),
        },
    recommendations,
    progress,
    timeline: buildTimeline(app, opp, sessions, submissions, letter, attemptByType),
  };
}

function summarizeOpportunityUniversityApps(apps) {
  const approved = apps.filter((app) => app.status === 'approved');
  return {
    applicants_count: apps.length,
    pending_count: apps.filter((app) => app.status === 'pending').length,
    accepted_count: approved.length,
    in_training_count: approved.filter((app) => IN_TRAINING_STATUSES.has(app.training_status)).length,
    completed_count: approved.filter((app) => app.training_status === 'completed').length,
    expelled_count: approved.filter((app) => app.training_status === 'expelled').length,
    average_attendance: average(approved.map((app) => app.attendance_percentage)),
  };
}

async function listUniversityEligibleOpportunities(universityId, filters = {}) {
  const opportunities = await prisma.field_training_opportunities.findMany({
    where: {
      ...(filters.opportunity_id ? { id: filters.opportunity_id } : {}),
      field_training_opportunity_eligibility: {
        some: {
          university_id: universityId,
          is_active: true,
          ...(filters.university_specialty_id
            ? { university_specialty_id: filters.university_specialty_id }
            : {}),
        },
      },
    },
    include: {
      specialties: { select: { id: true, name_ar: true, name_en: true, code: true } },
      field_training_opportunity_eligibility: {
        where: { university_id: universityId, is_active: true },
        include: {
          university_specialties: {
            select: { id: true, name_ar: true, name_en: true, code: true },
          },
        },
      },
    },
    orderBy: [{ start_date: 'desc' }, { created_at: 'desc' }],
  });

  if (!opportunities.length) return [];

  const studentIds = await studentIdsForUniversity(universityId);
  const opportunityIds = opportunities.map((opp) => opp.id);
  const apps = studentIds.length
    ? await prisma.field_training_applications.findMany({
        where: {
          opportunity_id: { in: opportunityIds },
          student_id: { in: studentIds },
          ...(Array.isArray(filters.application_ids) ? { id: { in: filters.application_ids } } : {}),
          ...(filters.status ? { status: filters.status } : {}),
          ...(filters.training_status ? { training_status: filters.training_status } : {}),
        },
        select: {
          id: true,
          opportunity_id: true,
          status: true,
          training_status: true,
          attendance_percentage: true,
        },
      })
    : [];

  const appsByOpp = new Map();
  for (const id of opportunityIds) appsByOpp.set(id, []);
  for (const app of apps) {
    const list = appsByOpp.get(app.opportunity_id);
    if (list) list.push(app);
  }

  const instructorIds = [
    ...new Set(opportunities.map((opp) => opp.assigned_instructor_id).filter(Boolean)),
  ];
  const instructors = instructorIds.length ? await repo.findUsersByIds(instructorIds) : [];
  const instructorById = Object.fromEntries(instructors.map((row) => [row.id, row]));

  return opportunities.map((opp) => {
    const stats = summarizeOpportunityUniversityApps(appsByOpp.get(opp.id) || []);
    const instructor = opp.assigned_instructor_id
      ? instructorById[opp.assigned_instructor_id] ?? null
      : null;
    return {
      id: opp.id,
      title: opp.title,
      status: opp.status,
      training_mode: opp.training_mode,
      location: opp.location,
      start_date: opp.start_date,
      end_date: opp.end_date,
      required_training_hours:
        opp.required_training_hours != null ? Number(opp.required_training_hours) : null,
      training_track: repo.mapSpecialtySummary(opp.specialties) ?? null,
      assigned_instructor: instructor
        ? { id: instructor.id, full_name: instructor.full_name, email: instructor.email }
        : null,
      eligible_specialties: (opp.field_training_opportunity_eligibility || []).map((row) => ({
        id: row.university_specialty_id,
        label: repo.formatSpecialtyLabel(row.university_specialties),
        university_specialty: row.university_specialties,
        seats_limit: row.seats_limit,
      })),
      ...stats,
    };
  });
}

async function getUniversityOpportunityDetail(universityId, opportunityId, scope = {}) {
  const opportunity = await prisma.field_training_opportunities.findFirst({
    where: {
      id: opportunityId,
      field_training_opportunity_eligibility: {
        some: { university_id: universityId, is_active: true },
      },
    },
    include: {
      specialties: { select: { id: true, name_ar: true, name_en: true, code: true } },
      field_training_opportunity_eligibility: {
        where: { university_id: universityId, is_active: true },
        include: {
          university_specialties: {
            select: { id: true, name_ar: true, name_en: true, code: true },
          },
        },
      },
    },
  });
  if (!opportunity) return null;

  const scopeFilters = Array.isArray(scope.application_ids) ? { application_ids: scope.application_ids } : {};
  const report = await buildUniversityReport(universityId, { opportunity_id: opportunityId, ...scopeFilters });
  const [listed] = await listUniversityEligibleOpportunities(universityId, {
    opportunity_id: opportunityId,
    ...scopeFilters,
  });

  return {
    university: report?.university ?? (await loadUniversity(universityId)),
    opportunity: listed ?? null,
    summary: report?.summary ?? emptyUniversitySummary(),
    students: report?.students ?? [],
  };
}

module.exports = {
  buildUniversityDashboard,
  buildUniversityReport,
  buildStudentDetailedReport,
  listUniversityEligibleOpportunities,
  getUniversityOpportunityDetail,
  loadUniversity,
  loadApplicationReportContext,
  matchesExtraFilters,
};
