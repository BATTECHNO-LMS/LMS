'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../src/modules/fieldTraining/fieldTraining.integrity.engine');

describe('phase 11 academic integrity indicators', () => {
  it('treats shared templates and starter code as exclusions rather than misconduct', () => {
    const template = 'starter layout with shared assignment instructions and common helper function return value';
    const left = `${template} student alpha implemented authentication middleware`;
    const right = `${template} student beta implemented authentication middleware`;
    const comparison = engine.compareSubmissions(left, right, {
      starter_code: 'common helper function return value',
      approved_template: 'starter layout',
      assignment_instructions: 'shared assignment instructions',
      similarity_review_threshold: 0.75,
    });
    assert.ok(comparison.adjusted_score < comparison.raw_score);
    assert.equal(comparison.indicator_only, true);
    assert.equal(comparison.auto_fail, false);
    assert.equal(comparison.external_service_used, false);
  });

  it('does not penalize declared AI use automatically', () => {
    const result = engine.declarationPenalty({
      declaration: { tools_used: 'assistant', own_contribution: 'I wrote the service layer' },
      policy: { ai_use_policy: 'ALLOWED_WITH_DECLARATION', explicit_penalty_requires_human_review: true },
    });
    assert.equal(result.declared_ai_use, true);
    assert.equal(result.automatic_penalty, false);
    assert.equal(result.grade_changed, false);
  });

  it('requires human review before a confirmed issue and keeps generated questions confidential', () => {
    assert.equal(engine.canTransition('UNDER_REVIEW', 'CONFIRMED_ISSUE'), true);
    assert.equal(engine.canTransition('FLAGGED', 'CONFIRMED_ISSUE'), false);
    const stripped = engine.stripConfidential('Explain the design. Model answer: secret rubric text');
    assert.equal(stripped.includes('secret rubric text'), false);
    assert.ok(engine.LIMITATIONS.some((row) => row.includes('not proof of misconduct')));
  });
});
