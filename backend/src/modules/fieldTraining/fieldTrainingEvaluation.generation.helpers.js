'use strict';

const {
  PROFESSIONAL_EVALUATION_STATUS,
  SCORE_SOURCE,
  NOT_ELIGIBLE_POLICY_SCORE,
  NOT_ELIGIBLE_POLICY_TOTAL,
  POLICY_ASSIGNED_NOT_ELIGIBLE_REASON_AR,
  GATE_REASONS,
  GATE_REASON_LABELS_AR,
  MISSING_REQUIRED_DATA,
  DATA_INCOMPLETE_CODE,
  PROFESSIONAL_INCOMPLETE_CODE,
  STUDENT_NUMBER_UNRESOLVED_CODE,
  ALREADY_GENERATED,
} = require('./fieldTrainingEvaluation.constants');
const { buildMutahEvaluationComment, completionFlagsFromScoringInput, buildAutoComment } = require('./fieldTrainingEvaluation.comments');
const { buildFieldTrainingEligibilityReasons, reportEligibilityStatus } = require('./fieldTrainingEvaluation.eligibilityReasons');
const { buildFieldTrainingEvaluationTemplatePayload } = require('./fieldTrainingEvaluation.payload');
const { resolveOfficialUniversityNumber } = require('./fieldTrainingEvaluation.universityNumber');
const { toMissingFieldEntries } = require('./fieldTrainingEvaluation.missingFields');
const { num, sourceTemplateFileIdOf, hasVerifiedFidelityArtifact } = require('./fieldTrainingEvaluation.service.helpers');
const qualification = require('./fieldTraining.qualification');

function persistedCriterionScore(eligibilityStatus, fillFields, calculated, index) {
  const fromFill = Number(fillFields[`criterion_${index}_score`]);
  if (String(eligibilityStatus || '').toUpperCase() !== 'ELIGIBLE') {
    if (
      fillFields.professional_evaluation_status === PROFESSIONAL_EVALUATION_STATUS.POLICY_ASSIGNED_NOT_ELIGIBLE ||
      fillFields.professional_score_source === SCORE_SOURCE.POLICY_ASSIGNED_NOT_ELIGIBLE
    ) {
      return Number.isInteger(fromFill) && fromFill >= 1 && fromFill <= 5
        ? fromFill
        : NOT_ELIGIBLE_POLICY_SCORE;
    }
    return null;
  }
  if (Number.isInteger(fromFill) && fromFill >= 1 && fromFill <= 5) return fromFill;
  const fromCalc = Number(calculated[`criterion${index}Score`]);
  return Number.isInteger(fromCalc) && fromCalc >= 1 && fromCalc <= 5 ? fromCalc : null;
}

function persistedProfessionalTotal(eligibilityStatus, fillFields, calculated) {
  const fromFill = Number(fillFields.professional_evaluation_total);
  if (String(eligibilityStatus || '').toUpperCase() !== 'ELIGIBLE') {
    if (
      fillFields.professional_evaluation_status === PROFESSIONAL_EVALUATION_STATUS.POLICY_ASSIGNED_NOT_ELIGIBLE ||
      fillFields.professional_score_source === SCORE_SOURCE.POLICY_ASSIGNED_NOT_ELIGIBLE
    ) {
      return Number.isInteger(fromFill) && fromFill >= 10 && fromFill <= 50
        ? fromFill
        : NOT_ELIGIBLE_POLICY_TOTAL;
    }
    return 0;
  }
  if (Number.isInteger(fromFill) && fromFill >= 10 && fromFill <= 50) return fromFill;
  return calculated.professionalTotal == null ? 0 : calculated.professionalTotal;
}

function policyAssignedNotEligibleEvidence() {
  const row = {
    score: NOT_ELIGIBLE_POLICY_SCORE,
    source: SCORE_SOURCE.POLICY_ASSIGNED_NOT_ELIGIBLE,
    reason: POLICY_ASSIGNED_NOT_ELIGIBLE_REASON_AR,
    calculatedMetric: null,
    evidence: { policy: true },
    missingEvidence: false,
  };
  return Object.fromEntries(Array.from({ length: 10 }, (_, i) => [`criterion${i + 1}`, { ...row }]));
}

