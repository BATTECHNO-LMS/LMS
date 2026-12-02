import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const budgetsPath = path.join(
  root,
  '..',
  'docs',
  'refactoring',
  'phase-06',
  'manifests',
  'network-budgets.json'
);

describe('network regression budgets', () => {
  test('budget file exists with dashboard request ceilings', () => {
    assert.ok(fs.existsSync(budgetsPath), 'network-budgets.json missing');
    const budgets = JSON.parse(fs.readFileSync(budgetsPath, 'utf8'));
    assert.ok(budgets.studentDashboardMaxInitialRequests >= 1);
    assert.ok(budgets.adminDashboardMaxInitialRequests >= 1);
    assert.equal(budgets.maxEquivalentSseConnectionsPerView, 1);
    assert.equal(budgets.maxSafeGetRetriesPerRequest, 1);
    assert.equal(budgets.maxMutationRetries, 0);
  });
});
