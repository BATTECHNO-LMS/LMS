'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const access = require('./fieldTrainingEvaluation.access');
const scoring = require('./fieldTrainingEvaluation.scoring');
const { mapPolicyRow } = require('./fieldTrainingEvaluation.service.helpers');
const { getActivePolicy, audit } = require('./fieldTrainingEvaluation.internal');

async function getPolicy(user, universityId) {
  const scoped = access.assertCanViewReports(user, universityId);
  const uni = scoped.universityId || universityId;
  if (!uni && !access.isSuperAdmin(user)) {
    throw new ApiError(403, access.MSG.universityRequired, null, 'UNIVERSITY_REQUIRED');
  }
  return { policy: await getActivePolicy(uni) };
}

async function upsertPolicy(user, universityId, body) {
  const uni = access.assertCanManagePolicy(user, universityId).universityId || universityId;
  if (!uni) throw new ApiError(400, 'يرجى تحديد الجامعة', null, 'UNIVERSITY_REQUIRED');
  const mapped = scoring.normalizePolicy({
    minimumAttendancePercentage: body.minimum_attendance_percentage,
    requiredTrainingHours: body.required_training_hours,
    requiredTasksRequired: body.required_tasks_required,
    postAssessmentRequired: body.post_assessment_required,
    professionalEvaluationRequired: body.professional_evaluation_required,
    minimumPassingScore: body.minimum_passing_score,
    attendanceWeight: body.attendance_weight,
    tasksWeight: body.tasks_weight,
    postAssessmentWeight: body.post_assessment_weight,
    professionalEvaluationWeight: body.professional_evaluation_weight,
    attendanceBands: body.attendance_bands,
    scoringRules: body.scoring_rules,
  });
  const check = scoring.validatePolicyWeights(mapped);
  if (!check.ok) {
    throw new ApiError(400, 'يجب أن مجموع الأوزان المفعّلة يساوي 100%', { total: check.total }, 'POLICY_WEIGHTS_INVALID');
  }
  const current = await prisma.field_training_evaluation_policies.findFirst({
    where: { university_id: uni, is_active: true, archived_at: null },
  });
  const created = await prisma.$transaction(async (tx) => {
    if (current) {
      await tx.field_training_evaluation_policies.update({
        where: { id: current.id },
        data: { is_active: false, archived_at: new Date(), updated_at: new Date() },
      });
    }
    return tx.field_training_evaluation_policies.create({
      data: {
        university_id: uni,
        version: (current?.version || 0) + 1,
        is_active: true,
        minimum_attendance_percentage: mapped.minimumAttendancePercentage,
        required_training_hours: mapped.requiredTrainingHours,
        required_tasks_required: mapped.requiredTasksRequired,
        post_assessment_required: mapped.postAssessmentRequired,
        professional_evaluation_required: mapped.professionalEvaluationRequired,
        minimum_passing_score: mapped.minimumPassingScore,
        attendance_weight: mapped.attendanceWeight,
        tasks_weight: mapped.tasksWeight,
        post_assessment_weight: mapped.postAssessmentWeight,
        professional_evaluation_weight: mapped.professionalEvaluationWeight,
        attendance_bands: mapped.attendanceBands,
        scoring_rules: mapped.scoringRules || null,
        created_by_id: user.userId,
      },
    });
  });
  await audit(user, 'FT_EVAL_POLICY_CHANGED', 'field_training_evaluation_policy', created.id, {
    universityId: uni,
    meta: { version: created.version },
  });
  return { policy: mapPolicyRow(created) };
}

module.exports = {
  getPolicy,
  upsertPolicy,
};