function buildFillFields(ctx, evaluation, template = null) {
  const templateConfig = {
    fillMode: template?.validation_json?.fillMode || ctx.template?.validation_json?.fillMode,
    trainingHoursDisplayMode:
      template?.validation_json?.trainingHoursDisplayMode ||
      ctx.template?.validation_json?.trainingHoursDisplayMode,
    mutahOfficial: Boolean(template?.validation_json?.fillMode === 'label_form' || ctx.template?.validation_json?.fillMode === 'label_form'),
    expectedTrainingDays:
      template?.validation_json?.expectedTrainingDays ||
      ctx.opportunity?.expectedTrainingDays ||
      ctx.opportunity?.host_organization?.expectedTrainingDays ||
      ctx.opportunity?.host_organization?.expected_training_days,
  };
  return buildFieldTrainingEvaluationTemplatePayload({
    student: ctx.student || {},
    application: ctx.application || {},
    opportunity: ctx.opportunity || {},
    instructor: ctx.instructor,
    attendanceRows: ctx.attendanceRows || [],
    specialtyLabel: ctx.specialtyName,
    academicSupervisorName:
      ctx.academicSupervisorResolved?.name || ctx.application?.academic_supervisor_name || null,
    templateConfig,
    evaluation: {
      ...evaluation,
      reasonLabels: GATE_REASON_LABELS_AR,
    },
  });
}

function buildOfficialComment(ctx, calculated) {
  if (qualification.isFixedComponentPolicy(ctx.policy) && calculated?.eligibilityStatus) {
    const items = (calculated.eligibilityReasons || []).map((code, index) => ({
      code,
      text: (calculated.eligibilityReasonLabels || [])[index] || code,
    }));
    const reasons = {
      codes: calculated.eligibilityReasons || [],
      labelsAr: calculated.eligibilityReasonLabels || [],
      items,
    };
    return {
      eligibilityStatus: calculated.eligibilityStatus,
      reasons,
      comment: buildAutoComment(
        { ...calculated, eligibilityStatus: calculated.eligibilityStatus, eligibilityReasonLabels: reasons.labelsAr },
        { eligibilityStatus: calculated.eligibilityStatus, reasonLabels: reasons.labelsAr }
      ),
    };
  }
  const storedStatus = ctx.application?.completion_eligibility_status;
  let eligibilityStatus;
  if (storedStatus) {
    eligibilityStatus = reportEligibilityStatus(ctx.application);
  } else {
    const scoringReasons = (calculated.eligibilityReasons || []).filter(
      (code) => code !== GATE_REASONS.PROFESSIONAL_EVALUATION_INCOMPLETE
    );
    eligibilityStatus = scoringReasons.length ? 'NOT_ELIGIBLE' : 'ELIGIBLE';
  }
  const reasons = buildFieldTrainingEligibilityReasons({
    application: ctx.application,
    evidence: {
      attendancePercentage: ctx.scoringInput?.attendancePercentage,
      minimumAttendancePercentage: ctx.opportunity?.minimum_attendance_percentage,
      completedHours: ctx.scoringInput?.completedHours,
      requiredHours: ctx.scoringInput?.requiredHours,
      requiredTaskCount: ctx.scoringInput?.requiredTaskCount,
      acceptedTaskCount: ctx.scoringInput?.acceptedTaskCount,
      absenceDays: ctx.scoringInput?.absenceDays,
      trackedTrainingDays: ctx.scoringInput?.trackedTrainingDays,
    },
  });
  const completionFlags = completionFlagsFromScoringInput(ctx.scoringInput || {}, ctx.opportunity || {});
  const studentKey =
    ctx.student?.university_student_number ||
    ctx.application?.id ||
    ctx.scoringInput?.applicationId;
  return {
    eligibilityStatus,
    reasons,
    comment: buildMutahEvaluationComment(ctx.application, { ...calculated, eligibilityStatus }, {
      eligibilityStatus,
      reasonLabels: reasons.labelsAr,
      studentKey,
      ...completionFlags,
    }),
  };
}

function officialUniversityNumber(student = {}) {
  return resolveOfficialUniversityNumber(student).number;
}

