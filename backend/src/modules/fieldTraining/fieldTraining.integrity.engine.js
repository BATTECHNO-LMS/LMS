'use strict';

const CASE_STATUSES = Object.freeze([
  'FLAGGED',
  'UNDER_REVIEW',
  'CLARIFICATION_REQUESTED',
  'REVIEWED_NO_ISSUE',
  'CONFIRMED_ISSUE',
  'CLOSED',
  'REOPENED',
]);

const AI_USE_POLICIES = Object.freeze(['ALLOWED_WITH_DECLARATION', 'RESTRICTED', 'PROHIBITED']);

const DEFAULT_COMMON_PATTERNS = Object.freeze([
  'function',
  'return',
  'const',
  'let',
  'var',
  'import',
  'export',
  'class',
  'public static void main',
  'console.log',
  'if __name__',
  'select',
  'from',
  'where',
]);

const LIMITATIONS = Object.freeze([
  'Similarity is a local review indicator, not proof of misconduct.',
  'Shared starter code, templates, instructions, reference material, and common programming patterns are excluded before scoring.',
  'Team submissions can legitimately overlap and are marked as team context.',
  'Declared AI use is not an automatic penalty.',
  'No external similarity service receives private student submissions.',
  'Repository activity and similarity percentages never change grades by themselves.',
  'Short submissions and boilerplate-heavy work can produce unstable percentages.',
]);

const TRANSITIONS = Object.freeze({
  FLAGGED: ['UNDER_REVIEW', 'CLARIFICATION_REQUESTED', 'CLOSED'],
  UNDER_REVIEW: ['CLARIFICATION_REQUESTED', 'REVIEWED_NO_ISSUE', 'CONFIRMED_ISSUE', 'CLOSED'],
  CLARIFICATION_REQUESTED: ['UNDER_REVIEW', 'REVIEWED_NO_ISSUE', 'CONFIRMED_ISSUE'],
  REVIEWED_NO_ISSUE: ['CLOSED', 'REOPENED'],
  CONFIRMED_ISSUE: ['CLOSED', 'REOPENED'],
  CLOSED: ['REOPENED'],
  REOPENED: ['UNDER_REVIEW', 'CLARIFICATION_REQUESTED', 'REVIEWED_NO_ISSUE', 'CONFIRMED_ISSUE', 'CLOSED'],
});

function normalizeText(value) {
  return String(value || '')
    .toLowerCase()
    .replace(/\/\*[\s\S]*?\*\//g, ' ')
    .replace(/\/\/.*$/gm, ' ')
    .replace(/[^a-z0-9\u0600-\u06ff\s]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function stripPhrases(text, phrases) {
  let next = ` ${normalizeText(text)} `;
  for (const phrase of phrases || []) {
    const normalized = normalizeText(phrase);
    if (!normalized) continue;
    next = next.split(normalized).join(' ');
  }
  return next.replace(/\s+/g, ' ').trim();
}

function tokens(text) {
  return normalizeText(text).split(' ').filter(Boolean);
}

function shingles(text, size = 5) {
  const words = tokens(text);
  if (words.length < size) return new Set(words);
  const set = new Set();
  for (let i = 0; i <= words.length - size; i += 1) {
    set.add(words.slice(i, i + size).join(' '));
  }
  return set;
}

function jaccard(left, right) {
  if (!left.size && !right.size) return 0;
  let intersection = 0;
  for (const item of left) {
    if (right.has(item)) intersection += 1;
  }
  const union = left.size + right.size - intersection;
  return union ? intersection / union : 0;
}

function exclusionPhrases(policy = {}) {
  return [
    policy.starter_code,
    policy.approved_template,
    policy.assignment_instructions,
    policy.reference_material,
    ...(Array.isArray(policy.common_patterns_json) ? policy.common_patterns_json : DEFAULT_COMMON_PATTERNS),
    ...DEFAULT_COMMON_PATTERNS,
  ].filter(Boolean);
}

function indicatorLevel(score, threshold = 0.75) {
  if (score >= Number(threshold || 0.75)) return 'HIGH';
  if (score >= 0.45) return 'MODERATE';
  return 'LOW';
}

function compareSubmissions(leftText, rightText, policy = {}, options = {}) {
  const phrases = exclusionPhrases(policy);
  const raw = jaccard(shingles(leftText), shingles(rightText));
  const adjusted = jaccard(shingles(stripPhrases(leftText, phrases)), shingles(stripPhrases(rightText, phrases)));
  return {
    raw_score: Number(raw.toFixed(4)),
    adjusted_score: Number(adjusted.toFixed(4)),
    indicator_level: indicatorLevel(adjusted, policy.similarity_review_threshold),
    exclusions: {
      starter_code: Boolean(policy.starter_code),
      approved_template: Boolean(policy.approved_template),
      assignment_instructions: Boolean(policy.assignment_instructions),
      reference_material: Boolean(policy.reference_material),
      common_patterns: true,
    },
    limitations: LIMITATIONS,
    team_context: Boolean(options.teamContext),
    external_service_used: false,
    indicator_only: true,
    auto_fail: false,
    grade_changed: false,
  };
}

function declarationPenalty({ declaration, policy }) {
  return {
    declared_ai_use: Boolean(declaration && String(declaration.tools_used || '').trim()),
    automatic_penalty: false,
    policy_requires_human_review: policy?.explicit_penalty_requires_human_review !== false,
    grade_changed: false,
  };
}

function canTransition(fromStatus, toStatus) {
  return (TRANSITIONS[fromStatus] || []).includes(toStatus);
}

function draftQuestionsFromSubmission(submissionText) {
  const excerpt = String(submissionText || '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 180);
  return [
    `Explain how you implemented this part of your submission: "${excerpt || 'your submitted work'}".`,
    'Which design decision in your submission would you change, and why?',
    'Walk through one edge case your submitted work handles.',
  ];
}

function stripConfidential(text) {
  return String(text || '')
    .replace(/model[_ ]answer[:\s].*$/gim, '[confidential material removed]')
    .replace(/reference answer[:\s].*$/gim, '[confidential material removed]');
}

function studentSafeCase(row) {
  return {
    id: row.id,
    status: row.status,
    task_id: row.task_id,
    submission_id: row.submission_id,
    clarification_requested: row.status === 'CLARIFICATION_REQUESTED',
    student_response: row.student_response || null,
    grade_unchanged: true,
  };
}

module.exports = {
  CASE_STATUSES,
  AI_USE_POLICIES,
  DEFAULT_COMMON_PATTERNS,
  LIMITATIONS,
  TRANSITIONS,
  normalizeText,
  stripPhrases,
  compareSubmissions,
  declarationPenalty,
  canTransition,
  draftQuestionsFromSubmission,
  stripConfidential,
  studentSafeCase,
  indicatorLevel,
};
