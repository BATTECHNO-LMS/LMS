'use strict';

const REFERENCE_KINDS = Object.freeze([
  'MODEL_ANSWER',
  'REFERENCE_DOCUMENT',
  'REFERENCE_CODE',
  'EXPECTED_OUTPUT',
  'TEST_CASE',
  'COMMON_MISTAKES',
  'EXPECTED_BEHAVIOR',
  'AI_INSTRUCTIONS',
]);

const STUDENT_FORBIDDEN_KEYS = Object.freeze([
  'model_answer',
  'model_answers',
  'reference_materials',
  'reference_code',
  'test_cases',
  'grader_instructions',
  'ai_evaluation_instructions',
  'private_test_cases',
]);

function toNumber(value, fallback = null) {
  if (value == null || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function round2(value) {
  return Math.round((Number(value) + Number.EPSILON) * 100) / 100;
}

function normalizeCriterion(raw = {}, index = 0) {
  return {
    id: raw.id || null,
    criterion_name: String(raw.criterion_name || raw.name || '').trim(),
    criterion_description: raw.criterion_description || raw.description || null,
    max_marks: toNumber(raw.max_marks, 10),
    weight: toNumber(raw.weight, 0),
    performance_levels: Array.isArray(raw.performance_levels) ? raw.performance_levels : [],
    acceptance_conditions: raw.acceptance_conditions || null,
    required_evidence: raw.required_evidence || null,
    is_mandatory: Boolean(raw.is_mandatory),
    grader_instructions: raw.grader_instructions || null,
    student_visible: Boolean(raw.student_visible),
    sort_order: Number.isFinite(Number(raw.sort_order)) ? Number(raw.sort_order) : index,
  };
}

function validateRubricDefinition(criteria = [], { requireCompleteWeights = false } = {}) {
  const errors = [];
  const normalized = (criteria || []).map(normalizeCriterion);
  if (!normalized.length) errors.push({ code: 'CRITERIA_REQUIRED' });
  const names = new Set();
  let weightSum = 0;
  for (const criterion of normalized) {
    if (!criterion.criterion_name) errors.push({ code: 'CRITERION_NAME_REQUIRED' });
    const key = criterion.criterion_name.toLowerCase();
    if (key && names.has(key)) errors.push({ code: 'DUPLICATE_CRITERION', name: criterion.criterion_name });
    names.add(key);
    if (!(criterion.weight > 0) || criterion.weight > 100) {
      errors.push({ code: 'INVALID_WEIGHT', name: criterion.criterion_name, weight: criterion.weight });
    }
    if (!(criterion.max_marks > 0)) {
      errors.push({ code: 'INVALID_MAX_MARKS', name: criterion.criterion_name, max_marks: criterion.max_marks });
    }
    weightSum += criterion.weight || 0;
  }
  weightSum = round2(weightSum);
  if (weightSum > 100.0001) errors.push({ code: 'WEIGHTS_EXCEED_100', weight_sum: weightSum });
  if (requireCompleteWeights && Math.abs(weightSum - 100) > 0.01) {
    errors.push({ code: 'WEIGHTS_MUST_TOTAL_100', weight_sum: weightSum });
  }
  return { valid: errors.length === 0, errors, criteria: normalized, weight_sum: weightSum };
}

function scoreMap(scores) {
  if (Array.isArray(scores)) {
    return Object.fromEntries(scores.map((row) => [String(row.criterion_id || row.id), row]));
  }
  return scores && typeof scores === 'object' ? scores : {};
}

function calculateRubricScore({ criteria = [], scores = {}, gradeScale = 100, requireComplete = false } = {}) {
  const definition = validateRubricDefinition(criteria, { requireCompleteWeights: requireComplete });
  const errors = [...definition.errors];
  const byId = scoreMap(scores);
  let weighted = 0;
  const lines = definition.criteria.map((criterion) => {
    const entry = byId[String(criterion.id)] || {};
    const raw = entry.score === '' || entry.score == null ? null : toNumber(entry.score);
    if (raw != null && (raw < 0 || raw > criterion.max_marks)) {
      errors.push({
        code: 'SCORE_OUT_OF_RANGE',
        criterion_id: criterion.id,
        score: raw,
        max_marks: criterion.max_marks,
      });
    }
    if (requireComplete && raw == null) {
      errors.push({
        code: criterion.is_mandatory ? 'MANDATORY_CRITERION_REQUIRED' : 'CRITERION_SCORE_REQUIRED',
        criterion_id: criterion.id,
        name: criterion.criterion_name,
      });
    }
    const ratio = raw == null || !(criterion.max_marks > 0) ? 0 : raw / criterion.max_marks;
    const contribution = ratio * criterion.weight;
    weighted += contribution;
    return {
      criterion_id: criterion.id,
      name: criterion.criterion_name,
      score: raw,
      max_marks: criterion.max_marks,
      weight: criterion.weight,
      contribution: round2(contribution),
      feedback: entry.feedback || null,
      evidence: entry.evidence || null,
    };
  });
  const percent = round2(weighted);
  const scale = toNumber(gradeScale, 100) || 100;
  return {
    valid: errors.length === 0,
    errors,
    lines,
    weight_sum: definition.weight_sum,
    percent,
    normalized_score: round2((percent / 100) * scale),
    max_score: scale,
  };
}

function publicCriteria(criteria = []) {
  return (criteria || [])
    .map(normalizeCriterion)
    .filter((criterion) => criterion.student_visible)
    .map((criterion) => ({
      id: criterion.id,
      criterion_name: criterion.criterion_name,
      criterion_description: criterion.criterion_description,
      max_marks: criterion.max_marks,
      weight: criterion.weight,
      performance_levels: criterion.performance_levels,
      acceptance_conditions: criterion.acceptance_conditions,
      required_evidence: criterion.required_evidence,
      is_mandatory: criterion.is_mandatory,
    }));
}

function containsConfidentialMaterial(payload) {
  const text = JSON.stringify(payload || {}).toLowerCase();
  return STUDENT_FORBIDDEN_KEYS.some((key) => text.includes(`"${key}"`));
}

module.exports = {
  REFERENCE_KINDS,
  STUDENT_FORBIDDEN_KEYS,
  normalizeCriterion,
  validateRubricDefinition,
  calculateRubricScore,
  publicCriteria,
  containsConfidentialMaterial,
  round2,
};