function summarizeGeneration(results = [], missingTemplate = []) {
  const missingData = results.filter((row) => row.readiness === MISSING_REQUIRED_DATA || row.code === DATA_INCOMPLETE_CODE || row.code === PROFESSIONAL_INCOMPLETE_CODE || row.code === STUDENT_NUMBER_UNRESOLVED_CODE);
  const generated = results.filter((row) => row.generated);
  const alreadyGenerated = results.filter((row) => row.reused || row.code === ALREADY_GENERATED);
  const failed = results.filter(
    (row) =>
      row.generated === false &&
      !row.reused &&
      row.code !== DATA_INCOMPLETE_CODE &&
      row.code !== PROFESSIONAL_INCOMPLETE_CODE &&
      row.code !== STUDENT_NUMBER_UNRESOLVED_CODE &&
      row.code !== ALREADY_GENERATED
  );
  return {
    results,
    missingTemplate,
    summary: {
      total: results.length,
      ready: generated.length + alreadyGenerated.length + missingData.length === results.length
        ? results.length - missingData.length - failed.length
        : generated.length + alreadyGenerated.length,
      generated: generated.length,
      alreadyGenerated: alreadyGenerated.length,
      missingData: missingData.length,
      failed: failed.length,
    },
    missingStudents: missingData.map((row) => ({
      applicationId: row.applicationId,
      studentName: row.studentName || '',
      universityNumber: row.universityNumber || '',
      missingFields: row.missingFieldDetails || toMissingFieldEntries(row.missingFields || []),
    })),
  };
}

function mapEvaluationListRow(row) {
  const sourceTemplateFileId = sourceTemplateFileIdOf(row);
  const fidelityVerified = hasVerifiedFidelityArtifact(row);
  return {
    id: row.id,
    universityId: row.university_id,
    opportunityId: row.opportunity_id,
    applicationId: row.application_id,
    studentId: row.student_id,
    studentName: row.student?.full_name,
    universityNumber: row.student?.university_student_number || '',
    universityName: row.universities?.name,
    opportunityTitle: row.field_training_opportunities?.title,
    trainingStart: row.field_training_opportunities?.start_date,
    trainingEnd: row.field_training_opportunities?.end_date,
    attendance: num(row.attendance_component_score),
    actualHours:
      num(row.score_evidence_json?.templatePayload?.actual_training_hours) ??
      num(row.field_training_applications?.completed_training_hours),
    professionalTotal: row.professional_total,
    attendancePoints: num(row.attendance_component_score),
    postAssessmentPoints: num(row.post_assessment_component_score),
    tasksPoints: num(row.tasks_component_score),
    behaviorPoints: num(row.professional_component_score),
    finalScore: num(row.final_score),
    finalStatus: row.final_status,
    eligibilityStatus: row.eligibility_status,
    eligibilityReasonLabels: Array.isArray(row.eligibility_reasons)
      ? row.eligibility_reasons.map((item) => item?.text || item?.code).filter(Boolean)
      : [],
    academicSupervisorName:
      row.field_training_applications?.academic_supervisor_name ||
      row.score_evidence_json?.academic_supervisor_name ||
      '',
    eligibilityReasons: row.eligibility_reasons,
    reportStatus: !row.filled_docx_file_id
      ? 'missing_file'
      : fidelityVerified
        ? 'generated'
        : 'fidelity_unverified',
    generatedAt: row.generated_at,
    templateId: row.template_id,
    templateVersion: row.template_version,
    sourceTemplateFileId,
    pageCount: row.score_evidence_json?.generatedPageCount || null,
    fidelityStatus: fidelityVerified
      ? 'PASS'
      : row.filled_docx_file_id
        ? 'LEGACY_UNVERIFIED'
        : 'MISSING_ARTIFACT',
    version: row.version,
    hasPdf: fidelityVerified,
    hasDocx: fidelityVerified,
    hasStoredPdf: Boolean(row.pdf_file_id),
    hasStoredDocx: Boolean(row.filled_docx_file_id),
    officialOutputFormat: 'docx',
    applicationStatus: row.field_training_applications?.status || 'approved',
    opportunityStatus: row.field_training_opportunities?.status,
  };
}

module.exports = {
  persistedCriterionScore,
  persistedProfessionalTotal,
  policyAssignedNotEligibleEvidence,
  buildFillFields,
  buildOfficialComment,
  officialUniversityNumber,
  summarizeGeneration,
  mapEvaluationListRow,
};