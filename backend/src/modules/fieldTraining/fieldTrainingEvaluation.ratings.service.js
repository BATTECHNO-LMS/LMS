'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const ftAccess = require('./fieldTraining.access');
const access = require('./fieldTrainingEvaluation.access');
const scoring = require('./fieldTrainingEvaluation.scoring');
const {
  MANUAL_AUTHORIZED_EVALUATION,
  MANUAL_AUTHORIZED_BULK_RATING,
  BULK_RATING_REASON_AR,
} = require('./fieldTrainingEvaluation.constants');
const { missingFieldEntries } = require('./fieldTrainingEvaluation.payload');
const readinessMod = require('./fieldTrainingEvaluation.readiness');
const bulkRatingMod = require('./fieldTrainingEvaluation.bulkRating');
const qualification = require('./fieldTraining.qualification');
const { resolveOpportunityUniversityId, mapRatingRow } = require('./fieldTrainingEvaluation.service.helpers');
const { audit } = require('./fieldTrainingEvaluation.internal');
const { buildFillFields, buildOfficialComment } = require('./fieldTrainingEvaluation.generation.helpers');

function loadBatchContext(applicationIds) {
  return require('./fieldTrainingEvaluation.service').loadBatchContext(applicationIds);
}

async function saveSupervisorRating(user, applicationId, body) {
  const application = await prisma.field_training_applications.findUnique({
    where: { id: applicationId },
    include: {
      field_training_opportunities: {
        include: {
          field_training_opportunity_eligibility: {
            where: { is_active: true },
            select: { university_id: true },
            take: 1,
          },
        },
      },
    },
  });
  if (!application) throw new ApiError(404, 'Application not found');
  const opportunity = application.field_training_opportunities;
  if (user?._ftExternalSupervisor) {
    const externalScope = require('./fieldTraining.externalScope');
    await externalScope.assertAssignedToApplication(user, applicationId);
  } else {
    access.assertCanGenerate(user, opportunity);
    await ftAccess.assertManageOpportunityAccess(user, opportunity);
  }
  const dbFields = [
    'thinking_and_initiative',
    'problem_solving',
    'teamwork',
    'professional_conduct',
    'supervisor_cooperation',
    'rules_compliance',
  ];
  const camelMap = {
    thinking_and_initiative: 'thinkingAndInitiative',
    problem_solving: 'problemSolving',
    teamwork: 'teamwork',
    professional_conduct: 'professionalConduct',
    supervisor_cooperation: 'supervisorCooperation',
    rules_compliance: 'rulesCompliance',
  };
  const provided = dbFields.filter((field) => body[field] != null && body[field] !== '');
  if (!provided.length) {
    throw new ApiError(400, 'يرجى إدخال تقييم واحد على الأقل', null, 'INVALID_RATING');
  }
  const existingRows = await prisma.field_training_supervisor_ratings.findMany({
    where: { application_id: applicationId },
    orderBy: { rated_at: 'asc' },
  });
  const aggregated = scoring.averageSupervisorRatings(existingRows.map(mapRatingRow)) || {};
  const { byId } = await loadBatchContext([applicationId]);
  const ctx = byId.get(applicationId);
  const policy = { ...ctx?.policy };
  if (policy.requiredTrainingHours == null) policy.requiredTrainingHours = ctx?.scoringInput?.requiredHours;
  const calculated = ctx ? qualification.qualifyLoadedContext(ctx) : null;
  const derivedMap = {
    thinking_and_initiative: calculated?.criterion3Score,
    problem_solving: calculated?.criterion4Score,
    teamwork: calculated?.criterion6Score,
    professional_conduct: calculated?.criterion7Score,
    supervisor_cooperation: calculated?.criterion8Score,
    rules_compliance: calculated?.criterion10Score,
  };
  const BEHAVIORAL_ONLY_DB_FIELDS = new Set([
    'teamwork',
    'professional_conduct',
    'supervisor_cooperation',
  ]);
  const data = {};
  for (const field of dbFields) {
    if (body[field] != null && body[field] !== '') {
      const n = scoring.clampScore15(body[field]);
      if (n == null) {
        throw new ApiError(400, 'جميع تقييمات المشرف يجب أن تكون من 1 إلى 5', null, 'INVALID_RATING');
      }
      data[field] = n;
      continue;
    }
    const camel = camelMap[field];
    const existing = aggregated[camel];
    const derived = derivedMap[field];
    const fallback = BEHAVIORAL_ONLY_DB_FIELDS.has(field) ? existing : existing ?? derived;
    if (fallback == null) {
      throw new ApiError(
        400,
        'لا يمكن حفظ التقييم الجزئي دون استكمال بقية المعايير السلوكية الناقصة',
        { field },
        'PARTIAL_RATING_INCOMPLETE'
      );
    }
    data[field] = fallback;
  }
  const source = body.source === MANUAL_AUTHORIZED_EVALUATION ? MANUAL_AUTHORIZED_EVALUATION : 'SUPERVISOR';
  const universityId =
    resolveOpportunityUniversityId(ctx?.opportunity || opportunity, user) ||
    resolveOpportunityUniversityId(opportunity, user) ||
    opportunity?.university_id ||
    user.universityId;
  if (!universityId) throw new ApiError(400, 'يرجى تحديد الجامعة', null, 'UNIVERSITY_REQUIRED');
  const row = await prisma.field_training_supervisor_ratings.create({
    data: {
      university_id: universityId,
      opportunity_id: opportunity.id,
      application_id: applicationId,
      student_id: application.student_id,
      ...data,
      notes: [
        source === MANUAL_AUTHORIZED_EVALUATION ? `[${MANUAL_AUTHORIZED_EVALUATION}]` : '',
        provided.length < dbFields.length ? `[PARTIAL:${provided.join(',')}]` : '',
        body.notes || '',
      ]
        .filter(Boolean)
        .join(' ')
        .trim() || null,
      rated_by_id: user.userId,
    },
  });
  await audit(user, 'FT_EVAL_MANUAL_RATING_SAVED', 'field_training_supervisor_rating', row.id, {
    universityId,
    opportunityId: opportunity.id,
    studentId: application.student_id,
    meta: { source, applicationId, providedFields: provided },
  });
  await require('./fieldTraining.qualification.service').persistQualification(applicationId);
  return { rating: row, source, providedFields: provided };
}

