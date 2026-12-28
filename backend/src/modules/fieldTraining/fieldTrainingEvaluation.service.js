'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { recordAudit } = require('../../utils/auditRecorder');
const { getProvider } = require('../../shared/storage/storageProvider');
const filesService = require('../files/files.service');
const ftAccess = require('./fieldTraining.access');
const access = require('./fieldTrainingEvaluation.access');
const scoring = require('./fieldTrainingEvaluation.scoring');
const { buildMutahEvaluationComment, completionFlagsFromScoringInput } = require('./fieldTrainingEvaluation.comments');
const { buildPlaceholderMap, validatePlaceholderSet } = require('./fieldTrainingEvaluation.placeholders');
const { assertDocxUpload, extractDocxPlaceholders, fillDocxTemplate, inspectFilledDocx, detectUniversityLabelFormFromBuffer } = require('./fieldTrainingEvaluation.docx');
const {
  getOfficialDocumentRendererStatus,
} = require('./fieldTrainingEvaluation.pdf');
const { preflightEvaluationTemplate } = require('./fieldTrainingEvaluation.preflight');
const { verifyFilledDocxFidelity } = require('./fieldTrainingEvaluation.fidelity');
const { buildFieldTrainingEligibilityReasons, reportEligibilityStatus } = require('./fieldTrainingEvaluation.eligibilityReasons');
const { toMissingFieldEntries } = require('./fieldTrainingEvaluation.missingFields');
const {
  TEMPLATE_MISSING_CODE,
  DATA_INCOMPLETE_CODE,
  STUDENT_NUMBER_UNRESOLVED_CODE,
  UNRESOLVED_PLACEHOLDERS_CODE,
  PDF_RENDER_FAILED_CODE,
  TEMPLATE_FIDELITY_FAIL,
  TEMPLATE_FONT_UNAVAILABLE,
  PROFESSIONAL_INCOMPLETE_CODE,
  GATE_REASONS,
  GATE_REASON_LABELS_AR,
  ACCEPTED_TASK_STATUSES,
  STORAGE_FOLDER,
  DEFAULT_POLICY,
  ALREADY_GENERATED,
  MISSING_REQUIRED_DATA,
  READY_STATUS,
  MANUAL_AUTHORIZED_EVALUATION,
  MANUAL_AUTHORIZED_BULK_RATING,
  BULK_RATING_REASON_AR,
  READY_AUTOMATIC,
  READY_WITH_MANUAL_RATING,
  MISSING_STATIC_DATA,
  MISSING_PROFESSIONAL_EVIDENCE,
  GENERATED_STATUS,
  DOCX_MIME,
  MUTAH_OFFICIAL_TEMPLATE_V11_NOT_AVAILABLE,
  MUTAH_REQUIRED_TEMPLATE_VERSION,
  PROFESSIONAL_EVALUATION_STATUS,
  SCORE_SOURCE,
  NOT_ELIGIBLE_POLICY_SCORE,
  NOT_ELIGIBLE_POLICY_TOTAL,
  POLICY_ASSIGNED_NOT_ELIGIBLE_REASON_AR,
} = require('./fieldTrainingEvaluation.constants');
const {
  buildEvaluationDocxFilename,
} = require('./fieldTrainingEvaluation.filename');
const { resolveOfficialUniversityNumber } = require('./fieldTrainingEvaluation.universityNumber');
const {
  resolveEvaluationTemplate,
  assertMutahOfficialTemplateV11,
  isMutahUniversity,
} = require('./fieldTrainingEvaluation.resolve');
const {
  num,
  academicPeriod,
  buildFieldTrainingEvaluationTemplatePayload,
  missingRequiredIdentityFields,
  missingRequiredCompleteFields,
  missingFieldEntries,
  publicPreviewPayload,
  identitySnapshot,
  summarizeAttendance,
  shouldReuseStoredPdf,
  templatePayloadHash,
} = require('./fieldTrainingEvaluation.payload');
const ftRepo = require('./fieldTraining.repository');
const zipUtil = require('./fieldTrainingEvaluation.zip');
const taskProgress = require('./fieldTraining.taskProgress');
const {
  sha256Buffer,
  resolveOpportunityUniversityName,
  resolveOpportunityUniversityId,
  templateIsUsable,
  sourceTemplateFileIdOf,
  hasVerifiedFidelityArtifact,
  resolveEvalUniversityId,
  remapSchemaMismatch,
  mapPolicyRow,
  mapTemplateRow,
  mapRatingRow,
} = require('./fieldTrainingEvaluation.service.helpers');
const readinessMod = require('./fieldTrainingEvaluation.readiness');
const bulkRatingMod = require('./fieldTrainingEvaluation.bulkRating');
const readinessAggregate = require('./fieldTrainingEvaluation.readinessAggregate');
const supervisorScope = require('./fieldTraining.supervisorScope');
const academicSupervisorResolve = require('./fieldTrainingEvaluation.academicSupervisorResolve');
const officialPopulation = require('./fieldTrainingEvaluation.officialPopulation');
const mutahExcelDelivery = require('./fieldTrainingEvaluation.mutahExcelDelivery');
const supervisorNames = require('./fieldTraining.supervisorName');
const { buildFieldTrainingStudentPerformanceSnapshot } = require('./fieldTrainingEvaluation.performanceSnapshot');
const qualification = require('./fieldTraining.qualification');
const internal = require('./fieldTrainingEvaluation.internal');
const templates = require('./fieldTrainingEvaluation.templates.service');
const policyAdmin = require('./fieldTrainingEvaluation.policyAdmin.service');
const ratings = require('./fieldTrainingEvaluation.ratings.service');
const generationHelpers = require('./fieldTrainingEvaluation.generation.helpers');
const {
  findUsableTemplate,
  getActivePolicy,
  resolveTemplate,
  universityIsMutah,
  throwIfMutahTemplateNotV11,
  loadFileBuffer,
  audit,
} = internal;
const {
  persistedCriterionScore,
  persistedProfessionalTotal,
  policyAssignedNotEligibleEvidence,
  buildOfficialComment,
  officialUniversityNumber,
  summarizeGeneration,
  mapEvaluationListRow,
} = generationHelpers;

function buildFillFields(ctx, evaluation, template = null) {
  return generationHelpers.buildFillFields(ctx, evaluation, template);
}

async function stageEvaluationVersion(applicationId, payload, previous = null) {
  return prisma.field_training_final_evaluations.create({
    data: {
      ...payload,
      application_id: applicationId,
      is_current: false,
      supersedes_evaluation_id: previous?.id || null,
    },
  });
}

async function publishEvaluationVersion({ applicationId, stagedId, stored }) {
  return prisma.$transaction(async (tx) => {
    await tx.field_training_final_evaluations.updateMany({
      where: {
        application_id: applicationId,
        is_current: true,
        id: { not: stagedId },
      },
      data: { is_current: false, updated_at: new Date() },
    });
    return tx.field_training_final_evaluations.update({
      where: { id: stagedId },
      data: {
        is_current: true,
        pdf_file_id: stored.pdfFile?.id || undefined,
        filled_docx_file_id: stored.docxFile.id,
        updated_at: new Date(),
      },
    });
  });
}



async function previewApplicationPayload(user, applicationId) {
  const { byId } = await loadBatchContext([applicationId]);
  const ctx = byId.get(applicationId);
  if (!ctx) throw new ApiError(404, 'Application not found');
  const universityId = resolveEvalUniversityId(ctx, user);
  access.assertCanViewReports(user, universityId);
  await ftAccess.assertAdminOpportunityAccess(user, ctx.opportunity);
  const resolved = await resolveTemplate({
    ...ctx.opportunity,
    university_id: universityId,
  });
  throwIfMutahTemplateNotV11(await universityIsMutah(universityId), resolved.template);
  const policy = { ...ctx.policy };
  if (policy.requiredTrainingHours == null) policy.requiredTrainingHours = ctx.scoringInput.requiredHours;
  const calculated = qualification.qualifyLoadedContext(ctx);
  const official = buildOfficialComment(ctx, calculated);
  const evaluationDate = new Date();
  const payload = buildFillFields(
    ctx,
    {
      ...calculated,
      eligibilityStatus: official.eligibilityStatus,
      eligibilityReasons: official.reasons.codes,
      eligibilityReasonLabels: official.reasons.labelsAr,
      generalComments: official.comment,
      autoComment: official.comment,
      evaluationDate,
      fieldSupervisorDate: evaluationDate,
      academicSupervisorDate: evaluationDate,
    },
    resolved.template
  );
  const missing = missingFieldEntries(payload);
  const academicUnassigned = !payload.academic_supervisor_name;
  const readinessInfo = readinessMod.classifyEvaluationReadiness({
    missingFieldEntries: missing,
    criterionEvidence: calculated.criterionEvidence,
    usesManualRating: calculated.usesManualRating,
    eligibilityStatus: official.eligibilityStatus,
  });
  return {
    payload: publicPreviewPayload(payload),
    missingFields: missing.map((row) => row.code),
    missingFieldDetails: missing,
    academicSupervisorUnassigned: academicUnassigned,
    canGenerate: Boolean(resolved.template) && missing.length === 0,
    readiness: readinessInfo.readiness,
    readinessCategory: readinessInfo.readinessCategory,
    criterionEvidence: Object.fromEntries(
      Object.entries(calculated.criterionEvidence || {}).map(([key, row]) => [
        key,
        readinessMod.explainCriterionEvidence(key, calculated.criterionEvidence),
      ])
    ),
    performanceSnapshot: calculated.performanceSnapshot,
    missingProfessionalCriteria: readinessMod.missingProfessionalCriteria(
      calculated.criterionEvidence,
      official.eligibilityStatus
    ),
    usesManualRating: calculated.usesManualRating,
    eligibilityStatus: official.eligibilityStatus,
    templateId: resolved.template?.id || null,
    templateVersion: resolved.template?.version || null,
    sourceTemplateFileId: resolved.template?.original_file_id || null,
    templateSource: resolved.source,
    filename: missing.length
      ? null
      : buildEvaluationDocxFilename({
          studentName: payload.student_name,
          universityNumber: payload.student_number,
        }),
  };
}

