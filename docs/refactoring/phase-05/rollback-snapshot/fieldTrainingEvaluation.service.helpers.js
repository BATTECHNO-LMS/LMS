'use strict';

/**
 * Pure helpers extracted from fieldTrainingEvaluation.service.js (Phase 5).
 * No Prisma / network side effects — safe for isolated characterization.
 */

const crypto = require('crypto');
const { ApiError } = require('../../utils/apiError');
const { num } = require('./fieldTrainingEvaluation.payload');
const {
  DEFAULT_POLICY,
} = require('./fieldTrainingEvaluation.constants');
const qualification = require('./fieldTraining.qualification');

function sha256Buffer(buffer) {
  return crypto.createHash('sha256').update(buffer).digest('hex');
}

function resolveOpportunityUniversityName(opportunity = {}) {
  return (
    opportunity.universities?.name ||
    opportunity.universities?.short_name ||
    opportunity.universities?.name_en ||
    opportunity.field_training_opportunity_eligibility?.[0]?.universities?.name ||
    opportunity.field_training_opportunity_eligibility?.[0]?.universities?.short_name ||
    ''
  );
}

function resolveOpportunityUniversityId(opportunity = {}, user = {}) {
  return (
    opportunity.university_id ||
    opportunity.field_training_opportunity_eligibility?.[0]?.university_id ||
    user.universityId ||
    null
  );
}

function templateIsUsable(template) {
  if (!template || template.archived_at) return false;
  if (template.validation_status === 'valid') return true;
  return template.validation_json?.fillMode === 'label_form';
}

function sourceTemplateFileIdOf(row = {}) {
  return (
    row.source_template_file_id ||
    row.score_evidence_json?.sourceTemplateFileId ||
    null
  );
}

function hasVerifiedFidelityArtifact(row = {}, expectedTemplate = null) {
  const sourceTemplateFileId = sourceTemplateFileIdOf(row);
  const baseVerified = Boolean(
    row.filled_docx_file_id &&
      sourceTemplateFileId &&
      row.score_evidence_json?.fidelity &&
      row.score_evidence_json?.filledDocxSha256
  );
  if (!baseVerified) return false;
  const template = expectedTemplate || row.template || null;
  if (!template) return true;
  return Boolean(
    String(row.template_id || '') === String(template.id || '') &&
      Number(row.template_version) === Number(template.version) &&
      String(sourceTemplateFileId) ===
        String(template.original_file_id || template.originalFileId || '')
  );
}

function resolveEvalUniversityId(ctx, user) {
  return (
    ctx?.opportunity?.university_id ||
    ctx?.opportunity?.field_training_opportunity_eligibility?.[0]?.university_id ||
    ctx?.student?.primary_university_id ||
    user?.universityId ||
    null
  );
}

function remapSchemaMismatch(err) {
  if (err instanceof ApiError) throw err;
  const msg = String(err?.message || '');
  if (
    err?.code === 'P2021' ||
    err?.code === 'P2022' ||
    msg.includes('does not exist in the current database')
  ) {
    throw new ApiError(
      503,
      'تعذر تحميل بيانات تقييم التدريب الميداني. يرجى تطبيق ترحيل قاعدة البيانات (prisma migrate deploy).',
      null,
      'FIELD_TRAINING_SCHEMA_MISMATCH'
    );
  }
  throw err;
}

function mapPolicyRow(row) {
  if (!row) return { ...DEFAULT_POLICY, id: null, version: 0 };
  return {
    id: row.id,
    universityId: row.university_id,
    version: row.version,
    isActive: row.is_active,
    minimumAttendancePercentage: num(row.minimum_attendance_percentage),
    requiredTrainingHours: row.required_training_hours,
    requiredTasksRequired: row.required_tasks_required,
    postAssessmentRequired: row.post_assessment_required,
    professionalEvaluationRequired: row.professional_evaluation_required,
    minimumPassingScore: num(row.minimum_passing_score),
    attendanceWeight: num(row.attendance_weight),
    tasksWeight: num(row.tasks_weight),
    postAssessmentWeight: num(row.post_assessment_weight),
    professionalEvaluationWeight: num(row.professional_evaluation_weight),
    attendanceBands: row.attendance_bands || DEFAULT_POLICY.attendanceBands,
    scoringRules: qualification.parseScoringRules(row.scoring_rules),
  };
}

function mapTemplateRow(row, extras = {}) {
  if (!row) return null;
  return {
    id: row.id,
    universityId: row.university_id,
    name: row.name,
    description: row.description,
    originalFileId: row.original_file_id,
    version: row.version ?? null,
    versionLabel: row.version != null ? String(row.version) : null,
    isActive: row.is_active,
    isDefault: row.is_default,
    validationStatus: row.validation_status,
    validation: row.validation_json,
    signed: Boolean(
      row.validation_json?.preflight?.hasSignatureLabel &&
        (row.validation_json?.preflight?.hasMedia || Number(row.validation_json?.preflight?.mediaCount) > 0)
    ),
    stamped: Boolean(
      row.validation_json?.preflight?.hasOfficialStampLabel &&
        (row.validation_json?.preflight?.hasMedia || Number(row.validation_json?.preflight?.mediaCount) > 0)
    ),
    createdById: row.created_by_id,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    archivedAt: row.archived_at,
    ...extras,
  };
}

function mapRatingRow(row) {
  return {
    thinkingAndInitiative: row.thinking_and_initiative,
    problemSolving: row.problem_solving,
    teamwork: row.teamwork,
    professionalConduct: row.professional_conduct,
    supervisorCooperation: row.supervisor_cooperation,
    rulesCompliance: row.rules_compliance,
  };
}

module.exports = {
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
};
