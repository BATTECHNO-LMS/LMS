'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  buildRequiredTaskRows,
  resolveTaskPercent,
  computeTasksComponent,
} = require('../src/modules/fieldTraining/fieldTraining.qualification');

describe('numeric task grades with a missing max score', () => {
  it('does not treat a stored numeric grade as a full mark when max_score is absent', () => {
    const rows = buildRequiredTaskRows({
      tasks: [{ id: 'cv', title: 'Common CV Task', is_required: true, grade_scale: 100 }],
      submissions: [{ task_id: 'cv', review_status: 'graded', manual_score: 8, max_score: null }],
    });
    assert.equal(rows[0].manualScore, 8);
    const resolved = resolveTaskPercent(rows[0]);
    assert.equal(resolved.source, 'NUMERIC_GRADE');
    assert.equal(resolved.percent, 8);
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

  it('averages mandatory numeric grades instead of inflating a low score to 40/40', () => {
    const result = computeTasksComponent(
      {
        requiredTaskRows: [
          { taskId: 'cv', title: 'CV', reviewStatus: 'graded', manualScore: 8, maxScore: null, gradeScale: 100 },
          { taskId: 'a', title: 'A', reviewStatus: null, manualScore: null, maxScore: null },
          { taskId: 'b', title: 'B', reviewStatus: null, manualScore: null, maxScore: null },
        ],
      },
      { tasksWeight: 40, scoringRules: { tasksScoringMode: 'grade_average' } }
    );
    assert.equal(result.details[0].rawScore, 8);
    assert.equal(result.details[0].maxScore, 100);
    assert.equal(result.details[0].submissionStatus, 'SUBMITTED');
    assert.ok(result.points < 40);
    assert.equal(result.averagePercent, 2.67);
  });
});
