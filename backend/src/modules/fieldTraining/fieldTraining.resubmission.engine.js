'use strict';

const ACCEPTED = new Set(['approved', 'graded']);
const REVISION = new Set(['needs_revision', 'rejected']);
const GRADE_POLICIES = Object.freeze(['LATEST', 'HIGHEST', 'FIRST_PASSING']);

function toNumber(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function normalizePolicy(value) {
  const raw = String(value || 'LATEST').trim().toUpperCase();
  return GRADE_POLICIES.includes(raw) ? raw : 'LATEST';
}

function countCompletedAttempts(attempts = []) {
  return (attempts || []).filter((row) => row && row.snapshot_json && row.snapshot_json.is_draft !== true).length;
}

function evaluateResubmission({
  task = {},
  submission = null,
  attempts = [],
  now = new Date(),
} = {}) {
  const reviewStatus = String(submission?.review_status || '').toLowerCase();
  const submitted = Boolean(submission && submission.is_draft !== true);
  const attemptsUsed = Math.max(countCompletedAttempts(attempts), submitted ? 1 : 0);
  const unlimited = Boolean(task.unlimited_attempts);
  const maxAttempts = task.max_attempts == null || task.max_attempts === '' ? null : Number(task.max_attempts);
  const deadline = task.resubmission_deadline ? new Date(task.resubmission_deadline) : null;
  const revisionRequested = REVISION.has(reviewStatus);

  if (!submitted) {
    return {
      allowed: true,
      reason: 'FIRST_SUBMISSION',
      attempts_used: attemptsUsed,
      max_attempts: unlimited ? null : maxAttempts,
      unlimited_attempts: unlimited,
      deadline: deadline ? deadline.toISOString() : null,
    };
  }

  if (ACCEPTED.has(reviewStatus)) {
    return {
      allowed: false,
      reason: 'ACCEPTED_LOCKED',
      attempts_used: attemptsUsed,
      max_attempts: unlimited ? null : maxAttempts,
      unlimited_attempts: unlimited,
      deadline: deadline ? deadline.toISOString() : null,
    };
  }

  if (deadline && now > deadline && !revisionRequested) {
    return {
      allowed: false,
      reason: 'RESUBMISSION_DEADLINE_PASSED',
      attempts_used: attemptsUsed,
      max_attempts: unlimited ? null : maxAttempts,
      unlimited_attempts: unlimited,
      deadline: deadline.toISOString(),
    };
  }

  if (!unlimited && maxAttempts != null && attemptsUsed >= maxAttempts && !revisionRequested) {
    return {
      allowed: false,
      reason: 'ATTEMPT_LIMIT_REACHED',
      attempts_used: attemptsUsed,
      max_attempts: maxAttempts,
      unlimited_attempts: false,
      deadline: deadline ? deadline.toISOString() : null,
    };
  }

  return {
    allowed: true,
    reason: revisionRequested ? 'REVISION_REQUESTED' : 'RESUBMISSION_OPEN',
    attempts_used: attemptsUsed,
    max_attempts: unlimited ? null : maxAttempts,
    unlimited_attempts: unlimited || maxAttempts == null,
    deadline: deadline ? deadline.toISOString() : null,
  };
}

function selectOfficialGrade(attempts = [], policy = 'LATEST', passingThreshold = null) {
  const graded = (attempts || [])
    .map((row) => ({
      attempt_number: row.attempt_number,
      score: toNumber(row.snapshot_json?.manual_score ?? row.manual_score),
      max_score: toNumber(row.snapshot_json?.max_score ?? row.max_score),
      review_status: row.snapshot_json?.review_status || row.review_status || null,
    }))
    .filter((row) => row.score != null && ACCEPTED.has(String(row.review_status || '').toLowerCase()));

  if (!graded.length) return null;
  const selectedPolicy = normalizePolicy(policy);
  if (selectedPolicy === 'HIGHEST') {
    return graded.reduce((best, row) => (row.score > best.score ? row : best));
  }
  if (selectedPolicy === 'FIRST_PASSING') {
    const threshold = toNumber(passingThreshold);
    const passing = graded.find((row) => threshold == null || row.score >= threshold);
    return passing || graded[graded.length - 1];
  }
  return graded[graded.length - 1];
}

function resolveStudentEvaluationState({ submission = null, task = {}, officialScore = null } = {}) {
  if (!submission || submission.is_draft) return 'not_submitted';
  const status = String(submission.review_status || '').toLowerCase();
  if (status === 'needs_revision') return 'revision_requested';
  if (status === 'rejected') return 'failed';
  if (status === 'approved' && task.grading_mode === 'NONE') return 'completed';
  if (ACCEPTED.has(status)) {
    const threshold = toNumber(task.passing_threshold);
    const score = toNumber(officialScore ?? submission.manual_score);
    if (threshold != null && score != null && score < threshold) return 'failed';
    return threshold != null ? 'passed' : 'graded';
  }
  return 'submitted';
}

module.exports = {
  GRADE_POLICIES,
  normalizePolicy,
  evaluateResubmission,
  selectOfficialGrade,
  resolveStudentEvaluationState,
};
