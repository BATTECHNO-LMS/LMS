'use strict';

const DEFAULT_RULES = Object.freeze({
  MULTIPLE_OVERDUE_MANDATORY: { enabled: true, min_count: 2 },
  REPEATED_FAILED_ATTEMPTS: { enabled: true, min_count: 2 },
  EXTENDED_INACTIVITY: { enabled: true, days: 14 },
  DELAYED_MILESTONES: { enabled: true, days: 7 },
  APPROACHING_TRAINING_DEADLINE: { enabled: true, days: 7 },
  MISSING_REQUIRED_ASSESSMENTS: { enabled: true },
  PROGRESS_GAP: { enabled: true, max_completion_rate: 0.5 },
});

function daysBetween(from, to) {
  if (!from || !to) return null;
  const a = new Date(from);
  const b = new Date(to);
  if (Number.isNaN(a.getTime()) || Number.isNaN(b.getTime())) return null;
  return Math.floor((b.getTime() - a.getTime()) / 86400000);
}

function ruleFor(rules, code) {
  const source = rules?.[code] || {};
  return { ...DEFAULT_RULES[code], ...source, enabled: source.enabled !== false && DEFAULT_RULES[code]?.enabled !== false };
}

function warning(code, severity, title, conditions, records) {
  return {
    indicator_code: code,
    severity,
    title,
    trigger: {
      conditions,
      supporting_records: records,
      optional_tasks_excluded: true,
      automatic_penalty: false,
      protected_characteristics_used: false,
    },
  };
}

function evaluateStudentWarnings(studentState, rules = {}, asOf = new Date()) {
  const instances = studentState.instances || [];
  const mandatory = instances.filter((row) => row.requirement === 'MANDATORY');
  const optional = instances.filter((row) => row.requirement === 'OPTIONAL');
  const results = [];

  const overdueRule = ruleFor(rules, 'MULTIPLE_OVERDUE_MANDATORY');
  const overdue = mandatory.filter((row) => row.overdue);
  if (overdueRule.enabled && overdue.length >= Number(overdueRule.min_count || 2)) {
    results.push(
      warning(
        'MULTIPLE_OVERDUE_MANDATORY',
        'HIGH',
        'Multiple overdue mandatory tasks',
        [`${overdue.length} mandatory assignment instances are overdue`, `threshold ${overdueRule.min_count}`],
        overdue.map((row) => ({ task_id: row.task_id, due_date: row.due_date, submission_id: row.submission?.id || null }))
      )
    );
  }

  const failedRule = ruleFor(rules, 'REPEATED_FAILED_ATTEMPTS');
  const failed = mandatory.filter((row) => row.failed || Number(row.failed_attempt_count || 0) > 0);
  const failedCount = failed.reduce((sum, row) => sum + Math.max(1, Number(row.failed_attempt_count || (row.failed ? 1 : 0))), 0);
  if (failedRule.enabled && failedCount >= Number(failedRule.min_count || 2)) {
    results.push(
      warning(
        'REPEATED_FAILED_ATTEMPTS',
        'HIGH',
        'Repeated failed attempts',
        [`${failedCount} failed mandatory attempts`, `threshold ${failedRule.min_count}`],
        failed.map((row) => ({ task_id: row.task_id, submission_id: row.submission?.id || null, review_status: row.review_status }))
      )
    );
  }

  const inactivityRule = ruleFor(rules, 'EXTENDED_INACTIVITY');
  const lastActivity = studentState.last_activity_at || studentState.training_started_at;
  const inactiveDays = daysBetween(lastActivity, asOf);
  if (inactivityRule.enabled && inactiveDays != null && inactiveDays >= Number(inactivityRule.days || 14) && mandatory.some((row) => !row.passed)) {
    results.push(
      warning(
        'EXTENDED_INACTIVITY',
        'MEDIUM',
        'Extended inactivity',
        [`No qualifying task activity for ${inactiveDays} days`, `threshold ${inactivityRule.days} days`],
        [{ last_activity_at: lastActivity, application_id: studentState.application_id }]
      )
    );
  }

  const milestoneRule = ruleFor(rules, 'DELAYED_MILESTONES');
  const delayed = (studentState.milestones || []).filter((row) => row.delayed);
  if (milestoneRule.enabled && delayed.length) {
    results.push(
      warning(
        'DELAYED_MILESTONES',
        'MEDIUM',
        'Delayed milestones',
        [`${delayed.length} milestone stages remain incomplete after ${milestoneRule.days} days`],
        delayed.map((row) => ({ stage_id: row.stage_id, title: row.title, incomplete_task_ids: row.incomplete_task_ids }))
      )
    );
  }

  const deadlineRule = ruleFor(rules, 'APPROACHING_TRAINING_DEADLINE');
  const daysToEnd = daysBetween(asOf, studentState.end_date);
  const incompleteMandatory = mandatory.filter((row) => !row.passed);
  if (
    deadlineRule.enabled &&
    daysToEnd != null &&
    daysToEnd >= 0 &&
    daysToEnd <= Number(deadlineRule.days || 7) &&
    incompleteMandatory.length
  ) {
    results.push(
      warning(
        'APPROACHING_TRAINING_DEADLINE',
        'HIGH',
        'Approaching training deadline',
        [`Training ends in ${daysToEnd} days`, `${incompleteMandatory.length} mandatory assignments remain incomplete`],
        incompleteMandatory.map((row) => ({ task_id: row.task_id, due_date: row.due_date }))
      )
    );
  }

  const assessmentRule = ruleFor(rules, 'MISSING_REQUIRED_ASSESSMENTS');
  const missingAssessments = studentState.missing_assessments || [];
  if (assessmentRule.enabled && missingAssessments.length) {
    results.push(
      warning(
        'MISSING_REQUIRED_ASSESSMENTS',
        'MEDIUM',
        'Missing required assessments',
        missingAssessments.map((row) => `${row.type} assessment is required and has no submitted attempt`),
        missingAssessments
      )
    );
  }

  const progressRule = ruleFor(rules, 'PROGRESS_GAP');
  const passedMandatory = mandatory.filter((row) => row.passed).length;
  const completion = mandatory.length ? passedMandatory / mandatory.length : null;
  if (
    progressRule.enabled &&
    completion != null &&
    completion + 1e-9 < Number(progressRule.max_completion_rate || 0.5)
  ) {
    results.push(
      warning(
        'PROGRESS_GAP',
        'MEDIUM',
        'Significant gap in required training progress',
        [
          `Mandatory completion rate ${Math.round(completion * 1000) / 10}%`,
          `threshold ${Number(progressRule.max_completion_rate || 0.5) * 100}%`,
          `optional instances ignored: ${optional.length}`,
        ],
        mandatory.filter((row) => !row.passed).map((row) => ({ task_id: row.task_id, review_status: row.review_status }))
      )
    );
  }

  return results;
}

function optionalOverdueDoesNotWarn(instances, rules, asOf) {
  const onlyOptionalOverdue = (instances || []).every(
    (row) => row.requirement !== 'MANDATORY' || !row.overdue
  );
  if (!onlyOptionalOverdue) return false;
  const warnings = evaluateStudentWarnings({ instances, last_activity_at: asOf, training_started_at: asOf }, rules, asOf);
  return !warnings.some((row) => row.indicator_code === 'MULTIPLE_OVERDUE_MANDATORY' || row.indicator_code === 'PROGRESS_GAP');
}

module.exports = {
  DEFAULT_RULES,
  evaluateStudentWarnings,
  optionalOverdueDoesNotWarn,
};
