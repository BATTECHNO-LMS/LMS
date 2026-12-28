'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const engine = require('../src/modules/fieldTraining/fieldTraining.careerPortfolio.engine');
const pdf = require('../src/modules/fieldTraining/fieldTraining.careerPortfolio.pdf');

describe('phase 12 career portfolio evidence rules', () => {
  it('keeps only demonstrated competencies and never invents proficiency', () => {
    const rows = engine.demonstratedCompetencies([
      { skill_id: 'a', name_en: 'APIs', level: 'DEMONSTRATED', is_current: true, percentage: 80 },
      { skill_id: 'b', name_en: 'Testing', level: 'NOT_ASSESSED', is_current: true, percentage: 10 },
      { skill_id: 'c', name_en: 'Design', level: 'DEVELOPING', is_current: true, percentage: 40 },
    ]);
    assert.equal(rows.length, 1);
    assert.equal(rows[0].level, 'DEMONSTRATED');
    assert.equal(rows[0].source, 'PLATFORM_VERIFIED');
  });

  it('completes readiness only from approved assignment evidence and omits employability scores', () => {
    const readiness = engine.readinessFromEvidence(
      [
        {
          activity_code: 'CV_DEVELOPMENT',
          name_en: 'CV development',
          name_ar: 'السيرة',
          evidence_keywords_json: ['cv'],
          mapped_task_ids: [],
          is_active: true,
        },
      ],
      [{ task_id: 't1', submission_id: 's1', title: 'Write a professional CV', description: '' }]
    );
    assert.equal(readiness[0].complete, true);
    assert.equal(readiness[0].evidence[0].source, 'APPROVED_ASSIGNMENT');
    const incomplete = engine.readinessFromEvidence(
      [
        {
          activity_code: 'INTERVIEW_PREPARATION',
          name_en: 'Interview',
          name_ar: 'مقابلة',
          evidence_keywords_json: ['interview'],
          mapped_task_ids: [],
          is_active: true,
        },
      ],
      [{ task_id: 't1', submission_id: 's1', title: 'Write a professional CV' }]
    );
    assert.equal(incomplete[0].complete, false);
  });

  it('strips private grades and identifiers from public projections and supports RTL PDF HTML', () => {
    const projection = engine.publicProjection(
      {
        student: { name: 'Synthetic Student', university_student_number: 'SECRET' },
        claims: { professional_introduction: 'Student claim' },
        verified: { passed_assignments: [{ title: 'Passed task', manual_score: 99 }] },
        projects: [],
        readiness: [],
        share_sections_json: ['name', 'verified'],
      },
      ['name', 'verified']
    );
    assert.equal(projection.display_name, 'Synthetic Student');
    assert.equal(projection.university_student_number, undefined);
    assert.equal(projection.employability_score, undefined);
    assert.equal(projection.employment_guarantee, false);
    const html = pdf.buildCareerPortfolioHtml(
      {
        student: { name: 'Synthetic Student' },
        claims: { professional_introduction: 'Intro' },
        verified: { passed_assignments: [{ title: 'Passed task' }], competencies: [], certificates: [], training_programs: [] },
        projects: [],
        readiness: [{ name_en: 'CV', name_ar: 'سيرة', complete: true }],
      },
      { locale: 'ar', sections: ['introduction', 'verified', 'readiness'] }
    );
    assert.match(html, /dir="rtl"/);
    assert.doesNotMatch(html, /manual_score|SECRET|employability score of/i);
  });
});
