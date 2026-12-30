'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

describe('registration university catalog eligibility', () => {
  it('lists active universities without requiring email domains, agreements, or opportunities', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../src/modules/auth/auth.repository.js'),
      'utf8'
    );
    const start = src.indexOf('function registrationUniversitiesWhere');
    assert.ok(start >= 0, 'registrationUniversitiesWhere must exist');
    const body = src.slice(start, src.indexOf('module.exports', start));
    assert.match(body, /status:\s*'active'/);
    assert.match(body, /publicUniversityNotExcludedWhere/);
    const exclusion = fs.readFileSync(
      path.join(__dirname, '../src/shared/universities/publicUniversityExclusion.js'),
      'utf8'
    );
    assert.match(exclusion, /\{ code: null \}/);
    assert.match(exclusion, /\{ website: null \}/);
    assert.doesNotMatch(body, /university_email_domains/);
    assert.doesNotMatch(body, /partnership_state/);
    assert.doesNotMatch(body, /field_training_opportunities/);
    assert.doesNotMatch(body, /take:\s*\d+/);
  });

  it('does not cache the public registration catalog', () => {
    const src = fs.readFileSync(
      path.join(__dirname, '../src/modules/auth/auth.controller.js'),
      'utf8'
    );
    assert.match(src, /async function registrationUniversities[\s\S]*Cache-Control['"],\s*['"]no-store['"]/);
  });
});
