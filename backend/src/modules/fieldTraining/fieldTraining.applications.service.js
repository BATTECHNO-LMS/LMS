const { ApiError } = require('../../utils/apiError');
const { recordAudit } = require('../../utils/auditRecorder');
const { resolveStudentFieldTrainingScope } = require('../../utils/studentScope');
const {
  NO_UNIVERSITY_MSG,
  NO_UNIVERSITY_SPECIALTY_MSG,
  NOT_ELIGIBLE_MSG,
  STUDENT_INACTIVE_MSG,
  requireStudentFieldTrainingScope,
  assertManageOpportunityAccess,
  assertApplicationStudentAccess,
  resolveApplicationStudentUniversityId,
  isAssignedInstructor,
  isFieldTrainingAdmin,
} = require('./fieldTraining.access');
const ftEligibility = require('./fieldTraining.eligibility');
const ftNotify = require('./fieldTraining.notifications');
const hoursMod = require('./fieldTraining.hours');
const taskProgress = require('./fieldTraining.taskProgress');
const supervisorScope = require('./fieldTraining.supervisorScope');
const repo = require('./fieldTraining.repository');
const workflow = require('./fieldTraining.workflow');
const { prisma } = require('../../config/db');
const { buildStudentWhere, rethrowFieldTrainingReadError } = require('./fieldTraining.service.shared');
function buildApplicationProgressSummary(app, hoursProgress = null) {
  const parts = [];
  if (app.training_status && app.training_status !== 'none') {
    parts.push(`training:${app.training_status}`);
  }
  if (app.pre_assessment_level) parts.push(`pre:${app.pre_assessment_level}`);
  if (app.attendance_percentage != null) parts.push(`attendance:${app.attendance_percentage}`);
  if (hoursProgress?.hours_completion_percentage != null) {
    parts.push(`hours:${hoursProgress.hours_completion_percentage}`);
  }
  if (app.post_assessment_score != null) parts.push(`post:${app.post_assessment_score}`);
  if (app.final_task_status && app.final_task_status !== 'not_required') {
    parts.push(`task:${app.final_task_status}`);
  }
  if (app.completion_eligibility_status) parts.push(`eligibility:${app.completion_eligibility_status}`);
  return {
    training_status: app.training_status ?? null,
    pre_assessment_level: app.pre_assessment_level ?? null,
    attendance_percentage:
      app.attendance_percentage != null ? Number(app.attendance_percentage) : null,
    post_assessment_score:
      app.post_assessment_score != null ? Number(app.post_assessment_score) : null,
    final_task_status: app.final_task_status ?? null,
    completion_eligibility_status: app.completion_eligibility_status ?? null,
    required_training_hours: hoursProgress?.required_training_hours ?? null,
    completed_training_hours: hoursProgress?.completed_training_hours ?? null,
    remaining_training_hours: hoursProgress?.remaining_training_hours ?? null,
    hours_completion_percentage: hoursProgress?.hours_completion_percentage ?? null,
    hours_completion_status: hoursProgress?.hours_completion_status ?? null,
    summary_key: parts.join('|') || null,
  };
}

function mapApplicationAdminRow(app, profile, opportunity, hoursProgress = null) {
  const universitySpecialty = profile?.university_specialty ?? null;
  const displaySpecialty = profile?.specialty ?? null;
  const hours =
    hoursProgress ||
    hoursMod.buildHoursProgress({
      requiredHours: opportunity?.required_training_hours,
      completedMinutes: 0,
    });
  return {
    ...repo.mapApplicationRow(app),
    opportunity_title: opportunity?.title ?? null,
    opportunity_training_track: repo.mapSpecialtySummary(opportunity?.specialties) ?? null,
    student_name: profile?.full_name ?? 'طالب غير معروف',
    student_email: profile?.email ?? null,
    student_university: profile?.university?.name ?? 'الجامعة غير محددة',
    student_primary_university_id: profile?.primary_university_id ?? null,
    student_university_specialty_id: profile?.university_specialty_id ?? universitySpecialty?.id ?? null,
    student_university_specialty: universitySpecialty,
    student_university_specialty_label: universitySpecialty
      ? repo.formatSpecialtyLabel(universitySpecialty)
      : null,
    student_canonical_specialty: profile?.canonical_specialty ?? null,
    student_canonical_specialty_label: profile?.canonical_specialty
      ? repo.formatSpecialtyLabel(profile.canonical_specialty)
      : null,
    student_specialty: displaySpecialty,
    student_specialty_label: repo.formatSpecialtyLabel(displaySpecialty),
    student_phone: profile?.phone ?? null,
    progress_summary: buildApplicationProgressSummary(app, hours),
    training_hours: hours,
  };
}

