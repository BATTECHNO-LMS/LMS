'use strict';

const { ApiError } = require('../../utils/apiError');

function positive(value) {
  const n = Number(value);
  return Number.isFinite(n) && n > 0 ? n : null;
}

/**
 * Every new numeric grade is stored with an explicit maximum score.
 * A stored grade without a maximum is therefore always a legacy record.
 */
function resolveReviewMaxScore(body, submission) {
  const hasScore = body.manual_score != null;
  const keepsScore = body.manual_score === undefined && submission.manual_score != null;
  if (!hasScore) {
    if (keepsScore && body.max_score !== undefined && (!positive(body.max_score) || submission.max_score == null)) {
      return undefined;
    }
    return body.max_score;
  }
  const max =
    positive(body.max_score) ||
    positive(submission.field_training_tasks?.grade_scale) ||
    positive(submission.max_score) ||
    100;
  if (Number(body.manual_score) > max) {
    throw new ApiError(400, 'manual_score cannot exceed max_score', { max_score: max }, 'SCORE_EXCEEDS_MAX');
  }
  return max;
}

module.exports = { resolveReviewMaxScore };
