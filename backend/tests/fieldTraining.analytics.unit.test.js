'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const analytics = require('../src/modules/fieldTraining/fieldTraining.analytics.engine');
const warnings = require('../src/modules/fieldTraining/fieldTraining.warning.engine');

function instance(overrides = {}) {
  return {
    student_id: 's1',
    task_id: 't1',
    requirement: 'MANDATORY',
    due_date: '2026-12-01',
    passing_threshold: 60,
    submission: null,
    attempt_count: 0,
    ...overrides,
  };
}

describe('phase 09 task analytics and explainable warnings', () => {
  it('defines every metric denominator and distinguishes students from assignment instances', () => {
    const metrics = analytics.aggregateMetrics(
      [
        instance({ student_id: 's1', task_id: 't1' }),
        instance({ student_id: 's1', task_id: 't2', requirement: 'OPTIONAL' }),
        instance({ student_id: 's2', task_id: 't1' }),
      ],
      { asOfDate: '2026-12-21' }
    );
    assert.equal(metrics.unique_students, 2);
    assert.equal(metrics.assignment_instances, 3);
    assert.equal(metrics.mandatory_assignments, 2);
    assert.equal(metrics.optional_assignments, 1);
    assert.ok(metrics.definitions.completion_rate.includes('mandatory'));
    assert.equal(metrics.denominators.unique_students, 'students');
    assert.equal(metrics.denominators.assignment_metrics, 'assignment_instances');
  });

  it('computes submitted, awaiting, passed, failed, overdue, and null averages from actual instances', () => {
    const metrics = analytics.aggregateMetrics(
      [
        instance({
          submission: {
            review_status: 'graded',
            manual_score: 80,
            max_score: 100,
            submitted_at: '2026-12-10T00:00:00.000Z',
            reviewed_at: '2026-12-11T00:00:00.000Z',
          },
          attempt_count: 2,
        }),
        instance({
          task_id: 't2',
          submission: { review_status: 'submitted', submitted_at: '2026-12-12T00:00:00.000Z' },
        }),
        instance({
          task_id: 't3',
          submission: { review_status: 'rejected', manual_score: 20, max_score: 100 },
        }),
        instance({ task_id: 't4', due_date: '2026-12-01' }),
      ],
      { asOfDate: '2026-12-21' }
    );
    assert.equal(metrics.submitted_tasks, 3);
    assert.equal(metrics.awaiting_grading, 1);
    assert.equal(metrics.passed_tasks, 1);
    assert.equal(metrics.failed_tasks, 1);
    assert.equal(metrics.overdue_mandatory_tasks, 3);
    assert.equal(metrics.resubmissions, 1);
    assert.equal(metrics.average_task_scores, 50);
    assert.equal(metrics.average_grading_turnaround_hours, 24);
    assert.equal(metrics.completion_rate, 0.25);
  });

  it('returns null averages when denominators are empty instead of fabricating zeros', () => {
    const metrics = analytics.aggregateMetrics([], { asOfDate: '2026-12-21' });
    assert.equal(metrics.average_task_scores, null);
    assert.equal(metrics.average_grading_turnaround_hours, null);
    assert.equal(metrics.completion_rate, null);
    assert.equal(metrics.unique_students, 0);
  });

  it('does not let optional overdue tasks trigger mandatory warnings', () => {
    const instances = [
      analytics.classifyInstance(
        instance({ requirement: 'OPTIONAL', due_date: '2026-12-01', task_id: 'opt-1' }),
        '2026-12-21'
      ),
      analytics.classifyInstance(
        instance({ requirement: 'OPTIONAL', due_date: '2026-12-02', task_id: 'opt-2' }),
        '2026-12-21'
      ),
    ];
    const result = warnings.evaluateStudentWarnings({ instances, last_activity_at: '2026-12-21' }, {}, '2026-12-21');
    assert.equal(result.some((row) => row.indicator_code === 'MULTIPLE_OVERDUE_MANDATORY'), false);
    assert.equal(result.some((row) => row.indicator_code === 'PROGRESS_GAP'), false);
  });

  it('explains mandatory warning triggers with supporting records and no automatic penalty', () => {
    const instances = [
      analytics.classifyInstance(instance({ task_id: 't1', due_date: '2026-12-01' }), '2026-12-21'),
      analytics.classifyInstance(instance({ task_id: 't2', due_date: '2026-12-02' }), '2026-12-21'),
    ];
    const result = warnings.evaluateStudentWarnings(
      { instances, application_id: 'app-1', last_activity_at: '2026-12-20', end_date: '2026-12-25' },
      {},
      '2026-12-21'
    );
    const overdue = result.find((row) => row.indicator_code === 'MULTIPLE_OVERDUE_MANDATORY');
    assert.ok(overdue);
    assert.equal(overdue.trigger.supporting_records.length, 2);
    assert.equal(overdue.trigger.automatic_penalty, false);
    assert.equal(overdue.trigger.protected_characteristics_used, false);
  });

  it('keeps unsubmitted in-range due dates when a date filter is applied', () => {
    assert.equal(
      analytics.matchesDateRange({ due_date: '2026-12-10', submission: null }, '2026-12-01', '2026-12-21'),
      true
    );
    assert.equal(
      analytics.matchesDateRange({ due_date: '2026-11-01', submission: null }, '2026-12-01', '2026-12-21'),
      false
    );
  });

  it('aggregates representative synthetic datasets of 100, 1000, and 5000 students', () => {
    for (const size of [100, 1000, 5000]) {
      const rows = [];
      for (let i = 0; i < size; i += 1) {
        rows.push(instance({ student_id: `s${i}`, task_id: 't1' }));
        rows.push(instance({ student_id: `s${i}`, task_id: 't2', requirement: 'OPTIONAL' }));
      }
      const started = Date.now();
      const metrics = analytics.aggregateMetrics(rows, { asOfDate: '2026-12-21' });
      const elapsed = Date.now() - started;
      assert.equal(metrics.unique_students, size);
      assert.equal(metrics.assignment_instances, size * 2);
      assert.ok(elapsed < 2000, `aggregation for ${size} students took ${elapsed}ms`);
    }
  });
});