async function listOpportunityApplications(opportunityId, query = {}, user) {
  try {
    const opp = await repo.findById(opportunityId);
    if (!opp) throw new ApiError(404, 'Opportunity not found');
    await assertManageOpportunityAccess(user, opp);

    const studentUniversityId = resolveApplicationStudentUniversityId(user, query.university_id);
    const apps = await repo.findApplicationsByOpportunity(opportunityId, {
      status: query.status,
      training_status: query.training_status,
      university_id: query.university_id,
      university_specialty_id: query.university_specialty_id,
      studentUniversityId,
      academicSupervisorWhere: supervisorScope.applicationSupervisorWhere(user),
    });

    const profiles = await repo.findStudentProfilesByIds([...new Set(apps.map((a) => a.student_id))]);
    const byId = Object.fromEntries(profiles.map((profile) => [profile.id, profile]));

    const hoursByApp = await hoursMod.calculateHoursProgressForApplications(
      apps.map((app) => ({ id: app.id, opportunity_id: opportunityId })),
      new Map([[opportunityId, opp.required_training_hours ?? null]])
    );

    const progressByApp = await taskProgress.calculateTaskProgressForApplications(
      apps.map((app) => ({
        id: app.id,
        opportunity_id: opportunityId,
        student_id: app.student_id,
        status: app.status,
      })),
      { opportunitiesById: new Map([[opportunityId, opp]]) }
    );

    const standardizedPost = require('./fieldTraining.standardizedPostAssessment');
    const postAttemptByApp = await standardizedPost.loadPostAssessmentAttemptStatusByApplicationIds(
      apps.map((app) => app.id)
    );

    const assignments = await supervisorScope.loadAssignmentsByApplicationIds(apps.map((app) => app.id));
    let applications = apps.map((app) => {
      const postStatus =
        postAttemptByApp.get(app.id) ||
        standardizedPost.resolveAttemptStatus(null, app.post_assessment_score);
      return supervisorScope.attachAssignment(
        {
          ...mapApplicationAdminRow(app, byId[app.student_id], opp, hoursByApp.get(app.id)),
          task_progress: progressByApp.get(app.id) || null,
          post_assessment_attempt_status: postStatus.key,
          post_assessment_attempt_status_label: postStatus.label_ar,
        },
        assignments.get(app.id)
      );
    });

    if (query.specialty_id && opp.specialty_id !== query.specialty_id) {
      applications = [];
    } else if (query.search) {
      const q = String(query.search).trim().toLowerCase();
      if (q) {
        applications = applications.filter((app) =>
          [
            app.student_name,
            app.student_email,
            app.student_university,
            app.student_university_specialty_label,
            app.student_canonical_specialty_label,
            app.opportunity_title,
          ].some((field) => String(field ?? '').toLowerCase().includes(q))
        );
      }
    }

    return { applications };
  } catch (err) {
    rethrowFieldTrainingReadError(err);
  }
}

async function reviewApplication(applicationId, body, reviewerId, user) {
  const app = await repo.findApplicationById(applicationId);
  if (!app) throw new ApiError(404, 'Application not found');
  const opp = await repo.findById(app.opportunity_id);
  if (!opp) throw new ApiError(404, 'Opportunity not found');
  await assertManageOpportunityAccess(user, opp);
  await assertApplicationStudentAccess(user, app.student_id);

  if (isAssignedInstructor(user, opp) && !isFieldTrainingAdmin(user)) {
    throw new ApiError(
      403,
      'موافقة ورفض الطلبات من صلاحيات الإدارة فقط',
      null,
      'FIELD_TRAINING_INSTRUCTOR_CANNOT_REVIEW_APPLICATION'
    );
  }

  if (app.status !== 'pending') {
    throw new ApiError(400, 'Only pending applications can be reviewed');
  }

  const updated = await repo.updateApplication(applicationId, {
    status: body.status,
    admin_note: body.admin_note ?? null,
    reviewed_by_id: reviewerId,
    reviewed_at: new Date(),
    ...(body.status === 'approved'
      ? {
          ...workflow.resolveTrainingStatusOnApproval(opp),
          final_task_status: opp.requires_final_task ? 'pending' : 'not_required',
        }
      : { training_status: 'none' }),
  });

  const actionType =
    body.status === 'approved'
      ? 'FIELD_TRAINING_APPLICATION_APPROVED'
      : 'FIELD_TRAINING_APPLICATION_REJECTED';

  await recordAudit({
    userId: reviewerId,
    actionType,
    entityType: 'field_training_application',
    entityId: applicationId,
    newValues: { status: body.status },
  });

  if (body.status === 'approved') {
    await ftNotify.notifyStudentFieldTrainingApplicationApproved({
      studentId: app.student_id,
      opportunityId: opp.id,
      opportunityTitle: opp.title,
    });
  } else {
    await ftNotify.notifyStudentFieldTrainingApplicationRejected({
      studentId: app.student_id,
      opportunityId: opp.id,
      opportunityTitle: opp.title,
    });
  }

  return { application: repo.mapApplicationRow(updated) };
}