async function createSupervisorRatingWithFields(user, applicationId, { fieldsAtFive = [], source, notes, auditAction }) {
  const application = await prisma.field_training_applications.findUnique({
    where: { id: applicationId },
    include: {
      field_training_opportunities: {
        include: {
          field_training_opportunity_eligibility: {
            where: { is_active: true },
            select: { university_id: true },
            take: 1,
          },
        },
      },
    },
  });
  if (!application) throw new ApiError(404, 'Application not found');
  const opportunity = application.field_training_opportunities;
  access.assertCanGenerate(user, opportunity);
  await ftAccess.assertManageOpportunityAccess(user, opportunity);

  const dbFields = bulkRatingMod.DB_SUPERVISOR_FIELDS;
  const camelMap = bulkRatingMod.DB_TO_CAMEL;
  const fieldsToSet = new Set(fieldsAtFive.filter((field) => dbFields.includes(field)));
  if (!fieldsToSet.size) {
    throw new ApiError(400, 'لا توجد حقول تقييم لتعبئتها', null, 'INVALID_RATING');
  }

  const existingRows = await prisma.field_training_supervisor_ratings.findMany({
    where: { application_id: applicationId },
    orderBy: { rated_at: 'asc' },
  });
  const aggregated = scoring.averageSupervisorRatings(existingRows.map(mapRatingRow)) || {};
  const { byId } = await loadBatchContext([applicationId]);
  const ctx = byId.get(applicationId);
  const policy = { ...ctx?.policy };
  if (policy.requiredTrainingHours == null) policy.requiredTrainingHours = ctx?.scoringInput?.requiredHours;
  const calculated = ctx ? qualification.qualifyLoadedContext(ctx) : null;
  const derivedMap = {
    thinking_and_initiative: calculated?.criterion3Score,
    problem_solving: calculated?.criterion4Score,
    teamwork: calculated?.criterion6Score,
    professional_conduct: calculated?.criterion7Score,
    supervisor_cooperation: calculated?.criterion8Score,
    rules_compliance: calculated?.criterion10Score,
  };
  const BEHAVIORAL_ONLY_DB_FIELDS = new Set(['teamwork', 'professional_conduct', 'supervisor_cooperation']);
  const data = {};
  let overwritten = 0;
  for (const field of dbFields) {
    const camel = camelMap[field];
    const existing = aggregated[camel];
    const derived = derivedMap[field];
    if (fieldsToSet.has(field)) {
      if (existing != null || derived != null) {
        data[field] = existing ?? derived;
        continue;
      }
      data[field] = 5;
      continue;
    }
    const fallback = BEHAVIORAL_ONLY_DB_FIELDS.has(field) ? existing : existing ?? derived;
    if (fallback == null) {
      throw new ApiError(
        400,
        'لا يمكن استكمال التقييم الجزئي دون بقية المعايير المهنية',
        { field, applicationId },
        'PARTIAL_RATING_INCOMPLETE'
      );
    }
    data[field] = fallback;
  }

  const universityId =
    resolveOpportunityUniversityId(ctx?.opportunity || opportunity, user) ||
    resolveOpportunityUniversityId(opportunity, user) ||
    opportunity?.university_id ||
    user.universityId;
  if (!universityId) throw new ApiError(400, 'يرجى تحديد الجامعة', null, 'UNIVERSITY_REQUIRED');
  const row = await prisma.field_training_supervisor_ratings.create({
    data: {
      university_id: universityId,
      opportunity_id: opportunity.id,
      application_id: applicationId,
      student_id: application.student_id,
      ...data,
      notes: notes || null,
      rated_by_id: user.userId,
    },
  });
  await audit(user, auditAction || 'FT_EVAL_MANUAL_RATING_SAVED', 'field_training_supervisor_rating', row.id, {
    universityId,
    opportunityId: opportunity.id,
    studentId: application.student_id,
    meta: { source, applicationId, fieldsAtFive: [...fieldsToSet], overwrittenPrevented: true },
  });
  await require('./fieldTraining.qualification.service').persistQualification(applicationId);
  return { rating: row, source, fieldsAtFive: [...fieldsToSet], overwritten };
}

