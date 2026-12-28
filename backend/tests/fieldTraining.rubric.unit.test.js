'use strict';

const { describe, test } = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../src/modules/fieldTraining/fieldTraining.rubric.engine');

const criteria = [
  { id: 'c1', criterion_name: 'Accuracy', max_marks: 10, weight: 60, student_visible: true, is_mandatory: true, grader_instructions: 'private' },
  { id: 'c2', criterion_name: 'Clarity', max_marks: 5, weight: 40, student_visible: false, acceptance_conditions: 'Readable structure' },
];

describe('field training rubric engine', () => {
  test('rejects invalid weights and incomplete totals before publication', () => {
    const invalid = engine.validateRubricDefinition(
      [{ criterion_name: 'Only', weight: 140, max_marks: 10 }],
      { requireCompleteWeights: true }
    );
    assert.equal(invalid.valid, false);
    assert.ok(invalid.errors.some((error) => error.code === 'INVALID_WEIGHT' || error.code === 'WEIGHTS_EXCEED_100'));

    const incomplete = engine.validateRubricDefinition(
      [{ criterion_name: 'Partial', weight: 40, max_marks: 10 }],
      { requireCompleteWeights: true }
    );
    assert.equal(incomplete.valid, false);
    assert.ok(incomplete.errors.some((error) => error.code === 'WEIGHTS_MUST_TOTAL_100'));
  });

  test('calculates deterministic normalized scores on the existing 100-point scale', () => {
    const result = engine.calculateRubricScore({
      criteria,
      scores: { c1: { score: 8 }, c2: { score: 5 } },
      gradeScale: 100,
      requireComplete: true,
    });
    assert.equal(result.valid, true);
    assert.equal(result.percent, 88);
    assert.equal(result.normalized_score, 88);
  });

  test('rejects out-of-range criterion marks', () => {
    const result = engine.calculateRubricScore({
      criteria,
      scores: { c1: { score: 12 }, c2: { score: 5 } },
      requireComplete: true,
    });
    assert.equal(result.valid, false);
    assert.ok(result.errors.some((error) => error.code === 'SCORE_OUT_OF_RANGE'));
  });

  test('normalizes the weighted percent onto a custom task grading scale', () => {
    const result = engine.calculateRubricScore({
      criteria,
      scores: { c1: { score: 8 }, c2: { score: 5 } },
      gradeScale: 20,
      requireComplete: true,
    });
    assert.equal(result.valid, true);
    assert.equal(result.percent, 88);
    assert.equal(result.normalized_score, 17.6);
    assert.equal(result.max_score, 20);
  });

  test('student-facing criteria omit grader instructions and unpublished items', () => {
    const visible = engine.publicCriteria(criteria);
    assert.equal(visible.length, 1);
    assert.equal(visible[0].criterion_name, 'Accuracy');
    assert.equal(visible[0].grader_instructions, undefined);
    assert.equal(engine.containsConfidentialMaterial({ evaluation_criteria: visible }), false);
    assert.equal(engine.containsConfidentialMaterial({ model_answer: 'secret' }), true);
  });
});
