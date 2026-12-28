'use strict';

const ACCEPTED = Object.freeze(['approved', 'graded']);
const AWAITING = Object.freeze(['pending', 'submitted', 'under_review']);

const METRIC_DEFINITIONS = Object.freeze({
  unique_students: 'Distinct approved students who have at least one applicable assignment instance after filters.',
  total_applicable_assignments: 'Assignment instances whose effective requirement is MANDATORY or OPTIONAL. NOT_APPLICABLE instances are excluded.',
  mandatory_assignments: 'Applicable assignment instances with effective requirement MANDATORY.',
  optional_assignments: 'Applicable assignment instances with effective requirement OPTIONAL.',
  submitted_tasks: 'Assignment instances with a non-draft submission.',
  awaiting_grading: 'Submitted assignment instances whose review status is pending, submitted, or under_review.',
  passed_tasks: 'Assignment instances accepted as approved or graded, and meeting the task passing threshold when a numeric score and threshold both exist.',
  failed_tasks: 'Assignment instances with review status rejected, or accepted with a numeric score below a configured task passing threshold.',
  overdue_mandatory_tasks: 'Mandatory assignment instances whose due date is before the as-of date and that are not passed.',
  resubmissions: 'Assignment instances with more than one recorded submission attempt.',
  average_task_scores: 'Mean normalized published score of graded or approved instances that have a numeric score. Null when the denominator is zero.',
  average_grading_turnaround_hours: 'Mean hours from submitted_at to reviewed_at for reviewed instances. Null when the denominator is zero.',
  completion_rate: 'Passed mandatory instances divided by mandatory instances. Null when there are no mandatory instances. Optional tasks are excluded.',
  milestone_delays: 'Student-milestone pairs whose milestone stage is incomplete after the configured delay.',
  competency_gaps: 'Current mandatory competency snapshots at NOT_ASSESSED or DEVELOPING.',
});

function num(value, fallback = null) {
  if (value == null || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function round2(value) {
  return Math.round(num(value, 0) * 100) / 100;
}

function dateOnly(value) {
  if (!value) return null;
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function matchesDateRange(instance, dateFrom, dateTo) {
  if (!dateFrom && !dateTo) return true;
  const from = dateOnly(dateFrom);
  const to = dateOnly(dateTo);
  const candidates = [dateOnly(instance.due_date), dateOnly(instance.submission?.submitted_at)].filter(Boolean);
  if (!candidates.length) return true;
  return candidates.some((day) => (!from || day >= from) && (!to || day <= to));
}

function scorePercent(submission) {
  const score = num(submission?.manual_score);
  const max = num(submission?.max_score);
  if (score == null || !(max > 0)) return null;
  return round2((score / max) * 100);
}

function classifyInstance(instance, asOfDate) {
  const submission = instance.submission && instance.submission.is_draft !== true ? instance.submission : null;
  const status = submission?.review_status || null;
  const percent = scorePercent(submission);
  const threshold = num(instance.passing_threshold);
  const accepted = ACCEPTED.includes(String(status || ''));
  const thresholdMiss = accepted && threshold != null && percent != null && percent + 1e-9 < threshold;
  const passed = accepted && !thresholdMiss;
  const failed = status === 'rejected' || thresholdMiss;
  const submitted = Boolean(submission);
  const awaiting = submitted && AWAITING.includes(String(status || ''));
  const due = dateOnly(instance.due_date);
  const overdue =
    instance.requirement === 'MANDATORY' && due && asOfDate && due < asOfDate && !passed;
  const attempts = Number(instance.attempt_count || 0);
  return {
    ...instance,
    submitted,
    awaiting_grading: awaiting,
    passed,
    failed,
    overdue,
    resubmission: attempts > 1,
    score_percent: percent,
    review_status: status,
  };
}

function mean(values) {
  if (!values.length) return null;
  return round2(values.reduce((sum, value) => sum + value, 0) / values.length);
}

function aggregateMetrics(instances, extras = {}) {
  const asOfDate = extras.asOfDate || dateOnly(new Date());
  const rows = (instances || []).map((row) => classifyInstance(row, asOfDate));
  const applicable = rows.filter((row) => row.requirement === 'MANDATORY' || row.requirement === 'OPTIONAL');
  const mandatory = applicable.filter((row) => row.requirement === 'MANDATORY');
  const optional = applicable.filter((row) => row.requirement === 'OPTIONAL');
  const scored = applicable.filter((row) => row.passed || row.failed || ACCEPTED.includes(String(row.review_status || '')));
  const scoreValues = scored.map((row) => row.score_percent).filter((value) => value != null);
  const turnaround = applicable
    .filter((row) => row.submission?.submitted_at && row.submission?.reviewed_at)
    .map((row) => (new Date(row.submission.reviewed_at) - new Date(row.submission.submitted_at)) / 36e5)
    .filter((value) => Number.isFinite(value) && value >= 0);
  const passedMandatory = mandatory.filter((row) => row.passed).length;

  return {
    definitions: METRIC_DEFINITIONS,
    unique_students: new Set(applicable.map((row) => row.student_id)).size,
    assignment_instances: applicable.length,
    total_applicable_assignments: applicable.length,
    mandatory_assignments: mandatory.length,
    optional_assignments: optional.length,
    submitted_tasks: applicable.filter((row) => row.submitted).length,
    awaiting_grading: applicable.filter((row) => row.awaiting_grading).length,
    passed_tasks: applicable.filter((row) => row.passed).length,
    failed_tasks: applicable.filter((row) => row.failed).length,
    overdue_mandatory_tasks: mandatory.filter((row) => row.overdue).length,
    resubmissions: applicable.filter((row) => row.resubmission).length,
    average_task_scores: mean(scoreValues),
    average_task_scores_denominator: scoreValues.length,
    average_grading_turnaround_hours: mean(turnaround),
    average_grading_turnaround_denominator: turnaround.length,
    completion_rate: mandatory.length ? round2(passedMandatory / mandatory.length) : null,
    completion_rate_numerator: passedMandatory,
    completion_rate_denominator: mandatory.length,
    milestone_delays: Number(extras.milestoneDelays || 0),
    competency_gaps: Number(extras.competencyGaps || 0),
    denominators: {
      unique_students: 'students',
      assignment_metrics: 'assignment_instances',
      completion_rate: 'mandatory_assignment_instances',
      average_task_scores: 'instances_with_numeric_published_scores',
      average_grading_turnaround_hours: 'reviewed_instances_with_timestamps',
    },
  };
}

function paginate(rows, page = 1, pageSize = 25) {
  const safePage = Math.max(1, Number(page) || 1);
  const safeSize = Math.min(100, Math.max(1, Number(pageSize) || 25));
  const start = (safePage - 1) * safeSize;
  return {
    page: safePage,
    page_size: safeSize,
    total: rows.length,
    rows: rows.slice(start, start + safeSize),
  };
}

module.exports = {
  ACCEPTED,
  METRIC_DEFINITIONS,
  classifyInstance,
  aggregateMetrics,
  paginate,
  dateOnly,
  scorePercent,
  matchesDateRange,
};
