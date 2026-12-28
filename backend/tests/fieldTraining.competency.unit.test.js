'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../src/modules/fieldTraining/fieldTraining.competency.engine');

function evidence(overrides = {}) {
  return {
    mapping_id: 'map-1',
    skill_id: 'skill-1',
    task_id: 'task-1',
    submission_id: 'sub-1',
    evidence_weight: 1,
    minimum_result: 60,
    result_percent: 80,
    review_status: 'graded',
    published: true,
    validated_submission: true,
    is_required_task: true,
    published_at: '2026-12-21T10:00:00.000Z',
    ...overrides,
  };
}

describe('phase 08 evidence-based competency calculation', () => {
  it('returns not assessed and no percentage when approved evidence is missing', () => {
    const result = engine.calculateSkillCompetency({ skillId: 'skill-1', evidence: [] });
    assert.equal(result.level, 'NOT_ASSESSED');
    assert.equal(result.percentage, null);
    assert.equal(result.percentage_available, false);
  });

  it('does not treat one passing task as proficient or advanced under default independent rules', () => {
    const result = engine.calculateSkillCompetency({
      skillId: 'skill-1',
      evidence: [evidence({ result_percent: 95 })],
    });
    assert.equal(result.level, 'DEMONSTRATED');
    assert.equal(result.percentage, 95);
    assert.notEqual(result.level, 'PROFICIENT');
    assert.notEqual(result.level, 'ADVANCED');
  });

  it('requires configured independent assessments before demonstrated', () => {
    const result = engine.calculateSkillCompetency({
      skillId: 'skill-1',
      evidence: [evidence({ result_percent: 90 })],
      requiredIndependent: 2,
    });
    assert.equal(result.level, 'DEVELOPING');
    assert.equal(result.reason, 'INDEPENDENT_ASSESSMENTS_REQUIRED');
  });

  it('reaches proficient only with enough independent published assessments', () => {
    const result = engine.calculateSkillCompetency({
      skillId: 'skill-1',
      evidence: [
        evidence({ task_id: 'task-1', result_percent: 80 }),
        evidence({ mapping_id: 'map-2', task_id: 'task-2', submission_id: 'sub-2', result_percent: 82 }),
      ],
    });
    assert.equal(result.level, 'PROFICIENT');
    assert.equal(result.independent_assessments, 2);
  });

  it('ignores unpublished, revoked, and duplicate evidence from repeated submissions', () => {
    const unique = engine.dedupeEvidence([
      evidence({ result_percent: 40, published_at: '2026-12-21T09:00:00.000Z' }),
      evidence({ result_percent: 88, published_at: '2026-12-21T11:00:00.000Z' }),
    ]);
    assert.equal(unique.length, 1);
    assert.equal(unique[0].result_percent, 88);

    const ignored = engine.calculateSkillCompetency({
      skillId: 'skill-1',
      evidence: [
        evidence({ published: false, review_status: 'pending' }),
        evidence({ task_id: 'task-2', review_status: 'needs_revision', published: false, revoked: true }),
      ],
    });
    assert.equal(ignored.level, 'NOT_ASSESSED');
    assert.equal(ignored.percentage, null);
  });

  it('keeps optional-task evidence separate from mandatory competency', () => {
    const split = engine.splitEvidenceByScope([
      evidence({ is_required_task: true, result_percent: 70 }),
      evidence({ task_id: 'optional-1', is_required_task: false, result_percent: 99 }),
    ]);
    const mandatory = engine.calculateSkillCompetency({ skillId: 'skill-1', evidence: split.mandatory });
    const optional = engine.calculateSkillCompetency({ skillId: 'skill-1', evidence: split.optional });
    assert.equal(mandatory.percentage, 70);
    assert.equal(optional.percentage, 99);
    assert.equal(mandatory.evidence.length, 1);
    assert.equal(optional.evidence.length, 1);
  });

  it('drops a skill to developing when a mapped minimum result is not met', () => {
    const result = engine.calculateSkillCompetency({
      skillId: 'skill-1',
      evidence: [evidence({ result_percent: 50, minimum_result: 60 })],
    });
    assert.equal(result.level, 'DEVELOPING');
    assert.equal(result.reason, 'MINIMUM_RESULT_NOT_MET');
    assert.equal(result.percentage, 50);
  });
});
