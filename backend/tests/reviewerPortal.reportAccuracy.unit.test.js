'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const { analyzeTasks, summarizeApplications } = require('../src/modules/fieldTraining/fieldTrainingReport.aggregations');

describe('analyzeTasks expected submissions', () => {
  it('counts expected tasks per student opportunity, not tasks x all students', () => {
    const tasks = [
      { id: 't1', opportunity_id: 'o1' },
      { id: 't2', opportunity_id: 'o1' },
      { id: 't3', opportunity_id: 'o2' },
    ];
    const students = [
      { application_id: 'a1', opportunity_id: 'o1', application_status: 'approved' },
      { application_id: 'a2', opportunity_id: 'o2', application_status: 'approved' },
      { application_id: 'a3', opportunity_id: 'o2', application_status: 'pending' },
    ];
    const submissions = [
      { application_id: 'a1', review_status: 'approved' },
      { application_id: 'a1', review_status: 'submitted' },
    ];
    const result = analyzeTasks({ tasks, submissions, students });
    assert.equal(result.missing_submissions, 1);
    assert.equal(result.submission_rate, 66.67);
  });

  it('never reports a submission rate above 100%', () => {
    const result = analyzeTasks({
      tasks: [{ id: 't1', opportunity_id: 'o1' }],
      submissions: [
        { application_id: 'a1', review_status: 'submitted' },
        { application_id: 'a1', review_status: 'needs_revision' },
      ],
      students: [{ application_id: 'a1', opportunity_id: 'o1', application_status: 'approved' }],
    });
    assert.equal(result.submission_rate, 100);
  });

  it('returns null (not 0) when no tasks are expected', () => {
    const result = analyzeTasks({ tasks: [], submissions: [], students: [] });
    assert.equal(result.submission_rate, null);
    assert.equal(result.missing_submissions, null);
  });
});

describe('summarizeApplications task rate', () => {
  it('uses the supplied taskRate instead of tasks x approved students', () => {
    const apps = [
      { status: 'approved', training_status: 'in_training' },
      { status: 'approved', training_status: 'in_training' },
    ];
    const summary = summarizeApplications(apps, { submissions: 3, taskRate: 75 });
    assert.equal(summary.task_submission_rate, 75);
    assert.equal(summary.tasks_submitted, 3);
  });

  it('keeps task rate unknown when not supplied', () => {
    const summary = summarizeApplications([{ status: 'approved' }], {});
    assert.equal(summary.task_submission_rate, null);
  });
});