async function loadBatchContext(applicationIds) {
  const ids = [...new Set((applicationIds || []).filter(Boolean))];
  if (!ids.length) {
    return { applications: [], byId: new Map() };
  }
  const applications = await prisma.field_training_applications.findMany({
    where: { id: { in: ids } },
    include: {
      field_training_opportunities: {
        include: {
          universities: { select: { id: true, name: true, name_en: true, short_name: true } },
          specialties: { select: { id: true, name_ar: true, name_en: true } },
          field_training_opportunity_eligibility: {
            where: { is_active: true },
            select: {
              university_id: true,
              universities: { select: { id: true, name: true, name_en: true, short_name: true } },
            },
            take: 1,
          },
        },
      },
    },
  });
  const studentIds = [...new Set(applications.map((a) => a.student_id))];
  const opportunityIds = [...new Set(applications.map((a) => a.opportunity_id))];
  const universityIds = [
    ...new Set(
      applications
        .map((a) => resolveOpportunityUniversityId(a.field_training_opportunities))
        .filter(Boolean)
    ),
  ];

  const instructorIds = [...new Set(applications.map((a) => a.field_training_opportunities?.assigned_instructor_id).filter(Boolean))];
  const [students, tasks, submissions, attendance, ratings, policies, instructorUsers, assignmentsByApp, importBatches] =
    await Promise.all([
    ftRepo.findStudentProfilesByIds(studentIds),
    prisma.field_training_tasks.findMany({
      where: { opportunity_id: { in: opportunityIds } },
      include: {
        field_training_task_specialization_rules: true,
        field_training_task_student_assignments: true,
      },
    }),
    prisma.field_training_task_submissions.findMany({
      where: { application_id: { in: ids } },
      select: {
        id: true,
        application_id: true,
        task_id: true,
        review_status: true,
        manual_score: true,
        max_score: true,
        is_late: true,
      },
    }),
    prisma.field_training_attendance.findMany({
      where: { application_id: { in: ids } },
      select: {
        application_id: true,
        session_id: true,
        status: true,
        field_training_sessions: { select: { id: true, start_time: true, end_time: true } },
      },
    }),
    prisma.field_training_supervisor_ratings.findMany({
      where: { application_id: { in: ids } },
      orderBy: { rated_at: 'asc' },
    }),
    universityIds.length
      ? prisma.field_training_evaluation_policies.findMany({
          where: { university_id: { in: universityIds }, is_active: true, archived_at: null },
        })
      : Promise.resolve([]),
    instructorIds.length
      ? prisma.users.findMany({
          where: { id: { in: instructorIds } },
          select: { id: true, full_name: true },
        })
      : Promise.resolve([]),
    supervisorScope.loadAssignmentsByApplicationIds(ids),
    opportunityIds.length
      ? prisma.field_training_supervisor_import_batches.findMany({
          where: { opportunity_id: { in: opportunityIds }, status: 'applied' },
          select: { id: true, preview_json: true, status: true },
          orderBy: { created_at: 'desc' },
        })
      : Promise.resolve([]),
  ]);
  const importSupervisorIndex = academicSupervisorResolve.buildImportSupervisorIndex(importBatches);
  const assignmentMod = require('./fieldTraining.taskAssignment.service');
  const resolverMod = require('./fieldTraining.taskAssignment.resolver');
  const assignmentMappingIndex = await assignmentMod.loadMappingIndex();

  const studentById = new Map(students.map((s) => [s.id, s]));
  const tasksByOpp = new Map();
  for (const task of tasks) {
    const list = tasksByOpp.get(task.opportunity_id) || [];
    list.push(task);
    tasksByOpp.set(task.opportunity_id, list);
  }
  const subsByApp = new Map();
  for (const sub of submissions) {
    const list = subsByApp.get(sub.application_id) || [];
    list.push(sub);
    subsByApp.set(sub.application_id, list);
  }
  const attByApp = new Map();
  for (const row of attendance) {
    const list = attByApp.get(row.application_id) || [];
    list.push(row);
    attByApp.set(row.application_id, list);
  }
  const ratingsByApp = new Map();
  for (const row of ratings) {
    const list = ratingsByApp.get(row.application_id) || [];
    list.push(row);
    ratingsByApp.set(row.application_id, list);
  }
  const policyByUni = new Map(policies.map((p) => [p.university_id, p]));
  const instructorById = new Map(instructorUsers.map((u) => [u.id, u]));

  const byId = new Map();
  for (const app of applications) {
    const opp = app.field_training_opportunities;
    const student = studentById.get(app.student_id);
    const rawOppTasks = tasksByOpp.get(app.opportunity_id) || [];
    const appSubs = subsByApp.get(app.id) || [];
    const oppTasks = rawOppTasks.map((task) =>
      resolverMod.decorateTaskForStudent(
        task,
        assignmentMod.resolveForStudent(task, student || { id: app.student_id }, assignmentMappingIndex)
      )
    );
    const progress = taskProgress.countProgressFromLoadedRows({
      application: app,
      tasks: oppTasks,
      submissions: appSubs,
    });
    const requiredTaskIds = new Set(
      oppTasks
        .filter((task) => taskProgress.isTaskAssignedToStudent(task, app.student_id))
        .map((task) => String(task.id))
    );
    const accepted = appSubs.filter(
      (s) => requiredTaskIds.has(String(s.task_id)) && ACCEPTED_TASK_STATUSES.includes(s.review_status)
    );
    const rejected = appSubs.filter(
      (s) => requiredTaskIds.has(String(s.task_id)) && s.review_status === 'rejected'
    );
    const graded = appSubs.filter(
      (s) =>
        requiredTaskIds.has(String(s.task_id)) &&
        ACCEPTED_TASK_STATUSES.includes(s.review_status) &&
        s.manual_score != null &&
        s.max_score
    );
    const onTimeAccepted = accepted.filter((s) => !s.is_late);
    const scorePercents = graded.map((s) => (Number(s.manual_score) / Number(s.max_score)) * 100);
    const att = attByApp.get(app.id) || [];
    const attendanceSummary = summarizeAttendance(att, app);
    const specialtyName =
      ftRepo.formatSpecialtyLabel(student?.specialty, null) ||
      ftRepo.formatSpecialtyLabel(student?.canonical_specialty, null) ||
      '';
    const scoringInput = {
      applicationId: app.id,
      studentId: app.student_id,
      attendancePercentage: num(app.attendance_percentage),
      attendedDays: attendanceSummary.attendedDays,
      absenceDays: attendanceSummary.absenceDays,
      completedHours:
        num(app.completed_training_hours) != null
          ? num(app.completed_training_hours)
          : attendanceSummary.actualHours,
      requiredHours: num(opp?.required_training_hours),
      attendanceDataLoaded: attendanceSummary.attendanceDataLoaded,
      hoursDataLoaded: attendanceSummary.hoursDataLoaded,
      trackedTrainingDays: attendanceSummary.trackedDays,
      latenessTracked: appSubs.some((s) => s.is_late != null),
      lateDays: null,
      violationsTracked: false,
      violationCount: null,
      requiredTaskCount: progress.total_required,
      submittedTaskCount: progress.submitted_required,
      acceptedTaskCount: accepted.length,
      gradedTaskCount: graded.length,
      rejectedTaskCount: rejected.length,
      lateTaskCount: accepted.filter((s) => s.is_late).length,
      onTimeTaskCount: onTimeAccepted.length,
      requiredSubmissionCount: progress.total_required,
      taskCompletionPercent:
        progress.total_required > 0 ? (accepted.length / progress.total_required) * 100 : null,
      taskScoreAveragePercent: scorePercents.length
        ? scorePercents.reduce((sum, n) => sum + n, 0) / scorePercents.length
        : null,
      preAssessmentScore: num(app.pre_assessment_score),
      postAssessmentScore: num(app.post_assessment_score),
      completionEligibilityStatus: app.completion_eligibility_status,
      supervisorRatings: scoring.averageSupervisorRatings((ratingsByApp.get(app.id) || []).map(mapRatingRow)),
      bulkAuthorizedSupervisorFields: bulkRatingMod.bulkAuthorizedSupervisorFields(ratingsByApp.get(app.id) || []),
    };
    scoringInput.requiredTaskRows = qualification.buildRequiredTaskRows({
      tasks: oppTasks,
      submissions: appSubs,
      studentId: app.student_id,
    });
    const assignment = assignmentsByApp.get(app.id) || null;
    const exclusion = officialPopulation.classifyOfficialReportExclusion({
      student,
      opportunity: opp,
    });
    const supervisorResolved = academicSupervisorResolve.resolveAcademicSupervisorName({
      application: app,
      student,
      assignment,
      importIndex: importSupervisorIndex,
    });
    const applicationForPayload = supervisorResolved.name
      ? {
          ...app,
          academic_supervisor_name: supervisorResolved.name,
        }
      : app;
    byId.set(app.id, {
      application: applicationForPayload,
      applicationRaw: app,
      academicSupervisorResolved: supervisorResolved,
      officialReportExcluded: exclusion,
      opportunity: opp,
      student,
      specialtyName,
      tasks: oppTasks,
      submissions: appSubs,
      attendanceRows: att,
      ratings: ratingsByApp.get(app.id) || [],
      policy: mapPolicyRow(policyByUni.get(resolveOpportunityUniversityId(opp)) || null),
      instructor: instructorById.get(opp?.assigned_instructor_id) || null,
      scoringInput,
      performanceSnapshot: buildFieldTrainingStudentPerformanceSnapshot(scoringInput, mapPolicyRow(policyByUni.get(resolveOpportunityUniversityId(opp)) || null)),
    });
  }
  return { applications, byId };
}


async function persistGeneratedFiles(user, evaluationId, filledDocx, filename) {
  const docxFile = await filesService.storePrivateBuffer({
    buffer: filledDocx,
    originalName: filename,
    mimeType: DOCX_MIME,
    folder: STORAGE_FOLDER,
    user,
    relatedEntityType: 'field_training_final_evaluation',
    relatedEntityId: evaluationId,
  });
  return { docxFile, pdfFile: null };
}

