/**
 * Phase 2: Admin FT manage tabs must stay code-split (lazy) except overview.
 */
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const lazySrc = readFileSync(
  path.join(root, 'src/pages/admin/fieldTraining/components/manage/lazyManageTabs.js'),
  'utf8'
);
const pageSrc = readFileSync(
  path.join(root, 'src/pages/admin/fieldTraining/AdminFieldTrainingManagePage.jsx'),
  'utf8'
);
const studentLazy = readFileSync(
  path.join(root, 'src/pages/student/fieldTraining/components/lazyStudentFtTabs.js'),
  'utf8'
);
const authSrc = readFileSync(
  path.join(root, 'src/features/auth/context/AuthContext.jsx'),
  'utf8'
);

describe('Phase 2 lazy FT manage architecture', () => {
  it('lazy-loads heavy manage tabs and keeps overview eager', () => {
    assert.match(lazySrc, /export \{ ManageOverviewTab \}/);
    assert.match(lazySrc, /ManageEvaluationTemplateTab = lazyNamed/);
    assert.match(lazySrc, /ManageAssessmentsTab = lazyNamed/);
    assert.match(pageSrc, /from '\.\/components\/manage\/lazyManageTabs\.js'/);
    assert.match(pageSrc, /<Suspense/);
  });

  it('lazy-loads student FT secondary tabs', () => {
    assert.match(studentLazy, /export \{ StudentOverviewTab \}/);
    assert.match(studentLazy, /StudentPortfolioTab = lazyNamed/);
  });

  it('defers SessionManager and StepUpProvider until authenticated', () => {
    assert.match(authSrc, /lazy\(\(\) =>\s*\n?\s*import\('\.\.\/session\/SessionManager/);
    assert.match(authSrc, /lazy\(\(\) =>\s*\n?\s*import\('\.\.\/mfa\/components\/StepUpProvider/);
    assert.doesNotMatch(authSrc, /import \{ SessionManager \}/);
  });
});
