'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('fs');
const path = require('path');

describe('training achievements public API wiring', () => {
  it('frontend endpoint uses /api/v1/public/training-achievements', () => {
    const endpoints = fs.readFileSync(
      path.join(__dirname, '../../frontend/src/services/endpoints.js'),
      'utf8'
    );
    assert.match(endpoints, /trainingAchievements:\s*`\$\{API_V\}\/public\/training-achievements`/);
    assert.doesNotMatch(
      endpoints,
      /trainingAchievements:\s*['"]\/public\/training-achievements['"]/
    );
  });

  it('hook consumes versioned endpoint helper', () => {
    const hook = fs.readFileSync(
      path.join(__dirname, '../../frontend/src/features/homepage/useTrainingAchievements.js'),
      'utf8'
    );
    assert.match(hook, /endpoints\.public\.trainingAchievements/);
    assert.doesNotMatch(hook, /get\(['"]\/public\/training-achievements['"]\)/);
  });

  it('repository keeps archived/completed FT statuses eligible via approved applications', () => {
    const repo = fs.readFileSync(
      path.join(__dirname, '../src/modules/public/trainingAchievements.repository.js'),
      'utf8'
    );
    assert.match(repo, /fta\.status = 'approved'::field_training_application_status/);
    assert.match(repo, /completed_training_hours/);
    assert.match(repo, /field_training_completion_letters/);
    assert.match(repo, /COALESCE\(o\.university_id, u\.primary_university_id\)/);
  });
});