async function listStudentOpportunities(query, studentId) {
  const scope = await resolveStudentFieldTrainingScope({ userId: studentId });
  if (scope.accountStatus && scope.accountStatus !== 'active') {
    return {
      opportunities: [],
      message: STUDENT_INACTIVE_MSG,
      profile_incomplete: true,
      code: 'FIELD_TRAINING_STUDENT_INACTIVE',
    };
  }
  if (!scope.universityId) {
    return {
      opportunities: [],
      message: NO_UNIVERSITY_MSG,
      profile_incomplete: true,
      code: 'FIELD_TRAINING_STUDENT_UNIVERSITY_REQUIRED',
    };
  }
  if (!scope.universitySpecialtyId) {
    return {
      opportunities: [],
      message: NO_UNIVERSITY_SPECIALTY_MSG,
      profile_incomplete: true,
      code: 'FIELD_TRAINING_STUDENT_UNIVERSITY_SPECIALTY_REQUIRED',
    };
  }

  const [rows, studentProfiles] = await Promise.all([
    repo.findPublishedMany({
      where: buildStudentWhere(query, scope.universityId, scope.universitySpecialtyId),
    }),
    repo.findStudentProfilesByIds([studentId]),
  ]);
  const studentProfile = studentProfiles[0] || null;
  const matchingUniversity = studentProfile?.university
    ? { id: studentProfile.university.id, name: studentProfile.university.name }
    : null;
  const matchingSpecialty = studentProfile?.university_specialty ?? null;
  const matchingSpecialtyLabel = matchingSpecialty
    ? repo.formatSpecialtyLabel(matchingSpecialty)
    : null;

  const oppIds = rows.map((row) => row.id);
  const myApps = await repo.findApplicationsByOpportunityIdsForStudent(oppIds, studentId);
  const appByOpp = Object.fromEntries(myApps.map((app) => [app.opportunity_id, app]));
  const progressByApp = await taskProgress.calculateTaskProgressForApplications(
    myApps.map((app) => ({
      id: app.id,
      opportunity_id: app.opportunity_id,
      student_id: app.student_id,
      status: app.status,
    })),
    { opportunitiesById: new Map(rows.map((row) => [row.id, row])) }
  );
  const opportunities = rows.map((row) => {
    const app = appByOpp[row.id];
    return {
      ...repo.mapOpportunityRow(row, { compact: true }),
      my_application_status: app?.status ?? null,
      my_application_id: app?.id ?? null,
      my_training_status: app?.training_status ?? null,
      my_task_progress: app ? progressByApp.get(app.id) || null : null,
      student_matching_university: matchingUniversity,
      student_matching_university_specialty: matchingSpecialty,
      student_matching_university_specialty_label: matchingSpecialtyLabel,
    };
  });
  return {
    opportunities,
    student_scope: {
      university_id: scope.universityId,
      university_specialty_id: scope.universitySpecialtyId,
      university: matchingUniversity,
      university_specialty_label: matchingSpecialtyLabel,
    },
  };
}