async function generateForApplications(
  user,
  applicationIds,
  {
    regenerate = false,
    regenerationReason = null,
    finalize = true,
    mutahSoftDelivery = false,
    excelOverridesByApplicationId = null,
  } = {}
) {
  const { byId } = await loadBatchContext(applicationIds);
  const contexts = applicationIds.map((id) => byId.get(id)).filter(Boolean);
  for (const ctx of contexts) {
    access.assertCanGenerate(user, ctx.opportunity);
    await ftAccess.assertManageOpportunityAccess(user, ctx.opportunity);
    if (!resolveEvalUniversityId(ctx, user)) {
      throw new ApiError(400, 'الفرصة غير مرتبطة بجامعة', null, 'UNIVERSITY_REQUIRED');
    }
  }

  const templateIds = [...new Set(contexts.map((ctx) => ctx.opportunity.evaluation_template_id).filter(Boolean))];
  const universityIds = [...new Set(contexts.map((ctx) => resolveEvalUniversityId(ctx, user)).filter(Boolean))];
  const [assignedTemplates, defaultTemplates, previousRows] = await Promise.all([
    templateIds.length
      ? prisma.field_training_evaluation_templates.findMany({ where: { id: { in: templateIds } } })
      : Promise.resolve([]),
    universityIds.length
      ? prisma.field_training_evaluation_templates.findMany({
          where: { university_id: { in: universityIds }, is_default: true, is_active: true, archived_at: null },
        })
      : Promise.resolve([]),
    prisma.field_training_final_evaluations.findMany({
      where: { application_id: { in: applicationIds }, is_current: true },
    }),
  ]);
  const assignedById = new Map(assignedTemplates.map((t) => [t.id, t]));
  const defaultByUni = new Map(defaultTemplates.map((t) => [t.university_id, t]));
  const previousByApp = new Map(previousRows.map((row) => [row.application_id, row]));

  function resolveFromCache(opportunity, universityId) {
    const assigned = opportunity.evaluation_template_id
      ? assignedById.get(opportunity.evaluation_template_id)
      : null;
    const universityDefault = universityId ? defaultByUni.get(universityId) : null;
    return resolveEvaluationTemplate({
      opportunity,
      assignedTemplate: assigned,
      universityDefault,
    });
  }

  const templateFileCache = new Map();
  const templatePreflightCache = new Map();
  async function templateBuffer(template) {
    if (templateFileCache.has(template.original_file_id)) return templateFileCache.get(template.original_file_id);
    const loaded = await loadFileBuffer(template.original_file_id);
    templateFileCache.set(template.original_file_id, loaded);
    return loaded;
  }
  async function templatePreflight(template) {
    if (templatePreflightCache.has(template.id)) return templatePreflightCache.get(template.id);
    const { buffer } = await templateBuffer(template);
    const result = await preflightEvaluationTemplate(buffer, { requireStamp: true, requireSignature: true });
    templatePreflightCache.set(template.id, result);
    return result;
  }

  const uniqueTemplates = [];
  const seenTemplates = new Set();
  for (const ctx of contexts) {
    const universityId = resolveEvalUniversityId(ctx, user);
    const resolved = resolveFromCache(ctx.opportunity, universityId);
    await throwIfMutahTemplateNotV11(await universityIsMutah(universityId), resolved.template);
    if (resolved.template && !seenTemplates.has(resolved.template.id)) {
      seenTemplates.add(resolved.template.id);
      uniqueTemplates.push(resolved.template);
    }
  }
  for (const template of uniqueTemplates) {
    const preflight = await templatePreflight(template);
    if (!preflight.ok) {
      const issue = preflight.issues[0] || {};
      throw new ApiError(
        409,
        issue.messageAr || 'تعذر التحقق من قالب التقييم.',
        { issues: preflight.issues, inspection: preflight.inspection },
        issue.code || 'TEMPLATE_VALIDATION_FAILED'
      );
    }
  }
  if (uniqueTemplates.length) {
    /* Word export uses the DOCX template engine; LibreOffice is not required. */
  }

  const results = [];
  const missingTemplate = [];
  for (const applicationId of applicationIds) {
    const ctx = byId.get(applicationId);
    if (!ctx) continue;
    const universityId = resolveEvalUniversityId(ctx, user);
    const resolved = resolveFromCache(ctx.opportunity, universityId);
    if (!resolved.template || !templateIsUsable(resolved.template)) {
      missingTemplate.push(applicationId);
      results.push({
        applicationId,
        code: resolved.template ? 'TEMPLATE_VALIDATION_FAILED' : TEMPLATE_MISSING_CODE,
        generated: false,
      });
      continue;
    }
    const policy = { ...ctx.policy };
    if (policy.requiredTrainingHours == null) policy.requiredTrainingHours = ctx.scoringInput.requiredHours;
    const calculated = qualification.qualifyLoadedContext(ctx);
    if (qualification.isFixedComponentPolicy(ctx.policy)) {
      await require('./fieldTraining.qualification.service').persistApplicationEligibility(
        applicationId,
        calculated,
        ctx
      );
    }
    const official = buildOfficialComment(ctx, calculated);
    const previous = previousByApp.get(applicationId);
    const evaluationDate =
      previous && !regenerate && hasVerifiedFidelityArtifact(previous)
        ? previous.finalized_at || previous.generated_at || new Date()
        : new Date();
    const studentNumber = officialUniversityNumber(ctx.student);
    if (studentNumber) ctx.student.university_student_number = studentNumber;
    const generalComments = previous?.comments_edited_at ? previous.general_comments : official.comment;
    let fillFields = buildFillFields(
      ctx,
      {
        ...calculated,
        eligibilityStatus: official.eligibilityStatus,
        eligibilityReasons: official.reasons.codes,
        eligibilityReasonLabels: official.reasons.labelsAr,
        generalComments,
        autoComment: official.comment,
        evaluationDate,
        fieldSupervisorDate: evaluationDate,
        academicSupervisorDate: evaluationDate,
        finalizedAt: evaluationDate,
      },
      resolved.template
    );
    const excelOverride =
      excelOverridesByApplicationId &&
      (excelOverridesByApplicationId.get?.(applicationId) || excelOverridesByApplicationId[applicationId] || null);
    const mutahOfficial =
      mutahSoftDelivery ||
      resolved.template?.validation_json?.fillMode === 'label_form' ||
      Number(resolved.template?.version) === 11;
    if (mutahOfficial) {
      fillFields = mutahExcelDelivery.applyMutahSoftDeliveryPayload(fillFields, excelOverride);
    }
    const sourceHash = templatePayloadHash(fillFields, resolved.template);
    if (shouldReuseStoredPdf(previous, { regenerate, sourceHash })) {
      results.push({
        applicationId,
        evaluationId: previous.id,
        generated: false,
        reused: true,
        code: ALREADY_GENERATED,
        finalStatus: previous.final_status,
        eligibilityStatus: previous.eligibility_status,
        classification: mutahSoftDelivery ? 'GENERATED_COMPLETE' : undefined,
      });
      continue;
    }
    if (!fillFields.student_number) {
      results.push({
        applicationId,
        studentName: fillFields.student_name,
        universityNumber: fillFields.student_number,
        generated: false,
        code: STUDENT_NUMBER_UNRESOLVED_CODE,
        missingFields: ['STUDENT_NUMBER_MISSING'],
        missingFieldDetails: toMissingFieldEntries(['student_number']),
        classification: mutahSoftDelivery ? 'FAILED_TECHNICAL' : undefined,
      });
      continue;
    }
    if (!mutahOfficial) {
      const missingFields = missingRequiredCompleteFields(fillFields);
      if (missingFields.length) {
        const details = missingFieldEntries(fillFields);
        const code = missingFields.some((key) => String(key).startsWith('criterion_'))
          ? PROFESSIONAL_INCOMPLETE_CODE
          : DATA_INCOMPLETE_CODE;
        results.push({
          applicationId,
          studentName: fillFields.student_name,
          universityNumber: fillFields.student_number,
          generated: false,
          code,
          readiness: MISSING_REQUIRED_DATA,
          missingFields: details.map((row) => row.code),
          missingFieldDetails: details,
        });
        continue;
      }
    }
    const version = previous ? (previous.version || 1) + 1 : 1;
    let created;
    try {
      const preflight = await templatePreflight(resolved.template);
      if (!preflight.ok) {
        const issue = preflight.issues[0] || {};
        throw new ApiError(
          409,
          issue.messageAr || 'تعذر التحقق من قالب التقييم.',
          { issues: preflight.issues, inspection: preflight.inspection },
          issue.code || 'TEMPLATE_VALIDATION_FAILED'
        );
      }
      const {
        file: sourceTemplateFile,
        buffer: templateBufferBytes,
      } = await templateBuffer(resolved.template);
      const isolatedTemplate = Buffer.from(templateBufferBytes);
      const isolatedPayload = JSON.parse(JSON.stringify(fillFields));
      const filledDocx = await fillDocxTemplate(isolatedTemplate, buildPlaceholderMap(isolatedPayload));
      const inspection = await inspectFilledDocx(filledDocx);
      if (inspection.unresolvedPlaceholders.length) {
        throw new ApiError(
          422,
          'تعذر إنشاء التقرير من قالب الجامعة الرسمي. لم يتم إنشاء تقرير بديل.',
          { unresolvedPlaceholders: inspection.unresolvedPlaceholders },
          UNRESOLVED_PLACEHOLDERS_CODE
        );
      }
      const fidelity = await verifyFilledDocxFidelity({
        templateBuffer: isolatedTemplate,
        filledBuffer: filledDocx,
        payload: isolatedPayload,
      });
      const expectedPageCount = preflight.inspection.expectedPageCount || 2;
      const generatedPageCount =
        inspection.lastRenderedPageBreaks != null
          ? inspection.lastRenderedPageBreaks + 1
          : expectedPageCount;
      const filename = buildEvaluationDocxFilename({
        studentName: fillFields.student_name,
        universityNumber: fillFields.student_number,
      });
      if (!filename) {
        results.push({
          applicationId,
          generated: false,
          code: STUDENT_NUMBER_UNRESOLVED_CODE,
          missingFields: ['student_number'],
        });
        continue;
      }

      const payload = {
        university_id: universityId,
        opportunity_id: ctx.opportunity.id,
        student_id: ctx.application.student_id,
        template_id: resolved.template.id,
        template_version: resolved.template.version,
        source_template_file_id: sourceTemplateFile.id,
        policy_id: policy.id || null,
        policy_version: policy.version || 1,
        eligibility_status: official.eligibilityStatus,
        final_status:
          official.eligibilityStatus === 'ELIGIBLE'
            ? calculated.finalStatus
            : 'NOT_ELIGIBLE',
        eligibility_reasons: official.reasons.items.map((item) => ({
          code: item.code,
          text: item.text,
        })),
        attendance_component_score: calculated.attendanceComponentScore,
        tasks_component_score: calculated.tasksComponentScore,
        post_assessment_component_score: calculated.postAssessmentComponentScore,
        professional_component_score: calculated.professionalComponentScore,
        pre_assessment_score: calculated.preAssessmentScore,
        post_assessment_score: calculated.postAssessmentScore,
        improvement_percentage: calculated.improvementPercentage,
        criterion_1_score: persistedCriterionScore(official.eligibilityStatus, fillFields, calculated, 1),
        criterion_2_score: persistedCriterionScore(official.eligibilityStatus, fillFields, calculated, 2),
        criterion_3_score: persistedCriterionScore(official.eligibilityStatus, fillFields, calculated, 3),
        criterion_4_score: persistedCriterionScore(official.eligibilityStatus, fillFields, calculated, 4),
        criterion_5_score: persistedCriterionScore(official.eligibilityStatus, fillFields, calculated, 5),
        criterion_6_score: persistedCriterionScore(official.eligibilityStatus, fillFields, calculated, 6),
        criterion_7_score: persistedCriterionScore(official.eligibilityStatus, fillFields, calculated, 7),
        criterion_8_score: persistedCriterionScore(official.eligibilityStatus, fillFields, calculated, 8),
        criterion_9_score: persistedCriterionScore(official.eligibilityStatus, fillFields, calculated, 9),
        criterion_10_score: persistedCriterionScore(official.eligibilityStatus, fillFields, calculated, 10),
        professional_total: persistedProfessionalTotal(official.eligibilityStatus, fillFields, calculated),
        professional_percentage: calculated.professionalPercentage,
        final_score: calculated.finalScore,
        final_percentage: calculated.finalPercentage,
        auto_comment: official.comment,
        general_comments: generalComments,
        score_evidence_json: {
          scoring: ctx.scoringInput,
          performanceSnapshot: calculated.performanceSnapshot,
          criterionEvidence:
            fillFields.professional_evaluation_status === PROFESSIONAL_EVALUATION_STATUS.POLICY_ASSIGNED_NOT_ELIGIBLE
              ? policyAssignedNotEligibleEvidence()
              : calculated.criterionEvidence,
          templatePayload: identitySnapshot(fillFields),
          sourceHash,
          templateId: resolved.template.id,
          templateVersion: resolved.template.version,
          sourceTemplateFileId: sourceTemplateFile.id,
          sourceTemplateSha256: fidelity.sourceTemplateSha256,
          filledDocxSha256: fidelity.filledDocxSha256,
          officialOutputFormat: 'docx',
          professionalEvaluationStatus:
            official.eligibilityStatus === 'ELIGIBLE'
              ? PROFESSIONAL_EVALUATION_STATUS.COMPLETE
              : fillFields.professional_evaluation_status ||
                PROFESSIONAL_EVALUATION_STATUS.SKIPPED_DUE_TO_INELIGIBILITY,
          professionalScoreSource: fillFields.professional_score_source || null,
          professionalScoreReason: fillFields.professional_score_reason || null,
          expectedPageCount,
          generatedPageCount,
          fidelity: {
            mediaPreserved: fidelity.mediaPreserved,
            tableGeometryPreserved: fidelity.tableGeometryPreserved,
            pageGeometryPreserved: fidelity.pageGeometryPreserved,
          },
          generatedAt: new Date().toISOString(),
          academic_supervisor_name: fillFields.academic_supervisor_name,
          field_supervisor_name: fillFields.field_supervisor_name,
          policyCode: calculated.policy?.scoringRules?.code || null,
          qualification: require('./fieldTraining.qualification.service').toPublicQualification(calculated),
        },
        version,
        regeneration_reason: previous
          ? regenerationReason || (regenerate ? 'MANUAL_REGENERATION' : 'SOURCE_OR_TEMPLATE_CHANGED')
          : null,
        generated_by_id: user.userId,
        generated_at: new Date(),
        finalized_at: finalize ? evaluationDate : previous?.finalized_at || null,
        finalized_by_id: finalize ? user.userId : previous?.finalized_by_id || null,
        updated_at: new Date(),
      };

      created = await stageEvaluationVersion(applicationId, payload, previous);
      const stored = await persistGeneratedFiles(user, created.id, filledDocx, filename);
      await publishEvaluationVersion({
        applicationId,
        stagedId: created.id,
        stored,
      });
      await audit(
        user,
        regenerate ? 'FT_EVAL_REPORT_REGENERATED' : 'FT_EVAL_REPORT_GENERATED',
        'field_training_final_evaluation',
        created.id,
        {
          universityId,
          opportunityId: ctx.opportunity.id,
          studentId: ctx.application.student_id,
          meta: { version, finalStatus: calculated.finalStatus },
        }
      );
      results.push({
        applicationId,
        evaluationId: created.id,
        generated: true,
        finalStatus: official.eligibilityStatus === 'ELIGIBLE' ? calculated.finalStatus : 'NOT_ELIGIBLE',
        eligibilityStatus: fillFields.eligibility_status || official.eligibilityStatus,
        studentName: fillFields.student_name,
        universityNumber: fillFields.student_number,
        academicSupervisorName: fillFields.academic_supervisor_name,
        filename,
        templateId: resolved.template.id,
        templateVersion: resolved.template.version,
        sourceTemplateFileId: sourceTemplateFile.id,
        pageCount: expectedPageCount,
        missingDataWarnings: fillFields._missingDataWarnings || [],
        classification: mutahSoftDelivery
          ? fillFields._missingDataWarnings?.length || !fillFields._professionalComplete
            ? 'GENERATED_WITH_MISSING_DATA'
            : 'GENERATED_COMPLETE'
          : undefined,
      });
    } catch (err) {
      if (
        err instanceof ApiError &&
        (err.code === TEMPLATE_FONT_UNAVAILABLE || err.code === 'TEMPLATE_VALIDATION_FAILED')
      ) {
        throw err;
      }
      results.push({
        applicationId,
        evaluationId: created?.id,
        generated: false,
        code: err?.code || PDF_RENDER_FAILED_CODE,
        error: err?.message || 'pdf_failed',
        details: err?.details || null,
        classification: mutahSoftDelivery ? 'FAILED_TECHNICAL' : undefined,
      });
    }
  }
  return summarizeGeneration(results, missingTemplate);
}