async function analyzeOpportunityBulkGaps(user, opportunityId, { applicationIds = null } = {}) {
  const opportunity = await prisma.field_training_opportunities.findUnique({
    where: { id: opportunityId },
    include: {
      field_training_opportunity_eligibility: {
        where: { is_active: true },
        select: { university_id: true },
        take: 1,
      },
    },
  });
  if (!opportunity) throw new ApiError(404, 'Opportunity not found');
  const universityId = resolveOpportunityUniversityId(opportunity, user);
  access.assertCanViewReports(user, universityId);
  await ftAccess.assertAdminOpportunityAccess(user, opportunity);

  const apps = await prisma.field_training_applications.findMany({
    where: {
      opportunity_id: opportunityId,
      status: 'approved',
      ...(Array.isArray(applicationIds) && applicationIds.length ? { id: { in: applicationIds } } : {}),
    },
    select: { id: true },
  });
  const { byId } = await loadBatchContext(apps.map((row) => row.id));
  const students = [];
  for (const app of apps) {
    const ctx = byId.get(app.id);
    if (!ctx) continue;
    const policy = { ...ctx.policy };
    if (policy.requiredTrainingHours == null) policy.requiredTrainingHours = ctx.scoringInput.requiredHours;
    const calculated = qualification.qualifyLoadedContext(ctx);
    const official = buildOfficialComment(ctx, calculated);
    const payload = buildFillFields(ctx, {
      ...calculated,
      eligibilityStatus: official.eligibilityStatus,
      eligibilityReasons: official.reasons.codes,
      eligibilityReasonLabels: official.reasons.labelsAr,
      generalComments: official.comment,
      autoComment: official.comment,
      evaluationDate: new Date(),
      fieldSupervisorDate: new Date(),
      academicSupervisorDate: new Date(),
    });
    const missing = missingFieldEntries(payload);
    const readinessInfo = readinessMod.classifyEvaluationReadiness({
      missingFieldEntries: missing,
      criterionEvidence: calculated.criterionEvidence,
      usesManualRating: calculated.usesManualRating,
      eligibilityStatus: official.eligibilityStatus,
    });
    const analysis = bulkRatingMod.analyzeStudentBulkGaps({
      calculated,
      eligibilityStatus: official.eligibilityStatus,
      studentName: payload.student_name,
      universityNumber: payload.student_number,
      applicationId: app.id,
    });
    students.push({
      ...analysis,
      readinessCategory: readinessInfo.readinessCategory,
      professionalTotal: calculated.professionalTotal,
      criteriaComplete: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10].filter(
        (index) => calculated[`criterion${index}Score`] != null
      ).length,
    });
  }
  return {
    opportunityId,
    summary: bulkRatingMod.summarizeBulkPreview(students),
    students,
    capabilities: {
      canApplyBulk: !access.isReviewer(user),
      readOnly: access.isReviewer(user),
    },
  };
}

async function getBulkEligibleRatingPreview(user, opportunityId, query = {}) {
  return analyzeOpportunityBulkGaps(user, opportunityId, {
    applicationIds: query.application_ids,
  });
}

