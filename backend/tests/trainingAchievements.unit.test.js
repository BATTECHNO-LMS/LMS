const test = require('node:test');
const assert = require('node:assert/strict');

test('historical summarize keeps categories separate', () => {
  const { summarizeHistorical } = require('../src/modules/public/historicalAchievements.service');
  const summary = summarizeHistorical([
    {
      id: '1',
      category: 'btec_it',
      trainees: 10,
      completedTrainees: 8,
      lettersIssued: 7,
      completedHours: 100,
      practicalProjects: 2,
    },
    {
      id: '2',
      category: 'field_training',
      trainees: 5,
      completedTrainees: 5,
      lettersIssued: 5,
      completedHours: 40,
      practicalProjects: null,
    },
  ]);
  assert.equal(summary.totals.trainees, 15);
  assert.equal(summary.byCategory.length, 2);
  const btec = summary.byCategory.find((c) => c.category === 'btec_it');
  assert.equal(btec.trainees, 10);
});

test('training achievements cache export exists', () => {
  const mod = require('../src/modules/public/trainingAchievements.service');
  assert.equal(typeof mod.getTrainingAchievementsPublic, 'function');
  assert.equal(typeof mod._resetTrainingAchievementsCache, 'function');
});