async function listMyApplications(studentId) {
  const apps = await repo.findApplicationsByStudent(studentId);
  const profiles = await repo.findStudentProfilesByIds([...new Set(apps.map((a) => a.student_id))]);
  const byId = Object.fromEntries(profiles.map((u) => [u.id, u]));
  const progressByApp = await taskProgress.calculateTaskProgressForApplications(
    apps.map((a) => ({
      id: a.id,
      opportunity_id: a.opportunity_id,
      student_id: a.student_id,
      status: a.status,
      opportunity_status: a.field_training_opportunities?.status,
    })),
    {
      opportunitiesById: new Map(
        apps
          .filter((a) => a.field_training_opportunities)
          .map((a) => [a.opportunity_id, a.field_training_opportunities])
      ),
    }
  );
  return {
    applications: apps.map((a) => ({
      ...repo.mapApplicationRow(a),
      student_university: byId[a.student_id]?.university?.name ?? null,
      student_specialty: byId[a.student_id]?.specialty ?? null,
      task_progress: progressByApp.get(a.id) || null,
      opportunity: a.field_training_opportunities
        ? {
            id: a.field_training_opportunities.id,
            title: a.field_training_opportunities.title,
            specialty_id: a.field_training_opportunities.specialty_id ?? null,
            specialty: repo.mapSpecialtySummary(a.field_training_opportunities.specialties),
            organization_name: a.field_training_opportunities.organization_name,
            status: a.field_training_opportunities.status,
            training_mode: a.field_training_opportunities.training_mode,
          }
        : null,
    })),
  };
}

async function assertStudentCanAccessOpportunity(opportunity, studentId) {
  const approved = await repo.findApplicationByOpportunityAndStudent(opportunity.id, studentId);
  if (approved?.status === 'approved') {
    return;
  }
  const scope = await requireStudentFieldTrainingScope(studentId);
  const eligible = await ftEligibility.isStudentEligible(
    opportunity.id,
    scope.universityId,
    scope.universitySpecialtyId
  );
  if (!eligible) {
    throw new ApiError(403, NOT_ELIGIBLE_MSG, null, 'FIELD_TRAINING_NOT_ELIGIBLE');
  }
}

async function getStudentOpportunityById(id, studentId) {
  const row = await repo.findPublishedById(id);
  if (!row) throw new ApiError(404, 'Opportunity not found');
  await assertStudentCanAccessOpportunity(row, studentId);
  const app = await repo.findApplicationByOpportunityAndStudent(id, studentId);
  const [studentProfile] = await repo.findStudentProfilesByIds([studentId]);
  const myTaskProgress = app
    ? await taskProgress.calculateTaskProgressForApplication(app, { opportunity: row })
    : null;
  let assignedInstructor = null;
  if (row.assigned_instructor_id) {
    const instructor = await prisma.users.findUnique({
      where: { id: row.assigned_instructor_id },
      select: { id: true, full_name: true },
    });
    if (instructor) {
      assignedInstructor = { id: instructor.id, full_name: instructor.full_name };
    }
  }
  return {
    opportunity: {
      ...repo.mapOpportunityRow(row),
      my_application_status: app?.status ?? null,
      my_application_id: app?.id ?? null,
      my_application_message: app?.student_message ?? null,
      my_training_status: app?.training_status ?? null,
      my_task_progress: myTaskProgress,
      my_pre_assessment_level: app?.pre_assessment_level ?? null,
      my_attendance_percentage:
        app?.attendance_percentage != null ? Number(app.attendance_percentage) : null,
      my_completion_eligibility_status: app?.completion_eligibility_status ?? null,
      assigned_instructor: assignedInstructor,
      student_matching_university: studentProfile?.university
        ? { id: studentProfile.university.id, name: studentProfile.university.name }
        : null,
      student_matching_university_specialty: studentProfile?.university_specialty ?? null,
      student_matching_university_specialty_label: studentProfile?.university_specialty
        ? repo.formatSpecialtyLabel(studentProfile.university_specialty)
        : null,
    },
    application: app
      ? { ...repo.mapApplicationRow(app), task_progress: myTaskProgress }
      : null,
  };
}