async function applyBulkEligibleProfessionalRatings(user, opportunityId, body = {}) {
  if (body.confirmed !== true) {
    throw new ApiError(
      400,
      'يجب تأكيد اعتماد 5/5 للبنود المهنية الناقصة للطلاب المؤهلين',
      null,
      'BULK_RATING_CONFIRMATION_REQUIRED'
    );
  }
  const opportunity = await prisma.field_training_opportunities.findUnique({
    where: { id: opportunityId },
  });
  if (!opportunity) throw new ApiError(404, 'Opportunity not found');
  access.assertCanGenerate(user, opportunity);
  await ftAccess.assertManageOpportunityAccess(user, opportunity);

  const preview = await analyzeOpportunityBulkGaps(user, opportunityId, {
    applicationIds: body.application_ids,
  });
  const targets = preview.students.filter((row) => bulkRatingMod.rowEligibleForBulk(row));
  if (!targets.length) {
    return {
      applied: false,
      summary: preview.summary,
      studentsAffected: 0,
      ratingsApplied: 0,
      existingScoresOverwritten: 0,
      notEligibleModified: 0,
      students: [],
    };
  }

  const authorizedRole = access.rolesOf(user).join(',') || 'unknown';
  let ratingsApplied = 0;
  let existingScoresOverwritten = 0;
  const appliedStudents = [];

  for (const target of targets) {
    if (String(target.eligibilityStatus).toUpperCase() !== 'ELIGIBLE') continue;
    const dbFields = target.missingProfessionalCriteria.map((row) => row.dbField);
    const notes = bulkRatingMod.buildBulkRatingNotes(dbFields, body.reason || BULK_RATING_REASON_AR);
    const result = await createSupervisorRatingWithFields(user, target.applicationId, {
      fieldsAtFive: dbFields,
      source: MANUAL_AUTHORIZED_BULK_RATING,
      notes,
      auditAction: 'FT_EVAL_BULK_ELIGIBLE_RATING_SAVED',
    });
    ratingsApplied += dbFields.length;
    existingScoresOverwritten += result.overwritten;
    appliedStudents.push({
      applicationId: target.applicationId,
      studentName: target.studentName,
      universityNumber: target.universityNumber,
      criteriaApplied: target.missingProfessionalCriteria.map((row) => ({
        criterionKey: row.criterionKey,
        labelAr: row.labelAr,
        score: 5,
        source: MANUAL_AUTHORIZED_BULK_RATING,
        previousValue: row.previousValue,
      })),
      ratingId: result.rating.id,
    });
  }

  await audit(user, 'FT_EVAL_BULK_ELIGIBLE_RATING_APPLIED', 'field_training_opportunity', opportunityId, {
    universityId: opportunity.university_id,
    opportunityId,
    meta: {
      studentsAffected: appliedStudents.length,
      ratingsApplied,
      existingScoresOverwritten,
      authorizedRole,
      reason: body.reason || BULK_RATING_REASON_AR,
      applicationIds: appliedStudents.map((row) => row.applicationId),
    },
  });

  const after = await analyzeOpportunityBulkGaps(user, opportunityId, {
    applicationIds: body.application_ids,
  });

  return {
    applied: true,
    summary: after.summary,
    studentsAffected: appliedStudents.length,
    ratingsApplied,
    existingScoresOverwritten,
    notEligibleModified: 0,
    students: appliedStudents,
    readiness: after,
  };
}

async function listSupervisorRatings(user, applicationId) {
  const application = await prisma.field_training_applications.findUnique({
    where: { id: applicationId },
    include: {
      field_training_opportunities: {
        include: {
          field_training_opportunity_eligibility: {
            where: { is_active: true },
            select: { university_id: true },
            take: 1,
          },
        },
      },
    },
  });
  if (!application) throw new ApiError(404, 'Application not found');
  await ftAccess.assertAdminOpportunityAccess(user, application.field_training_opportunities);
  const rows = await prisma.field_training_supervisor_ratings.findMany({
    where: { application_id: applicationId },
    orderBy: { rated_at: 'desc' },
  });
  return { ratings: rows, aggregated: scoring.averageSupervisorRatings(rows.map(mapRatingRow)) };
}

module.exports = {
  saveSupervisorRating,
  createSupervisorRatingWithFields,
  listSupervisorRatings,
  analyzeOpportunityBulkGaps,
  getBulkEligibleRatingPreview,
  applyBulkEligibleProfessionalRatings,
};