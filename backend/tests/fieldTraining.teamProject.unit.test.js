'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../src/modules/fieldTraining/fieldTraining.teamProject.engine');

describe('phase 10 team projects and contribution assessment', () => {
  it('combines owner-configurable team and individual weights without changing official FT scoring', () => {
    const weights = engine.normalizeWeights(40, 60);
    assert.equal(weights.team_score_weight, 0.4);
    assert.equal(weights.individual_score_weight, 0.6);
    assert.equal(engine.combineScores(80, 90, weights), 86);
  });

  it('does not treat commit counts as contribution quality', () => {
    const assessment = engine.contributionAssessment({
      commit_count_recorded: 120,
      contribution_evidence: 'Implemented the API contract and defended the design in review.',
      responsibilities_score: 80,
      deliverables_score: 85,
      technical_understanding_score: 90,
      instructor_evaluation_score: 88,
    });
    assert.equal(assessment.commit_count_used_as_quality, false);
    assert.equal(assessment.individual_score, 85.75);
    assert.ok(assessment.quality_basis.includes('verified_evidence'));
  });

  it('snapshots membership at submission time and isolates other teams', () => {
    const snapshot = engine.membershipSnapshot([
      { student_id: 's1', role_code: 'BACKEND_DEVELOPER', status: 'ACTIVE' },
      { student_id: 's2', role_code: 'QA_ENGINEER', status: 'LEFT' },
    ]);
    assert.equal(snapshot.length, 1);
    assert.equal(
      engine.canAccessTeamSubmission({
        requesterStudentId: 's3',
        requesterTeamId: 'team-b',
        submissionTeamId: 'team-a',
        isStaff: false,
      }),
      false
    );
  });

  it('unlocks later milestones only after earlier milestones complete', () => {
    const milestones = [
      { id: 'm1', sort_order: 0, status: 'COMPLETE' },
      { id: 'm2', sort_order: 1, status: 'LOCKED' },
    ];
    assert.equal(engine.milestoneUnlocked(milestones, 'm2'), true);
    assert.equal(engine.milestoneUnlocked([{ id: 'm1', sort_order: 0, status: 'OPEN' }, milestones[1]], 'm2'), false);
  });

  it('does not hardcode role availability to a single academic specialization', () => {
    assert.ok(engine.DEFAULT_ROLES.includes('CYBERSECURITY_ENGINEER'));
    assert.ok(engine.DEFAULT_ROLES.includes('AI_ENGINEER'));
    assert.ok(engine.DEFAULT_ROLES.includes('FRONTEND_DEVELOPER'));
  });
});
