'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  CURRENT_DEFAULT_SCORING_POLICY,
  POLICY_FAMILY,
} = require('../src/modules/fieldTraining/fieldTraining.policy.service');

describe('Field Training FIXED_COMPONENTS 20/20/40/20 characterization', () => {
  it('preserves canonical score components and PRE exclusion', () => {
    assert.equal(CURRENT_DEFAULT_SCORING_POLICY.family, POLICY_FAMILY.FIXED_COMPONENTS_V1);
    assert.equal(CURRENT_DEFAULT_SCORING_POLICY.attendanceMax, 20);
    assert.equal(CURRENT_DEFAULT_SCORING_POLICY.postMax, 20);
    assert.equal(CURRENT_DEFAULT_SCORING_POLICY.tasksMax, 40);
    assert.equal(CURRENT_DEFAULT_SCORING_POLICY.behaviorMax, 20);
    assert.equal(CURRENT_DEFAULT_SCORING_POLICY.total, 100);
    assert.equal(CURRENT_DEFAULT_SCORING_POLICY.preAssessmentInScore, false);
    assert.equal(CURRENT_DEFAULT_SCORING_POLICY.hoursInScore, false);
    assert.equal(
      CURRENT_DEFAULT_SCORING_POLICY.attendanceMax +
        CURRENT_DEFAULT_SCORING_POLICY.postMax +
        CURRENT_DEFAULT_SCORING_POLICY.tasksMax +
        CURRENT_DEFAULT_SCORING_POLICY.behaviorMax,
      100
    );
  });
});