async function generateOne(user, applicationId, options) {
  const out = await generateForApplications(user, [applicationId], options);
  const first = out.results[0];
  if (first?.code === TEMPLATE_MISSING_CODE) {
    throw new ApiError(409, 'لا يوجد قالب تقييم معتمد لهذه الجامعة/الفرصة', null, TEMPLATE_MISSING_CODE);
  }
  if (first?.code === TEMPLATE_FONT_UNAVAILABLE) {
    throw new ApiError(409, first.error || 'الخط المستخدم في القالب غير متوفر', first.missingFieldDetails, TEMPLATE_FONT_UNAVAILABLE);
  }
  if (first?.code === 'TEMPLATE_VALIDATION_FAILED') {
    throw new ApiError(409, 'القالب ناقص الحقول المطلوبة ولا يمكن إنشاء التقرير', null, 'TEMPLATE_VALIDATION_FAILED');
  }
  if (first?.code === DATA_INCOMPLETE_CODE) {
    throw new ApiError(
      422,
      'بيانات الطالب غير مكتملة ولا يمكن إصدار تقرير تقييم رسمي',
      { missingFields: first.missingFields || [] },
      DATA_INCOMPLETE_CODE
    );
  }
  if (first?.code === STUDENT_NUMBER_UNRESOLVED_CODE) {
    throw new ApiError(
      422,
      'لا يمكن إصدار التقرير: الرقم الجامعي غير متوفر. يجب حفظه في الملف الشخصي أو استخراجه من البريد الجامعي الموثّق بصيغة رقم طالب صحيحة.',
      { missingFields: ['student_number'] },
      STUDENT_NUMBER_UNRESOLVED_CODE
    );
  }
  if (first?.code === PROFESSIONAL_INCOMPLETE_CODE) {
    throw new ApiError(
      422,
      'التقييم المهني غير مكتمل. يجب تعبئة المعايير العشرة من 1 إلى 5 دون تكرار أو قيم خارج النطاق.',
      { missingFields: first.missingFields || [] },
      PROFESSIONAL_INCOMPLETE_CODE
    );
  }
  if (first?.code === UNRESOLVED_PLACEHOLDERS_CODE) {
    throw new ApiError(
      422,
      'فشل تجهيز القالب: ما زالت حقول غير مستبدلة في التقرير.',
      { unresolved: first.error },
      UNRESOLVED_PLACEHOLDERS_CODE
    );
  }
  if (first?.code === TEMPLATE_FIDELITY_FAIL) {
    throw new ApiError(
      422,
      'تعذر إنشاء التقرير من قالب الجامعة الرسمي. لم يتم إنشاء تقرير بديل.',
      first.details || { error: first.error },
      TEMPLATE_FIDELITY_FAIL
    );
  }
  if (first?.code === PDF_RENDER_FAILED_CODE || first?.code === 'PDF_RENDER_FAILED') {
    throw new ApiError(
      500,
      'تعذر إنشاء التقرير من قالب الجامعة الرسمي. لم يتم إنشاء تقرير بديل.',
      first.details || { error: first.error },
      PDF_RENDER_FAILED_CODE
    );
  }
  return first;
}

async function generateForOpportunity(user, opportunityId, options = {}) {
  const opportunity = await prisma.field_training_opportunities.findUnique({
    where: { id: opportunityId },
    include: {
      field_training_opportunity_eligibility: {
        where: { is_active: true },
        select: { university_id: true },
        take: 8,
      },
    },
  });
  if (!opportunity) throw new ApiError(404, 'Opportunity not found');
  access.assertCanGenerate(user, opportunity);
  await ftAccess.assertManageOpportunityAccess(user, opportunity);

  const universityId =
    opportunity.university_id ||
    opportunity.field_training_opportunity_eligibility?.[0]?.university_id ||
    user.universityId ||
    null;
  const template = await findUsableTemplate({ opportunity, universityId, user });
  if (!templateIsUsable(template)) {
    throw new ApiError(
      409,
      template
        ? 'القالب ناقص الحقول المطلوبة ولا يمكن إنشاء التقرير'
        : 'لا يوجد قالب تقييم معتمد لهذه الجامعة/الفرصة',
      template?.validation_json || null,
      template ? 'TEMPLATE_VALIDATION_FAILED' : TEMPLATE_MISSING_CODE
    );
  }

  const excelBatch = await prisma.field_training_supervisor_import_batches.findFirst({
    where: { opportunity_id: opportunityId, status: 'applied' },
    select: { preview_json: true },
    orderBy: { created_at: 'desc' },
  });
  const excelRows = mutahExcelDelivery.excelRowsFromImportPreview(excelBatch?.preview_json || {});
  if (excelRows.length) {
    return exportMutahExcelPopulationReports(user, opportunityId, {
      excelRows,
      regenerate: Boolean(options.regenerate),
      regenerationReason: options.regenerationReason || 'MUTAH_WORD_EXCEL_POPULATION',
    });
  }

  const apps = await prisma.field_training_applications.findMany({
    where: { opportunity_id: opportunityId, status: 'approved' },
    select: { id: true },
  });
  if (!apps.length) {
    return { results: [], missingTemplate: [], skipped: 'NO_APPROVED_APPLICATIONS', summary: { total: 0, ready: 0, generated: 0, alreadyGenerated: 0, missingData: 0, failed: 0 } };
  }
  return generateForApplications(user, apps.map((row) => row.id), options);
}


async function attachTaskProgressToReportRows(list) {
  const apps = (list || [])
    .filter((row) => row.applicationId && row.opportunityId)
    .map((row) => ({
      id: row.applicationId,
      opportunity_id: row.opportunityId,
      student_id: row.studentId,
      status: row.applicationStatus || 'approved',
      opportunity_status: row.opportunityStatus,
    }));
  if (!apps.length) return list || [];
  const opportunitiesById = new Map();
  for (const row of list) {
    if (row.opportunityId) {
      opportunitiesById.set(row.opportunityId, { status: row.opportunityStatus });
    }
  }
  const progressByApp = await taskProgress.calculateTaskProgressForApplications(apps, {
    opportunitiesById,
  });
  return list.map((row) => ({
    ...row,
    task_progress: row.applicationId ? progressByApp.get(row.applicationId) || null : null,
  }));
}

