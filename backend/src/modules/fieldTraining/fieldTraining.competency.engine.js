'use strict';

const CALCULATION_VERSION = 'FT_COMPETENCY_V1';
const LEVELS = Object.freeze({
  NOT_ASSESSED: 'NOT_ASSESSED',
  DEVELOPING: 'DEVELOPING',
  DEMONSTRATED: 'DEMONSTRATED',
  PROFICIENT: 'PROFICIENT',
  ADVANCED: 'ADVANCED',
});

const DEFAULT_RULES = Object.freeze({
  calculation_version: CALCULATION_VERSION,
  formula_documented:
    'Weighted percent = sum(result_percent * evidence_weight) / sum(evidence_weight) over approved published evidence. One evidence item per task and criterion. Optional-task evidence is calculated separately. Proficient and advanced require multiple independent assessments under the default rules.',
  demonstrated_min: 60,
  proficient_min: 75,
  advanced_min: 90,
  demonstrated_independent: 1,
  proficient_independent: 2,
  advanced_independent: 3,
});

function num(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function round2(value) {
  return Math.round(num(value) * 100) / 100;
}

function evidenceKey(item) {
  return [item.task_id, item.rubric_criterion_id || 'task', item.skill_id].join(':');
}

/**
 * Keep one evidence item per task and criterion. Later published results replace earlier ones.
 */
function dedupeEvidence(items) {
  const byKey = new Map();
  for (const item of items || []) {
    if (!item?.task_id || !item?.skill_id) continue;
    const key = evidenceKey(item);
    const previous = byKey.get(key);
    if (!previous) {
      byKey.set(key, item);
      continue;
    }
    const prevTime = Date.parse(previous.published_at || previous.reviewed_at || 0) || 0;
    const nextTime = Date.parse(item.published_at || item.reviewed_at || 0) || 0;
    if (nextTime >= prevTime) byKey.set(key, item);
  }
  return [...byKey.values()];
}

function isQualifyingEvidence(item) {
  if (!item || item.revoked) return false;
  if (!item.published) return false;
  if (!item.validated_submission) return false;
  if (!['approved', 'graded'].includes(String(item.review_status || ''))) return false;
  const percent = num(item.result_percent, NaN);
  return Number.isFinite(percent) && percent >= 0 && percent <= 100;
}

function normalizeRules(rules) {
  const source = rules || {};
  return {
    calculation_version: source.calculation_version || DEFAULT_RULES.calculation_version,
    formula_documented: source.formula_documented || DEFAULT_RULES.formula_documented,
    demonstrated_min: num(source.demonstrated_min, DEFAULT_RULES.demonstrated_min),
    proficient_min: num(source.proficient_min, DEFAULT_RULES.proficient_min),
    advanced_min: num(source.advanced_min, DEFAULT_RULES.advanced_min),
    demonstrated_independent: Math.max(1, Math.round(num(source.demonstrated_independent, DEFAULT_RULES.demonstrated_independent))),
    proficient_independent: Math.max(1, Math.round(num(source.proficient_independent, DEFAULT_RULES.proficient_independent))),
    advanced_independent: Math.max(1, Math.round(num(source.advanced_independent, DEFAULT_RULES.advanced_independent))),
  };
}

function calculateSkillCompetency({ skillId, evidence = [], rules, requiredIndependent } = {}) {
  const normalizedRules = normalizeRules(rules);
  const unique = dedupeEvidence(evidence).filter(isQualifyingEvidence);
  const independentTaskIds = [...new Set(unique.filter((row) => row.meets_minimum !== false).map((row) => row.task_id))];
  const mappingIndependent = Math.max(
    1,
    Math.round(num(requiredIndependent, normalizedRules.demonstrated_independent))
  );
  const requiredForDemonstrated = Math.max(normalizedRules.demonstrated_independent, mappingIndependent);

  if (!unique.length) {
    return {
      skill_id: skillId || null,
      level: LEVELS.NOT_ASSESSED,
      percentage: null,
      percentage_available: false,
      independent_assessments: 0,
      evidence_count: 0,
      evidence: [],
      rules: normalizedRules,
      calculation_version: normalizedRules.calculation_version,
      formula_documented: normalizedRules.formula_documented,
      reason: 'NO_APPROVED_EVIDENCE',
    };
  }

  const weightSum = unique.reduce((sum, row) => sum + Math.max(0, num(row.evidence_weight, 1)), 0);
  const weighted = unique.reduce(
    (sum, row) => sum + num(row.result_percent) * Math.max(0, num(row.evidence_weight, 1)),
    0
  );
  const percentage = weightSum > 0 ? round2(weighted / weightSum) : null;
  const minimaMet = unique.every((row) => num(row.result_percent) + 1e-9 >= num(row.minimum_result, 0));
  const independentCount = independentTaskIds.length;

  let level = LEVELS.DEVELOPING;
  let reason = 'EVIDENCE_BELOW_DEMONSTRATED_RULE';
  if (
    percentage != null &&
    minimaMet &&
    percentage + 1e-9 >= normalizedRules.demonstrated_min &&
    independentCount >= requiredForDemonstrated
  ) {
    level = LEVELS.DEMONSTRATED;
    reason = 'DEMONSTRATED_RULES_MET';
    if (
      percentage + 1e-9 >= normalizedRules.advanced_min &&
      independentCount >= normalizedRules.advanced_independent
    ) {
      level = LEVELS.ADVANCED;
      reason = 'ADVANCED_RULES_MET';
    } else if (
      percentage + 1e-9 >= normalizedRules.proficient_min &&
      independentCount >= normalizedRules.proficient_independent
    ) {
      level = LEVELS.PROFICIENT;
      reason = 'PROFICIENT_RULES_MET';
    }
  } else if (!minimaMet) {
    reason = 'MINIMUM_RESULT_NOT_MET';
  } else if (independentCount < requiredForDemonstrated) {
    reason = 'INDEPENDENT_ASSESSMENTS_REQUIRED';
  }

  return {
    skill_id: skillId || null,
    level,
    percentage,
    percentage_available: percentage != null,
    independent_assessments: independentCount,
    evidence_count: unique.length,
    evidence: unique.map((row) => ({
      mapping_id: row.mapping_id,
      task_id: row.task_id,
      task_title: row.task_title || null,
      rubric_criterion_id: row.rubric_criterion_id || null,
      submission_id: row.submission_id,
      rubric_grade_id: row.rubric_grade_id || null,
      evidence_type: row.evidence_type,
      evidence_weight: num(row.evidence_weight, 1),
      expected_level: row.expected_level || null,
      minimum_result: num(row.minimum_result, 0),
      result_percent: round2(row.result_percent),
      review_status: row.review_status,
      is_required_task: row.is_required_task !== false,
      published_at: row.published_at || row.reviewed_at || null,
    })),
    rules: normalizedRules,
    calculation_version: normalizedRules.calculation_version,
    formula_documented: normalizedRules.formula_documented,
    reason,
  };
}

function splitEvidenceByScope(evidence) {
  const rows = evidence || [];
  return {
    mandatory: rows.filter((row) => row.is_required_task !== false),
    optional: rows.filter((row) => row.is_required_task === false),
  };
}

module.exports = {
  CALCULATION_VERSION,
  LEVELS,
  DEFAULT_RULES,
  dedupeEvidence,
  isQualifyingEvidence,
  normalizeRules,
  calculateSkillCompetency,
  splitEvidenceByScope,
};
