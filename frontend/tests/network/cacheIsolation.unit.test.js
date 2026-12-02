import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

describe('tenant / account cache isolation', () => {
  test('logout and org switch clear the query cache', () => {
    const src = read('src/features/auth/context/AuthContext.jsx');
    assert.match(src, /qc\.clear\(\)/);
    assert.ok((src.match(/qc\.clear\(\)/g) || []).length >= 3);
    assert.match(src, /setActiveOrganization/);
  });

  test('CMS and onboarding keys are user-scoped', () => {
    const announcements = read('src/components/contentCms/AnnouncementsHost.jsx');
    assert.match(announcements, /user\?\.id/);
    const popups = read('src/components/contentCms/ManagedPopupsHost.jsx');
    assert.match(popups, /user\?\.id/);
    const tour = read('src/components/help/FieldTrainingTourHost.jsx');
    assert.match(tour, /user\?\.id/);
  });

  test('login clears prior private cache before hydrate', () => {
    const src = read('src/features/auth/context/AuthContext.jsx');
    assert.match(src, /qc\.clear\(\);\s*\n\s*const \{ data \} = await loginRequest/);
  });
});