async function listFinalReports(user, query = {}) {
  const scoped = access.assertCanViewReports(user, query.university_id);
  const universityId = scoped.universityId || query.university_id;
  if (!universityId && !access.isSuperAdmin(user) && !scoped.instructor && !query.opportunity_id) {
    throw new ApiError(400, 'يرجى تحديد الجامعة', null, 'UNIVERSITY_REQUIRED');
  }
  const where = { is_current: true };
  if (universityId) where.university_id = universityId;
  if (query.opportunity_id) where.opportunity_id = query.opportunity_id;
  if (query.final_status) where.final_status = query.final_status;
  if (query.from || query.to) {
    where.generated_at = {};
    if (query.from) where.generated_at.gte = new Date(query.from);
    if (query.to) where.generated_at.lte = new Date(query.to);
  }
  if (scoped.instructor && user.userId) {
    where.field_training_opportunities = { assigned_instructor_id: user.userId };
  }
  Object.assign(where, require('./fieldTraining.supervisorScope').evaluationSupervisorWhere(user));

  const studentFilter = {};
  if (query.student_name) studentFilter.full_name = { contains: query.student_name, mode: 'insensitive' };
  if (query.university_number) studentFilter.university_student_number = { contains: query.university_number, mode: 'insensitive' };
  if (Object.keys(studentFilter).length) where.student = studentFilter;

  if (query.semester || query.academic_year) {
    /* filtered in memory after fetch of opportunity dates — keep SQL lean */
  }

  const generated = query.generated;
  const rows = await prisma.field_training_final_evaluations.findMany({
    where,
    include: {
      student: { select: { id: true, full_name: true, university_student_number: true } },
      universities: { select: { id: true, name: true, short_name: true } },
      field_training_opportunities: {
        select: {
          id: true,
          title: true,
          start_date: true,
          end_date: true,
          assigned_instructor_id: true,
          status: true,
        },
      },
      field_training_applications: { select: { id: true, completed_training_hours: true, status: true, academic_supervisor_name: true } },
    },
    orderBy: { generated_at: 'desc' },
    take: 2000,
  });

  let list = rows.map(mapEvaluationListRow);
  if (query.academic_year) {
    list = list.filter((row) => academicPeriod(row.trainingStart).academicYear === query.academic_year);
  }
  if (query.semester) {
    list = list.filter((row) => academicPeriod(row.trainingStart).semester === query.semester);
  }
  if (generated === 'no') {
    const appWhere = { status: 'approved', ...require('./fieldTraining.supervisorScope').applicationSupervisorWhere(user) };
    if (universityId) {
      const universityStudents = await prisma.users.findMany({
        where: { primary_university_id: universityId },
        select: { id: true },
      });
      appWhere.student_id = { in: universityStudents.map((row) => row.id) };
    }
    if (query.opportunity_id) appWhere.opportunity_id = query.opportunity_id;
    const apps = await prisma.field_training_applications.findMany({
      where: appWhere,
      include: {
        field_training_opportunities: {
          select: { id: true, title: true, start_date: true, end_date: true, university_id: true, status: true },
        },
      },
      take: 2000,
    });
    const studentIds = [...new Set(apps.map((a) => a.student_id))];
    const students = await prisma.users.findMany({
      where: { id: { in: studentIds } },
      select: { id: true, full_name: true, university_student_number: true },
    });
    const studentMap = new Map(students.map((s) => [s.id, s]));
    const have = new Set(rows.map((r) => r.application_id));
    list = apps
      .filter((a) => !have.has(a.id))
      .map((a) => ({
        id: null,
        applicationId: a.id,
        studentId: a.student_id,
        studentName: studentMap.get(a.student_id)?.full_name,
        universityNumber: studentMap.get(a.student_id)?.university_student_number || '',
        opportunityId: a.opportunity_id,
        opportunityTitle: a.field_training_opportunities?.title,
        trainingStart: a.field_training_opportunities?.start_date,
        trainingEnd: a.field_training_opportunities?.end_date,
        reportStatus: 'not_generated',
        finalStatus: null,
        hasPdf: false,
        applicationStatus: a.status,
        opportunityStatus: a.field_training_opportunities?.status,
      }));
  } else if (generated === 'yes') {
    list = list.filter((row) => row.hasPdf);
  }

  list = await attachTaskProgressToReportRows(list);
  const unnamed = list.filter((row) => !row.academicSupervisorName && row.applicationId);
  if (unnamed.length) {
    const assignments = await require('./fieldTraining.supervisorScope').loadAssignmentsByApplicationIds(
      unnamed.map((row) => row.applicationId)
    );
    list = list.map((row) =>
      row.academicSupervisorName
        ? row
        : { ...row, academicSupervisorName: assignments.get(row.applicationId)?.supervisor_name || '' }
    );
  }

  return {
    reports: list,
    capabilities: {
      canGenerate: !access.isReviewer(user),
      canRegenerate: !access.isReviewer(user) && (access.isSuperAdmin(user) || access.isUniversityAdmin(user) || access.isInstructor(user)),
      readOnly: access.isReviewer(user),
      canBulkZip: true,
      canManageTemplates: access.isSuperAdmin(user) || access.isUniversityAdmin(user),
    },
  };
}

async function getEvaluation(user, evaluationId) {
  const row = await prisma.field_training_final_evaluations.findUnique({
    where: { id: evaluationId },
    include: {
      student: { select: { id: true, full_name: true, university_student_number: true } },
      field_training_opportunities: true,
      template: { select: { id: true, version: true, original_file_id: true } },
    },
  });
  if (!row) throw new ApiError(404, 'Evaluation not found');
  access.assertCanDownloadEvaluation(user, row);
  await require('./fieldTraining.supervisorScope').assertReviewerCanAccessApplication(user, {
    id: row.application_id,
  });
  if (access.isInstructor(user) && !access.isUniversityAdmin(user) && !access.isSuperAdmin(user) && !access.isReviewer(user)) {
    if (!ftAccess.isAssignedInstructor(user, row.field_training_opportunities)) {
      throw new ApiError(403, access.MSG.instructorUnassigned, null, 'FIELD_TRAINING_FORBIDDEN');
    }
  }
  return row;
}

async function downloadPdf(user, evaluationId) {
  return downloadReport(user, evaluationId);
}

async function downloadReport(user, evaluationId) {
  const row = await getEvaluation(user, evaluationId);
  if (!row.filled_docx_file_id) throw new ApiError(404, 'Report file not found', null, 'REPORT_FILE_MISSING');
  const recordedSourceFileId = sourceTemplateFileIdOf(row);
  const verifiedFidelityArtifact = hasVerifiedFidelityArtifact(row, row.template);
  if (!verifiedFidelityArtifact) {
    throw new ApiError(
      409,
      'هذا التقرير قديم أو لم يجتز فحص مطابقة قالب الجامعة الرسمي. يجب إعادة إصداره من القالب الحالي.',
      {
        templateId: row.template_id,
        templateVersion: row.template_version,
        sourceTemplateFileId: recordedSourceFileId,
      },
      'EVALUATION_ARTIFACT_FIDELITY_UNVERIFIED'
    );
  }
  if (
    recordedSourceFileId &&
    row.template?.original_file_id &&
    String(recordedSourceFileId) !== String(row.template.original_file_id)
  ) {
    throw new ApiError(
      409,
      'تعذر التحقق من أن التقرير ناتج عن نسخة القالب الرسمية المسجلة.',
      {
        templateId: row.template_id,
        templateVersion: row.template_version,
        sourceTemplateFileId: recordedSourceFileId,
      },
      'EVALUATION_ARTIFACT_TEMPLATE_MISMATCH'
    );
  }
  const { file, buffer } = await loadFileBuffer(row.filled_docx_file_id);
  if (sha256Buffer(buffer) !== row.score_evidence_json.filledDocxSha256) {
    throw new ApiError(
      409,
      'تعذر التحقق من سلامة ملف التقرير الرسمي المخزن.',
      { evaluationId: row.id },
      'EVALUATION_ARTIFACT_HASH_MISMATCH'
    );
  }
  const snapshot = row.score_evidence_json?.templatePayload || {};
  const snapshotNumber = row.score_evidence_json?.templatePayload?.student_number;
  const filename = buildEvaluationDocxFilename({
    studentName: snapshot.student_name || row.student?.full_name,
    universityNumber: row.student?.university_student_number || snapshotNumber,
    student: row.student,
  });
  if (!filename) {
    throw new ApiError(
      422,
      'لا يمكن تنزيل التقرير: الرقم الجامعي أو اسم الطالب غير صالح لاسم الملف.',
      null,
      STUDENT_NUMBER_UNRESOLVED_CODE
    );
  }
  return {
    buffer,
    filename,
    mimeType: file.mime_type || DOCX_MIME,
    templateId: row.template_id,
    templateVersion: row.template_version,
    sourceTemplateFileId: recordedSourceFileId || row.template?.original_file_id || null,
  };
}

async function updateComments(user, evaluationId, comments) {
  const row = await getEvaluation(user, evaluationId);
  if (access.isReviewer(user)) throw new ApiError(403, access.MSG.readOnly, null, 'REPORT_READ_ONLY');
  access.assertCanGenerate(user, row.field_training_opportunities);
  const updated = await prisma.field_training_final_evaluations.update({
    where: { id: evaluationId },
    data: {
      general_comments: comments,
      comments_edited_by_id: user.userId,
      comments_edited_at: new Date(),
      updated_at: new Date(),
    },
  });
  return { evaluation: updated };
}

async function bulkZip(user, { evaluationIds = [], applicationIds = [], query = {} }) {
  access.assertCanBulkZip(user, query.university_id);
  let rows = [];
  if (evaluationIds.length) {
    rows = await prisma.field_training_final_evaluations.findMany({
      where: { id: { in: evaluationIds }, is_current: true },
      include: {
        student: { select: { id: true, full_name: true, university_student_number: true } },
        universities: { select: { name: true, short_name: true } },
        field_training_opportunities: { select: { id: true, title: true, start_date: true, assigned_instructor_id: true } },
        field_training_applications: { select: { academic_supervisor_name: true } },
      },
    });
    if (rows.length !== evaluationIds.length) {
      const found = new Set(rows.map((r) => r.id));
      const missingRequested = evaluationIds.filter((id) => !found.has(id));
      if (missingRequested.length) {
        /* continue; reported as missing */
      }
    }
  } else if (applicationIds.length) {
    rows = await prisma.field_training_final_evaluations.findMany({
      where: { application_id: { in: applicationIds }, is_current: true },
      include: {
        student: { select: { id: true, full_name: true, university_student_number: true } },
        universities: { select: { name: true, short_name: true } },
        field_training_opportunities: { select: { id: true, title: true, start_date: true, assigned_instructor_id: true } },
        field_training_applications: { select: { academic_supervisor_name: true } },
      },
    });
  } else {
    const listed = await listFinalReports(user, { ...query, generated: 'yes' });
    const ids = listed.reports.filter((r) => r.id && r.hasPdf).map((r) => r.id);
    return bulkZip(user, { evaluationIds: ids, query });
  }

  let assignedIds = null;
  if (access.isInstructor(user) && !access.isUniversityAdmin(user) && !access.isSuperAdmin(user) && !access.isReviewer(user)) {
    const assigned = await prisma.field_training_opportunities.findMany({
      where: { assigned_instructor_id: user.userId },
      select: { id: true },
    });
    assignedIds = new Set(assigned.map((o) => o.id));
  }
  const authorized = access.filterEvaluationsForZip(user, rows, { assignedOpportunityIds: assignedIds });
  if (rows.length && authorized.length !== rows.length) {
    throw new ApiError(403, access.MSG.crossUniversity, null, 'FIELD_TRAINING_UNIVERSITY_FORBIDDEN');
  }
  if (!authorized.length && (evaluationIds.length || applicationIds.length)) {
    throw new ApiError(403, access.MSG.forbidden, null, 'FIELD_TRAINING_FORBIDDEN');
  }

  const selected = authorized;
  const missing = selected.filter((row) => !hasVerifiedFidelityArtifact(row));
  const withFiles = selected.filter((row) => hasVerifiedFidelityArtifact(row));
  if (!withFiles.length) {
    throw new ApiError(
      404,
      'لا توجد تقارير تقييم جاهزة للتنزيل.',
      { totalStudents: selected.length, generatedReports: 0, missingReports: missing.length || selected.length },
      'NO_GENERATED_REPORTS'
    );
  }
  const provider = getProvider();
  const files = await prisma.files.findMany({
    where: { id: { in: withFiles.map((r) => r.filled_docx_file_id) }, deleted_at: null },
    select: { id: true, storage_key: true },
  });
  const fileById = new Map(files.map((f) => [f.id, f]));

  const CHUNK = 15;
  const zipEntries = [];
  const failed = [];
  for (let i = 0; i < withFiles.length; i += CHUNK) {
    const chunk = withFiles.slice(i, i + CHUNK);
    const buffers = await Promise.all(
      chunk.map(async (row) => {
        const file = fileById.get(row.filled_docx_file_id);
        if (!file) return { row, buffer: null };
        try {
          const buffer = await provider.getObjectBuffer(file.storage_key);
          if (sha256Buffer(buffer) !== row.score_evidence_json?.filledDocxSha256) {
            return { row, buffer: null };
          }
          return { row, buffer };
        } catch {
          return { row, buffer: null };
        }
      })
    );
    for (const item of buffers) {
      if (!item.buffer) failed.push(item.row);
      else {
        const snapshot = item.row.score_evidence_json?.templatePayload || {};
        zipEntries.push({
          universityName: item.row.universities?.name || item.row.universities?.short_name,
          academicSupervisorName:
            item.row.field_training_applications?.academic_supervisor_name ||
            item.row.score_evidence_json?.academic_supervisor_name ||
            '',
          eligibilityStatus: item.row.eligibility_status,
          studentName: snapshot.student_name || item.row.student?.full_name,
          universityNumber:
            snapshot.student_number || item.row.student?.university_student_number,
          filename: buildEvaluationDocxFilename({
            studentName: snapshot.student_name || item.row.student?.full_name,
            universityNumber:
              snapshot.student_number || item.row.student?.university_student_number,
            student: item.row.student,
          }),
          buffer: item.buffer,
        });
      }
    }
  }

  const built = await zipUtil.buildReportsZip(zipEntries, { officialFolders: true, mixedFolders: false });
  const first = authorized[0];
  const filename = zipUtil.buildZipFilename({
    universityName: first?.universities?.name || first?.universities?.short_name,
    academicYear: query.academic_year || academicPeriod(first?.field_training_opportunities?.start_date).academicYear,
  });
  await audit(user, 'FT_EVAL_BULK_ZIP_DOWNLOADED', 'field_training_final_evaluation', null, {
    universityId: first?.university_id || user.universityId,
    meta: { selected: selected.length, included: built.included.length, missing: missing.length, failed: failed.length + built.failed.length },
  });
  return {
    buffer: built.buffer,
    filename,
    summary: {
      selected: selected.length,
      included: built.included.length,
      missing: missing.length,
      failed: failed.length + built.failed.length,
      missingIds: missing.map((r) => r.id),
      failedIds: failed.map((r) => r.id),
    },
  };
}

