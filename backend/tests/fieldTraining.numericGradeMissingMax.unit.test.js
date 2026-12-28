'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  buildRequiredTaskRows,
  resolveTaskPercent,
  computeTasksComponent,
} = require('../src/modules/fieldTraining/fieldTraining.qualification');
const { resolveReviewMaxScore } = require('../src/modules/fieldTraining/fieldTraining.reviewScore');

describe('numeric task grades with a missing max score', () => {
  it('preserves the historical interpretation of a legacy grade stored without max_score', () => {
    const rows = buildRequiredTaskRows({
      tasks: [{ id: 'cv', title: 'Common CV Task', is_required: true, grade_scale: 100 }],
      submissions: [{ task_id: 'cv', review_status: 'graded', manual_score: 87, max_score: null }],
    });
    assert.equal(rows[0].manualScore, 87);
    const resolved = resolveTaskPercent(rows[0]);
    assert.equal(resolved.source, 'APPROVED_WITHOUT_NUMERIC_GRADE');
    assert.equal(resolved.percent, 100);

    const result = computeTasksComponent(
      {
        requiredTaskRows: [
          rows[0],
          { taskId: 'a', title: 'A', reviewStatus: null, manualScore: null, maxScore: null },
        ],
      },
      { tasksWeight: 40, scoringRules: { tasksScoringMode: 'grade_average' } }
    );
    assert.equal(result.details[0].rawScore, 87);
    assert.equal(result.details[0].maxScore, null);
    assert.equal(result.details[0].legacyMissingMaxScore, true);
    assert.equal(result.details[0].submissionStatus, 'SUBMITTED');
    assert.equal(result.points, 20);
  });

  it('keeps approved work without a numeric grade eligible for the historical full-credit path', () => {
    const resolved = resolveTaskPercent({
      reviewStatus: 'approved',
      manualScore: null,
      maxScore: null,
    });
    assert.equal(resolved.source, 'APPROVED_WITHOUT_NUMERIC_GRADE');
    assert.equal(resolved.percent, 100);
  });

  it('stores an explicit max score for every new numeric grade', () => {
    const submission = { field_training_tasks: { grade_scale: 20 } };
    assert.equal(resolveReviewMaxScore({ manual_score: 8 }, submission), 20);
    assert.equal(resolveReviewMaxScore({ manual_score: 8, max_score: null }, submission), 20);
    assert.equal(resolveReviewMaxScore({ manual_score: 8, max_score: 0 }, submission), 20);
    assert.equal(resolveReviewMaxScore({ manual_score: 8, max_score: 10 }, submission), 10);
    assert.equal(resolveReviewMaxScore({ manual_score: 8 }, {}), 100);
    assert.equal(resolveReviewMaxScore({ max_score: null }, { manual_score: 8, max_score: 10 }), undefined);
    assert.throws(() => resolveReviewMaxScore({ manual_score: 21 }, submission), /cannot exceed/);
  });

  it('averages mandatory numeric grades instead of inflating a low score to 40/40', () => {
    const maxScore = resolveReviewMaxScore({ manual_score: 8 }, { field_training_tasks: { grade_scale: 100 } });
    const result = computeTasksComponent(
      {
        requiredTaskRows: [
          { taskId: 'cv', title: 'CV', reviewStatus: 'graded', manualScore: 8, maxScore, gradeScale: 100 },
          { taskId: 'a', title: 'A', reviewStatus: null, manualScore: null, maxScore: null },
          { taskId: 'b', title: 'B', reviewStatus: null, manualScore: null, maxScore: null },
        ],
      },
      { tasksWeight: 40, scoringRules: { tasksScoringMode: 'grade_average' } }
    );
    assert.equal(result.details[0].rawScore, 8);
    assert.equal(result.details[0].maxScore, 100);
    assert.equal(result.details[0].source, 'NUMERIC_GRADE');
    assert.equal(result.details[0].submissionStatus, 'SUBMITTED');
    assert.ok(result.points < 40);
    assert.equal(result.averagePercent, 2.67);
  });
});