async function applyToOpportunity(opportunityId, body, studentId) {
  const opp = await repo.findPublishedById(opportunityId);
  if (!opp) throw new ApiError(404, 'Opportunity not found');
  await assertStudentCanAccessOpportunity(opp, studentId);

  const existing = await repo.findApplicationByOpportunityAndStudent(opportunityId, studentId);
  if (existing && existing.status !== 'cancelled') {
    throw new ApiError(409, 'You have already applied to this opportunity');
  }

  if (opp.seats_limit != null) {
    const approved = await repo.countApprovedApplications(opportunityId);
    if (approved >= opp.seats_limit) {
      throw new ApiError(400, 'No seats available for this opportunity');
    }
  }

  const [studentProfile] = await repo.findStudentProfilesByIds([studentId]);
  const eligibilityRows = await ftEligibility.findActiveByOpportunityId(opportunityId);
  const eligibilityMatch = eligibilityRows.find(
    (row) =>
      String(row.university_id) === String(studentProfile?.primary_university_id) &&
      String(row.university_specialty_id) === String(studentProfile?.university_specialty_id)
  );
  if (eligibilityMatch?.seats_limit != null) {
    const approvedForSlot = await repo.countApprovedApplicationsForEligibility(
      opportunityId,
      studentProfile.primary_university_id,
      studentProfile.university_specialty_id
    );
    if (approvedForSlot >= eligibilityMatch.seats_limit) {
      throw new ApiError(400, 'لا توجد مقاعد متاحة لتخصص جامعتك في هذه الفرصة');
    }
  }

  if (opp.application_deadline) {
    const today = new Date();
    today.setUTCHours(0, 0, 0, 0);
    const deadline = new Date(opp.application_deadline);
    if (today > deadline) {
      throw new ApiError(400, 'Application deadline has passed');
    }
  }

  let application;
  if (existing?.status === 'cancelled') {
    application = await repo.updateApplication(existing.id, {
      status: 'pending',
      student_message: body.student_message ?? null,
      admin_note: null,
      reviewed_by_id: null,
      reviewed_at: null,
    });
  } else {
    application = await repo.createApplication({
      opportunity_id: opportunityId,
      student_id: studentId,
      status: 'pending',
      student_message: body.student_message ?? null,
    });
  }

  await recordAudit({
    userId: studentId,
    subjectUserId: studentId,
    universityId: studentProfile?.primary_university_id ?? null,
    actionType: 'FIELD_TRAINING_APPLICATION_SUBMITTED',
    entityType: 'field_training_application',
    entityId: application?.id ?? null,
    oldValues: existing?.status === 'cancelled' ? { status: 'cancelled' } : undefined,
    newValues: { opportunityId, status: 'pending', reapplied: existing?.status === 'cancelled' },
  });

  await ftNotify.notifyAdminsFieldTrainingApplicationSubmitted({
    opportunityId: opp.id,
    opportunityTitle: opp.title,
    universityId: studentProfile?.primary_university_id ?? null,
    studentName: studentProfile?.full_name,
  });

  return { application: repo.mapApplicationRow(application) };
}

async function cancelApplication(applicationId, studentId) {
  const app = await repo.findApplicationById(applicationId);
  if (!app) throw new ApiError(404, 'Application not found');
  if (app.student_id !== studentId) {
    throw new ApiError(403, 'Forbidden');
  }
  if (app.status !== 'pending') {
    throw new ApiError(400, 'Only pending applications can be cancelled');
  }
  const updated = await repo.updateApplication(applicationId, { status: 'cancelled' });
  await recordAudit({
    userId: studentId,
    subjectUserId: studentId,
    actionType: 'FIELD_TRAINING_APPLICATION_CANCELLED',
    entityType: 'field_training_application',
    entityId: applicationId,
    oldValues: { status: app.status },
    newValues: { opportunityId: app.opportunity_id, status: 'cancelled' },
  });
  return { application: repo.mapApplicationRow(updated) };
}

async function assertActiveParticipant(opportunityId, studentId, { requireTrainingAccess = false } = {}) {
  const app = await repo.findApplicationByOpportunityAndStudent(opportunityId, studentId);
  if (!app || app.status !== 'approved') {
    throw new ApiError(403, 'يجب قبول طلبك أولًا للوصول إلى هذا المحتوى');
  }
  if (workflow.isExpelled(app)) {
    throw new ApiError(403, 'تم استبعادك من التدريب');
  }
  if (requireTrainingAccess && !workflow.canAccessTrainingContent(app)) {
    throw new ApiError(403, 'التدريب غير نشط بعد');
  }
  return app;
}

/** @deprecated use assertActiveParticipant */
async function assertApprovedApplication(opportunityId, studentId) {
  return assertActiveParticipant(opportunityId, studentId);
}
module.exports = {
  listOpportunityApplications,
  reviewApplication,
  listStudentOpportunities,
  listMyApplications,
  getStudentOpportunityById,
  applyToOpportunity,
  cancelApplication,
  assertStudentCanAccessOpportunity,
  assertActiveParticipant,
  assertApprovedApplication,
  mapApplicationAdminRow,
};