async function getOpportunityReportReadiness(user, opportunityId) {
  const opportunity = await prisma.field_training_opportunities.findUnique({
    where: { id: opportunityId },
    include: {
      universities: { select: { id: true, name: true, name_en: true, short_name: true } },
      field_training_opportunity_eligibility: {
        where: { is_active: true },
        select: {
          university_id: true,
          universities: { select: { id: true, name: true, name_en: true, short_name: true } },
        },
        take: 8,
      },
    },
  });
  if (!opportunity) throw new ApiError(404, 'Opportunity not found');
  const universityId = resolveOpportunityUniversityId(opportunity, user);
  access.assertCanViewReports(user, universityId);
  await ftAccess.assertAdminOpportunityAccess(user, opportunity);

  const resolved = await resolveTemplate({ ...opportunity, university_id: universityId });
  const mutahV11 = assertMutahOfficialTemplateV11({
    isMutah: await universityIsMutah(universityId),
    template: resolved.template,
  });
  let templatePreflight = null;
  if (!mutahV11.ok) {
    templatePreflight = {
      ok: false,
      issues: [
        {
          code: MUTAH_OFFICIAL_TEMPLATE_V11_NOT_AVAILABLE,
          messageAr: 'قالب تقييم مؤتة الرسمي (الإصدار 11) غير متوفر. لا يمكن إصدار التقرير من قالب بديل.',
        },
      ],
    };
  } else if (resolved.template?.original_file_id) {
    try {
      const { buffer } = await loadFileBuffer(resolved.template.original_file_id);
      templatePreflight = await preflightEvaluationTemplate(buffer, { requireStamp: true, requireSignature: true });
    } catch (err) {
      templatePreflight = {
        ok: false,
        issues: [{ code: err?.code || 'TEMPLATE_UNREADABLE', messageAr: err?.message || 'تعذر قراءة القالب.' }],
      };
    }
  } else {
    templatePreflight = {
      ok: false,
      issues: [
        {
          code: TEMPLATE_MISSING_CODE,
          messageAr: 'لا يوجد قالب تقييم معتمد لهذه الجامعة/الفرصة.',
        },
      ],
    };
  }
  const templateReadiness = await readinessAggregate.buildTemplateGenerationReadiness({
    template: resolved.template,
    templatePreflight,
    loadFileBuffer,
  });

  const apps = await prisma.field_training_applications.findMany({
    where: { opportunity_id: opportunityId, status: 'approved' },
    select: {
      id: true,
      student_id: true,
      training_status: true,
      completion_eligibility_status: true,
    },
  });
  const { byId } = await loadBatchContext(apps.map((row) => row.id));
  const skippedAppIds = apps.filter((app) => !byId.get(app.id)).map((app) => app.id);
  const existing = await prisma.field_training_final_evaluations.findMany({
    where: { application_id: { in: apps.map((row) => row.id) }, is_current: true },
    select: {
      application_id: true,
      pdf_file_id: true,
      filled_docx_file_id: true,
      eligibility_status: true,
      final_status: true,
      template_id: true,
      template_version: true,
      source_template_file_id: true,
      score_evidence_json: true,
    },
  });
  const existingByApp = new Map(existing.map((row) => [row.application_id, row]));

  const students = [];
  const excludedOfficial = [];
  for (const app of apps) {
    const ctx = byId.get(app.id);
    if (!ctx) continue;
    if (ctx.officialReportExcluded?.excluded) {
      excludedOfficial.push({
        applicationId: app.id,
        studentName: ctx.student?.full_name || ctx.student?.name,
        code: ctx.officialReportExcluded.code,
        reason: ctx.officialReportExcluded.reason,
      });
      continue;
    }
    const policy = { ...ctx.policy };
    if (policy.requiredTrainingHours == null) policy.requiredTrainingHours = ctx.scoringInput.requiredHours;
    const calculated = qualification.qualifyLoadedContext(ctx);
    const official = buildOfficialComment(ctx, calculated);
    const evaluationDate = new Date();
    const payload = buildFillFields(ctx, {
      ...calculated,
      eligibilityStatus: official.eligibilityStatus,
      eligibilityReasons: official.reasons.codes,
      eligibilityReasonLabels: official.reasons.labelsAr,
      generalComments: official.comment,
      autoComment: official.comment,
      evaluationDate,
      fieldSupervisorDate: evaluationDate,
      academicSupervisorDate: evaluationDate,
    }, resolved.template);
    const missing = missingFieldEntries(payload);
    const generatedRow = existingByApp.get(app.id);
    const artifactMatchesCurrentTemplate = hasVerifiedFidelityArtifact(
      generatedRow,
      resolved.template
    );
    const readinessInfo = readinessMod.classifyEvaluationReadiness({
      missingFieldEntries: missing,
      criterionEvidence: calculated.criterionEvidence,
      generated: artifactMatchesCurrentTemplate,
      usesManualRating: calculated.usesManualRating,
      eligibilityStatus: official.eligibilityStatus,
    });
    const bulkAnalysis = bulkRatingMod.analyzeStudentBulkGaps({
      calculated,
      eligibilityStatus: official.eligibilityStatus,
      studentName: payload.student_name,
      universityNumber: payload.student_number,
      applicationId: app.id,
    });
    students.push({
      applicationId: app.id,
      studentId: ctx.application.student_id,
      studentName: payload.student_name,
      universityNumber: payload.student_number,
      academicSupervisorName: payload.academic_supervisor_name,
      eligibilityStatus: official.eligibilityStatus,
      readiness: readinessInfo.readiness,
      readinessCategory: readinessInfo.readinessCategory,
      missingFields: missing.map((row) => row.code),
      missingFieldDetails: missing,
      staticMissingFields: readinessInfo.staticMissing,
      professionalMissingFields: readinessInfo.professionalMissing,
      missingProfessionalCriteria: bulkAnalysis.missingProfessionalCriteria,
      missingBulkCriteria: bulkAnalysis.missingProfessionalCriteria,
      ratingsToApply: bulkAnalysis.ratingsToApply,
      eligibleForBulk: bulkAnalysis.eligibleForBulk,
      bulkEligibleForApproval: bulkAnalysis.eligibleForBulk,
      automaticallyDerivedCriteria: bulkAnalysis.automaticallyDerived,
      criteriaComplete: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(
        (index) => calculated[`criterion${index}Score`] != null
      ).length,
      professionalTotal: calculated.professionalTotal,
      criterionEvidence: Object.fromEntries(
        Object.entries(calculated.criterionEvidence || {}).map(([key]) => [
          key,
          readinessMod.explainCriterionEvidence(key, calculated.criterionEvidence),
        ])
      ),
      usesManualRating: calculated.usesManualRating,
      generated: artifactMatchesCurrentTemplate,
      artifactMatchesCurrentTemplate,
      generatedArtifactStatus: !generatedRow?.filled_docx_file_id
        ? 'NOT_GENERATED'
        : artifactMatchesCurrentTemplate
          ? 'CURRENT_TEMPLATE'
          : 'OUTDATED_TEMPLATE',
      generatedTemplateId: generatedRow?.template_id || null,
      generatedTemplateVersion: generatedRow?.template_version || null,
      generationFailed: Boolean(generatedRow && !generatedRow.filled_docx_file_id),
      currentValue: payload,
    });
  }

  const ready = students.filter((row) => row.readiness === READY_STATUS || row.readinessCategory === GENERATED_STATUS);
  const missingData = students.filter((row) => row.readiness === MISSING_REQUIRED_DATA);
  const readyAutomatic = students.filter((row) => row.readinessCategory === READY_AUTOMATIC);
  const readyWithManual = students.filter((row) => row.readinessCategory === READY_WITH_MANUAL_RATING);
  const missingStatic = students.filter((row) => row.readinessCategory === MISSING_STATIC_DATA);
  const missingProfessional = students.filter((row) => row.readinessCategory === MISSING_PROFESSIONAL_EVIDENCE);
  const eligible = students.filter((row) => row.eligibilityStatus === 'ELIGIBLE');
  const notEligible = students.filter((row) => row.eligibilityStatus !== 'ELIGIBLE');
  const generated = students.filter((row) => row.generated);
  const notGenerated = students.filter((row) => !row.generated);
  const generationFailed = students.filter((row) => row.generationFailed);
  const outdatedArtifacts = students.filter(
    (row) => row.generatedArtifactStatus === 'OUTDATED_TEMPLATE'
  );
  const population = readinessAggregate.buildPopulationSummary(apps, students, skippedAppIds);
  population.excluded.officialReportPopulation = excludedOfficial.length;
  population.excludedOfficial = excludedOfficial;
  const generation = readinessAggregate.computeGenerationCounts(
    students,
    templateReadiness.templateGenerationReady
  );
  const bulkSummary = bulkRatingMod.summarizeBulkPreview(students);

  return {
    opportunityId,
    universityName: resolveOpportunityUniversityName(opportunity),
    template: mapTemplateRow(resolved.template),
    templatePreflight,
    templateReadiness,
    documentRenderer: getOfficialDocumentRendererStatus(),
    templateFidelityStatus: templateReadiness.templateGenerationReady ? 'PASS' : 'BLOCKED',
    officialOutputFormat: 'docx',
    docxGenerationReady: templateReadiness.docxGenerationReady,
    pdfGenerationReady: templateReadiness.pdfGenerationReady,
    population,
    eligibility: {
      eligible: population.eligible,
      notEligible: population.notEligible,
      pending: population.eligibilityPending,
      excluded: population.excluded,
    },
    professionalEvaluation: generation.professionalEvaluation,
    studentData: {
      complete: generation.dataReady,
      missing: missingData.length,
    },
    generation: {
      dataReady: generation.dataReady,
      finalReady: generation.finalReady,
      generated: generation.generated,
      failed: generation.failed,
    },
    counts: {
      totalStudents: population.totalApplicationsConsidered,
      evaluatedPopulation: population.evaluatedPopulation,
      dataReady: generation.dataReady,
      ready: generation.finalReady,
      finalReady: generation.finalReady,
      missingData: missingData.length,
      readyAutomatic: readyAutomatic.length,
      readyWithManualRating: readyWithManual.length,
      missingStaticData: missingStatic.length,
      missingProfessionalEvidence: missingProfessional.length,
      needsAuthorizedRating: generation.professionalEvaluation.needsAuthorizedRating,
      missingCriteriaCount: generation.professionalEvaluation.missingCriteriaCount,
      eligible: population.eligible,
      notEligible: population.notEligible,
      eligibilityPending: population.eligibilityPending,
      generated: generated.length,
      notGenerated: notGenerated.length,
      generationFailed: generationFailed.length,
      outdatedArtifacts: outdatedArtifacts.length,
    },
    manualRatingStudents: students
      .filter((row) => bulkRatingMod.rowEligibleForBulk(row) || row.readinessCategory === MISSING_PROFESSIONAL_EVIDENCE)
      .map((row) => ({
        applicationId: row.applicationId,
        studentName: row.studentName,
        universityNumber: row.universityNumber,
        eligibilityStatus: row.eligibilityStatus,
        missingProfessionalCriteria: row.missingBulkCriteria?.length
          ? row.missingBulkCriteria
          : row.missingProfessionalCriteria,
        missingFieldDetails: row.missingFieldDetails.filter((field) =>
          String(field.code || field).startsWith('PROFESSIONAL_RATING_')
        ),
      })),
    bulkEligibleRating: {
      summary: bulkSummary,
      students: students
        .filter((row) => bulkRatingMod.rowEligibleForBulk(row))
        .map((row) => ({
          applicationId: row.applicationId,
          studentName: row.studentName,
          universityNumber: row.universityNumber,
          missingCriteria: row.missingBulkCriteria,
          ratingsToApply: bulkRatingMod.rowBulkRatingsToApply(row),
        })),
    },
    missingStudents: missingData.map((row) => ({
      applicationId: row.applicationId,
      studentName: row.studentName,
      universityNumber: row.universityNumber,
      missingFields: row.missingFieldDetails,
    })),
    students,
    capabilities: {
      canGenerate: !access.isReviewer(user),
      canCompleteMissingRatings: !access.isReviewer(user),
      canApplyBulkEligibleRatings: !access.isReviewer(user),
      readOnly: access.isReviewer(user),
    },
  };
}

