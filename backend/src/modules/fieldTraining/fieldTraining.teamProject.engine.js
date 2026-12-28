'use strict';

const DEFAULT_ROLES = Object.freeze([
  'FULL_STACK_DEVELOPER',
  'FRONTEND_DEVELOPER',
  'BACKEND_DEVELOPER',
  'CYBERSECURITY_ENGINEER',
  'AI_ENGINEER',
  'COMPUTER_SCIENCE_ENGINEER',
  'QA_ENGINEER',
  'PROJECT_COORDINATOR',
]);

const KANBAN = Object.freeze(['TODO', 'IN_PROGRESS', 'REVIEW', 'DONE']);

function num(value, fallback = null) {
  if (value == null || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function round2(value) {
  return Math.round(num(value, 0) * 100) / 100;
}

function normalizeWeights(teamWeight, individualWeight) {
  let team = num(teamWeight, 0.4);
  let individual = num(individualWeight, 0.6);
  if (team > 1 || individual > 1) {
    team /= 100;
    individual /= 100;
  }
  if (team < 0 || individual < 0 || Math.abs(team + individual - 1) > 0.001) {
    const error = new Error('Team and individual weights must be non-negative and sum to 1');
    error.statusCode = 400;
    throw error;
  }
  return { team_score_weight: round2(team), individual_score_weight: round2(individual) };
}

function combineScores(teamScore, individualScore, weights) {
  const normalized = normalizeWeights(weights.team_score_weight, weights.individual_score_weight);
  if (teamScore == null || individualScore == null) return null;
  return round2(num(teamScore) * normalized.team_score_weight + num(individualScore) * normalized.individual_score_weight);
}

function averageIndividualComponents(input = {}) {
  const values = [
    input.responsibilities_score,
    input.deliverables_score,
    input.technical_understanding_score,
    input.instructor_evaluation_score,
  ]
    .map((value) => num(value))
    .filter((value) => value != null);
  if (!values.length) return num(input.individual_score);
  return round2(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function contributionAssessment(input = {}) {
  return {
    commit_count_recorded: num(input.commit_count_recorded),
    commit_count_used_as_quality: false,
    verified_evidence: Boolean(String(input.contribution_evidence || '').trim()),
    individual_score: averageIndividualComponents(input),
    quality_basis: ['responsibilities', 'deliverables', 'verified_evidence', 'technical_understanding', 'instructor_evaluation', 'rubric'],
  };
}

function membershipSnapshot(members) {
  return (members || [])
    .filter((row) => row.status === 'ACTIVE')
    .map((row) => ({
      student_id: row.student_id,
      role_code: row.role_code,
      responsibilities: row.responsibilities || null,
    }));
}

function canAccessTeamSubmission({ requesterStudentId, requesterTeamId, submissionTeamId, isStaff }) {
  if (isStaff) return true;
  return Boolean(requesterStudentId && requesterTeamId && requesterTeamId === submissionTeamId);
}

function milestoneUnlocked(milestones, milestoneId) {
  const ordered = [...(milestones || [])].sort((a, b) => a.sort_order - b.sort_order);
  const index = ordered.findIndex((row) => row.id === milestoneId);
  if (index <= 0) return true;
  return ordered.slice(0, index).every((row) => row.status === 'COMPLETE');
}

function progressIndicators({ tasks = [], submissions = [], milestones = [] }) {
  const done = tasks.filter((row) => row.kanban_status === 'DONE').length;
  return {
    tasks_total: tasks.length,
    tasks_done: done,
    submissions_current: submissions.filter((row) => row.is_current).length,
    milestones_complete: milestones.filter((row) => row.status === 'COMPLETE').length,
    milestones_total: milestones.length,
    completion_ratio: tasks.length ? round2(done / tasks.length) : null,
  };
}

module.exports = {
  DEFAULT_ROLES,
  KANBAN,
  normalizeWeights,
  combineScores,
  averageIndividualComponents,
  contributionAssessment,
  membershipSnapshot,
  canAccessTeamSubmission,
  milestoneUnlocked,
  progressIndicators,
};