async function syncAcademicSupervisorsFromImports(user, opportunityId) {
  const opportunity = await prisma.field_training_opportunities.findUnique({
    where: { id: opportunityId },
    include: {
      field_training_opportunity_eligibility: { where: { is_active: true }, select: { university_id: true } },
    },
  });
  if (!opportunity) throw new ApiError(404, 'Opportunity not found');
  await ftAccess.assertManageOpportunityAccess(user, opportunity);

  const apps = await prisma.field_training_applications.findMany({
    where: { opportunity_id: opportunityId, status: 'approved' },
    select: { id: true, student_id: true, academic_supervisor_name: true },
  });
  const students = await ftRepo.findStudentProfilesByIds(apps.map((a) => a.student_id));
  const studentById = new Map(students.map((s) => [s.id, s]));
  const assignments = await supervisorScope.loadAssignmentsByApplicationIds(apps.map((a) => a.id));
  const batches = await prisma.field_training_supervisor_import_batches.findMany({
    where: { opportunity_id: opportunityId, status: 'applied' },
    select: { id: true, preview_json: true },
    orderBy: { created_at: 'desc' },
  });
  const importIndex = academicSupervisorResolve.buildImportSupervisorIndex(batches);

  const recovered = [];
  const stillMissing = [];
  for (const app of apps) {
    if (app.academic_supervisor_name?.trim()) continue;
    const resolved = academicSupervisorResolve.resolveAcademicSupervisorName({
      application: app,
      student: studentById.get(app.student_id),
      assignment: assignments.get(app.id),
      importIndex,
    });
    if (!resolved.name) {
      stillMissing.push({
        applicationId: app.id,
        studentName: studentById.get(app.student_id)?.full_name,
        universityNumber: academicSupervisorResolve.normalizeUniversityNumber(studentById.get(app.student_id)),
        code: resolved.code || 'ACADEMIC_SUPERVISOR_MISSING',
      });
      continue;
    }
    await prisma.field_training_applications.update({
      where: { id: app.id },
      data: {
        academic_supervisor_name: resolved.name,
        academic_supervisor_normalized: supervisorNames.normalizeSupervisorKey(resolved.name),
        updated_at: new Date(),
      },
    });
    recovered.push({
      applicationId: app.id,
      studentName: studentById.get(app.student_id)?.full_name,
      universityNumber: academicSupervisorResolve.normalizeUniversityNumber(studentById.get(app.student_id)),
      supervisorName: resolved.name,
      source: resolved.source,
    });
  }

  if (recovered.length) {
    await audit(user, 'FT_EVAL_ACADEMIC_SUPERVISOR_SYNC', 'field_training_opportunity', opportunityId, {
      universityId: opportunity.university_id,
      opportunityId,
      meta: { recoveredCount: recovered.length, stillMissingCount: stillMissing.length },
    });
  }

  return { recovered, stillMissing, recoveredCount: recovered.length, stillMissingCount: stillMissing.length };
}

async function resolveMissingEvaluationDataForOpportunity(user, opportunityId, { applyBulk = true } = {}) {
  const supervisorSync = await syncAcademicSupervisorsFromImports(user, opportunityId);
  let bulkResult = null;
  if (applyBulk) {
    bulkResult = await applyBulkEligibleProfessionalRatings(user, opportunityId, {
      confirmed: true,
      reason: BULK_RATING_REASON_AR,
    });
  }
  const readiness = await getOpportunityReportReadiness(user, opportunityId);
  return {
    supervisorSync,
    bulkResult,
    readiness,
  };
}

async function zipOpportunityReports(user, opportunityId) {
  const opportunity = await prisma.field_training_opportunities.findUnique({
    where: { id: opportunityId },
    include: {
      universities: { select: { name: true, short_name: true } },
      field_training_opportunity_eligibility: {
        where: { is_active: true },
        select: {
          university_id: true,
          universities: { select: { name: true, short_name: true } },
        },
        take: 8,
      },
    },
  });
  if (!opportunity) throw new ApiError(404, 'Opportunity not found');
  access.assertCanBulkZip(user, opportunity.university_id);
  await ftAccess.assertAdminOpportunityAccess(user, opportunity);
  const excelBatch = await prisma.field_training_supervisor_import_batches.findFirst({
    where: { opportunity_id: opportunityId, status: 'applied' },
    select: { preview_json: true },
    orderBy: { created_at: 'desc' },
  });
  const excelRows = mutahExcelDelivery.excelRowsFromImportPreview(excelBatch?.preview_json || {});
  const apps = await prisma.field_training_applications.findMany({
    where: { opportunity_id: opportunityId, status: 'approved' },
    select: { id: true, student_id: true },
  });

  let applicationIds = apps.map((row) => row.id);
  if (excelRows.length) {
    const studentIds = [...new Set(apps.map((app) => app.student_id).filter(Boolean))];
    const students = studentIds.length
      ? await prisma.users.findMany({
          where: { id: { in: studentIds } },
          select: {
            id: true,
            full_name: true,
            email: true,
            university_student_number: true,
            primary_university_id: true,
          },
        })
      : [];
    const studentById = new Map(students.map((row) => [row.id, row]));
    const officialApps = [];
    for (const app of apps) {
      const student = studentById.get(app.student_id) || null;
      const exclusion = officialPopulation.classifyOfficialReportExclusion({ student, opportunity });
      if (exclusion.excluded) continue;
      officialApps.push({
        ...app,
        student,
        users: student,
      });
    }
    const { matched } = mutahExcelDelivery.matchExcelRowsToApplications(excelRows, officialApps);
    applicationIds = matched.map((row) => row.applicationId);
  }

  const result = await bulkZip(user, {
    applicationIds,
    query: {
      university_id: resolveOpportunityUniversityId(opportunity, user),
      opportunity_id: opportunityId,
    },
  });
  result.filename = zipUtil.buildZipFilename({
    universityName: resolveOpportunityUniversityName(opportunity),
    academicYear: academicPeriod(opportunity.start_date).academicYear,
  });
  const expectedCount = excelRows.length || apps.length;
  result.summary.totalStudents = expectedCount;
  result.summary.excelStudents = excelRows.length || null;
  result.summary.generatedReports = result.summary.included;
  result.summary.missingReports = Math.max(0, expectedCount - result.summary.included);
  return result;
}

async function previewApplicationReportPdf(user, applicationId) {
  const preview = await previewApplicationPayload(user, applicationId);
  const context = (await loadBatchContext([applicationId])).byId.get(applicationId);
  const opportunity = context?.opportunity;
  const resolved = await resolveTemplate({
    ...opportunity,
    university_id: resolveEvalUniversityId(context, user),
  });
  throwIfMutahTemplateNotV11(
    await universityIsMutah(resolveEvalUniversityId(context, user)),
    resolved.template
  );
  if (!resolved.template) {
    throw new ApiError(409, 'لا يوجد قالب تقييم معتمد لهذه الجامعة/الفرصة', null, TEMPLATE_MISSING_CODE);
  }

  const current = await prisma.field_training_final_evaluations.findFirst({
    where: { application_id: applicationId, is_current: true },
    select: {
      id: true,
      filled_docx_file_id: true,
      template_id: true,
      template_version: true,
      source_template_file_id: true,
      score_evidence_json: true,
    },
  });

  if (current?.filled_docx_file_id) {
    const sourceTemplateFileId = sourceTemplateFileIdOf(current);
    const matchesCurrentTemplate = Boolean(
      String(current.template_id || '') === String(resolved.template.id || '') &&
        Number(current.template_version) === Number(resolved.template.version) &&
        String(sourceTemplateFileId || '') ===
          String(resolved.template.original_file_id || '')
    );
    if (!matchesCurrentTemplate) {
      throw new ApiError(
        409,
        'التقرير المخزن لا يطابق نسخة القالب المعينة حالياً. يجب إعادة إصدار التقرير قبل المعاينة.',
        {
          evaluationId: current.id,
          storedTemplateId: current.template_id,
          storedTemplateVersion: current.template_version,
          storedSourceTemplateFileId: sourceTemplateFileId,
          assignedTemplateId: resolved.template.id,
          assignedTemplateVersion: resolved.template.version,
          assignedSourceTemplateFileId: resolved.template.original_file_id,
        },
        'EVALUATION_ARTIFACT_TEMPLATE_MISMATCH'
      );
    }
    if (!hasVerifiedFidelityArtifact(current, resolved.template)) {
      throw new ApiError(
        409,
        'هذا التقرير قديم أو لم يجتز فحص مطابقة قالب الجامعة الرسمي. يجب إعادة إصداره قبل المعاينة.',
        { evaluationId: current.id },
        'EVALUATION_ARTIFACT_FIDELITY_UNVERIFIED'
      );
    }
    return {
      ...preview,
      previewMode: 'docx',
      pdfBase64: null,
      downloadAvailable: true,
      officialOutputFormat: 'docx',
      evaluationId: current.id,
      templateId: resolved.template.id,
      templateVersion: resolved.template.version,
      sourceTemplateFileId: sourceTemplateFileId || resolved.template.original_file_id,
      pageCount: Number(current.score_evidence_json?.generatedPageCount) || 2,
      artifactSource: 'stored_verified_docx',
      messageAr: 'التقرير الرسمي هو ملف Word. استخدم تنزيل ملف Word.',
    };
  }

  if (preview.missingFields?.length) {
    return { ...preview, previewMode: 'payload', pdfBase64: null, downloadAvailable: false };
  }
  return {
    ...preview,
    previewMode: 'not_generated',
    code: 'EVALUATION_ARTIFACT_NOT_GENERATED',
    messageAr: 'يجب إصدار التقرير الرسمي أولاً، ثم يمكن تنزيل ملف Word المخزن.',
    pdfBase64: null,
    downloadAvailable: false,
    officialOutputFormat: 'docx',
    templateId: resolved.template.id,
    templateVersion: resolved.template.version,
    sourceTemplateFileId: resolved.template.original_file_id,
  };
}

async function saveOpportunityReportDefaults(user, opportunityId, body = {}) {
  const opportunity = await prisma.field_training_opportunities.findUnique({ where: { id: opportunityId } });
  if (!opportunity) throw new ApiError(404, 'Opportunity not found');
  access.assertCanGenerate(user, opportunity);
  await ftAccess.assertManageOpportunityAccess(user, opportunity);
  const current = opportunity.host_organization && typeof opportunity.host_organization === 'object' ? opportunity.host_organization : {};
  const next = {
    ...current,
    department: body.department != null ? String(body.department).trim() : current.department,
    email: body.email != null ? String(body.email).trim() : current.email,
    phone: body.phone != null ? String(body.phone).trim() : current.phone,
    fax: body.fax != null ? String(body.fax).trim() : current.fax,
    address: body.address != null ? String(body.address).trim() : current.address,
    field_supervisor_name:
      body.field_supervisor_name != null ? String(body.field_supervisor_name).trim() : current.field_supervisor_name,
    field_supervisor_phone:
      body.field_supervisor_phone != null ? String(body.field_supervisor_phone).trim() : current.field_supervisor_phone,
    field_supervisor_email:
      body.field_supervisor_email != null ? String(body.field_supervisor_email).trim() : current.field_supervisor_email,
    contact_person: body.contact_person != null ? String(body.contact_person).trim() : current.contact_person,
    semester: body.semester != null ? String(body.semester).trim() : current.semester,
    academic_year: body.academic_year != null ? String(body.academic_year).trim() : current.academic_year,
    trainingHoursDisplayMode: body.trainingHoursDisplayMode || current.trainingHoursDisplayMode,
    expectedTrainingDays:
      body.expectedTrainingDays != null
        ? Number(body.expectedTrainingDays)
        : current.expectedTrainingDays ?? current.expected_training_days,
  };
  if (body.organization_name != null) {
    await prisma.field_training_opportunities.update({
      where: { id: opportunityId },
      data: {
        organization_name: String(body.organization_name).trim() || opportunity.organization_name,
        host_organization: next,
        updated_at: new Date(),
      },
    });
  } else {
    await prisma.field_training_opportunities.update({
      where: { id: opportunityId },
      data: { host_organization: next, updated_at: new Date() },
    });
  }
  return getOpportunityReportReadiness(user, opportunityId);
}

async function studentOwnPdf(user, applicationId) {
  if (!access.isStudent(user) && !access.isSuperAdmin(user)) {
    throw new ApiError(403, access.MSG.forbidden, null, 'FIELD_TRAINING_FORBIDDEN');
  }
  const row = await prisma.field_training_final_evaluations.findFirst({
    where: { application_id: applicationId, is_current: true },
    include: {
      student: { select: { id: true, full_name: true, university_student_number: true } },
      field_training_opportunities: true,
    },
  });
  if (!row) throw new ApiError(404, 'Evaluation not found');
  if (String(row.student_id) !== String(user.userId) && !access.isSuperAdmin(user)) {
    throw new ApiError(403, access.MSG.studentOwnOnly, null, 'FIELD_TRAINING_FORBIDDEN');
  }
  if (!row.finalized_at || !row.filled_docx_file_id) {
    throw new ApiError(404, 'Report file not found', null, 'REPORT_FILE_MISSING');
  }
  return downloadReport(user, row.id);
}

/**
 * Official Mutah Excel population export:
 * generate/regenerate exactly the Excel student set with soft missing-data policy.
 */
async function exportMutahExcelPopulationReports(
  user,
  opportunityId,
  {
    excelRows,
    regenerate = true,
    regenerationReason = 'MUTAH_EXCEL_98_SOFT_DELIVERY',
  } = {}
) {
  if (!Array.isArray(excelRows) || !excelRows.length) {
    throw new ApiError(400, 'Excel population is required', null, 'EXCEL_POPULATION_REQUIRED');
  }
  const opportunity = await prisma.field_training_opportunities.findUnique({
    where: { id: opportunityId },
    include: {
      universities: { select: { name: true, short_name: true } },
      field_training_opportunity_eligibility: {
        where: { is_active: true },
        select: { university_id: true },
        take: 8,
      },
    },
  });
  if (!opportunity) throw new ApiError(404, 'Opportunity not found');
  access.assertCanGenerate(user, opportunity);
  await ftAccess.assertManageOpportunityAccess(user, opportunity);

  const apps = await prisma.field_training_applications.findMany({
    where: { opportunity_id: opportunityId, status: 'approved' },
  });
  const studentIds = [...new Set(apps.map((app) => app.student_id).filter(Boolean))];
  const students = studentIds.length
    ? await prisma.users.findMany({
        where: { id: { in: studentIds } },
        select: {
          id: true,
          full_name: true,
          email: true,
          university_student_number: true,
          primary_university_id: true,
        },
      })
    : [];
  const studentById = new Map(students.map((row) => [row.id, row]));
  const appsWithStudents = apps.map((app) => ({
    ...app,
    student: studentById.get(app.student_id) || null,
    users: studentById.get(app.student_id) || null,
  }));

  const platformExcluded = [];
  const officialApps = [];
  for (const app of appsWithStudents) {
    const exclusion = officialPopulation.classifyOfficialReportExclusion({
      student: app.student,
      opportunity,
    });
    if (exclusion.excluded) {
      platformExcluded.push({
        applicationId: app.id,
        studentName: app.student?.full_name,
        universityNumber: app.student?.university_student_number,
        ...exclusion,
      });
      continue;
    }
    officialApps.push(app);
  }

  const { matched, unmatched } = mutahExcelDelivery.matchExcelRowsToApplications(excelRows, officialApps);
  const excelOverridesByApplicationId = new Map(
    matched.map((row) => [row.applicationId, row.excel])
  );

  const generation = await generateForApplications(
    user,
    matched.map((row) => row.applicationId),
    {
      regenerate,
      regenerationReason,
      finalize: true,
      mutahSoftDelivery: true,
      excelOverridesByApplicationId,
    }
  );

  const results = [
    ...generation.results.map((row) => ({
      ...row,
      matchStatus: 'MATCHED',
      universityNumber:
        row.universityNumber ||
        excelOverridesByApplicationId.get(row.applicationId)?.universityNumber ||
        null,
      academicSupervisorName:
        row.academicSupervisorName ||
        excelOverridesByApplicationId.get(row.applicationId)?.supervisorName ||
        null,
    })),
    ...unmatched.map((row) => ({
      applicationId: null,
      generated: false,
      matchStatus: 'UNMATCHED',
      code: row.code,
      classification: 'FAILED_TECHNICAL',
      studentName: row.excel.studentName,
      universityNumber: row.excel.universityNumber,
      academicSupervisorName: row.excel.supervisorName,
      error: 'Excel student could not be matched to an LMS application',
    })),
  ];

  const generatedWithMissing = results.filter((row) => row.classification === 'GENERATED_WITH_MISSING_DATA');
  const reusedComplete = results.filter(
    (row) => row.reused && row.classification === 'GENERATED_COMPLETE'
  );

  return {
    opportunityId,
    universityName: resolveOpportunityUniversityName(opportunity) || 'جامعة مؤتة',
    excelStudents: excelRows.length,
    matched: matched.length,
    unmatched: unmatched.length,
    platformExcluded,
    results,
    summary: {
      excelStudents: excelRows.length,
      matched: matched.length,
      unmatched: unmatched.length,
      generatedComplete: results.filter((row) => row.classification === 'GENERATED_COMPLETE').length,
      generatedWithMissingData: generatedWithMissing.length,
      technicalFailures: results.filter((row) => row.classification === 'FAILED_TECHNICAL').length,
      generatedDocx: results.filter((row) => row.generated || row.reused).length,
      totalClassified:
        results.filter((row) => row.classification === 'GENERATED_COMPLETE').length +
        generatedWithMissing.length +
        results.filter((row) => row.classification === 'FAILED_TECHNICAL').length,
    },
    generationSummary: generation.summary,
    reusedCompleteCount: reusedComplete.length,
  };
}

module.exports = {
  listTemplates: templates.listTemplates,
  uploadTemplate: templates.uploadTemplate,
  setDefaultTemplate: templates.setDefaultTemplate,
  getOpportunityTemplateState: templates.getOpportunityTemplateState,
  assignOpportunityTemplate: templates.assignOpportunityTemplate,
  previewTemplate: templates.previewTemplate,
  previewApplicationPayload,
  previewApplicationReportPdf,
  getOpportunityReportReadiness,
  zipOpportunityReports,
  saveOpportunityReportDefaults,
  downloadTemplateFile: templates.downloadTemplateFile,
  getPolicy: policyAdmin.getPolicy,
  upsertPolicy: policyAdmin.upsertPolicy,
  saveSupervisorRating: ratings.saveSupervisorRating,
  createSupervisorRatingWithFields: ratings.createSupervisorRatingWithFields,
  getBulkEligibleRatingPreview: ratings.getBulkEligibleRatingPreview,
  applyBulkEligibleProfessionalRatings: ratings.applyBulkEligibleProfessionalRatings,
  syncAcademicSupervisorsFromImports,
  resolveMissingEvaluationDataForOpportunity,
  listSupervisorRatings: ratings.listSupervisorRatings,
  generateForApplications,
  generateForOpportunity,
  exportMutahExcelPopulationReports,
  generateOne,
  listFinalReports,
  getEvaluation,
  downloadPdf,
  downloadReport,
  updateComments,
  bulkZip,
  studentOwnPdf,
  resolveTemplate,
  loadBatchContext,
  buildFillFields,
  academicPeriod,
};
