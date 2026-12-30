'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  isPublicExcludedUniversity,
  publicUniversityNotExcludedWhere,
  TEST_ACCOUNTS_MARKER,
} = require('../src/shared/universities/publicUniversityExclusion');

describe('publicUniversityExclusion', () => {
  it('excludes BATUNI by Arabic name', () => {
    assert.equal(isPublicExcludedUniversity({ name: 'جامعة باتيوني' }), true);
  });

  it('excludes BATUNI by English name / domain notes', () => {
    assert.equal(isPublicExcludedUniversity({ name_en: 'BATUNI University' }), true);
    assert.equal(isPublicExcludedUniversity({ notes: `${TEST_ACCOUNTS_MARKER} | en: BATUNI` }), true);
    assert.equal(isPublicExcludedUniversity({ website: 'https://batuni.edu' }), true);
    assert.equal(
      isPublicExcludedUniversity({
        university_email_domains: [{ domain: 'batuni.edu' }],
      }),
      true
    );
  });

  it('does not exclude unrelated universities', () => {
    assert.equal(
      isPublicExcludedUniversity({
        name: 'جامعة مؤتة',
        name_en: 'Mutah University',
        website: 'https://www.mutah.edu.jo',
      }),
      false
    );
  });

  it('exposes a Prisma where fragment', () => {
    const where = publicUniversityNotExcludedWhere();
    assert.ok(Array.isArray(where.AND));
    assert.ok(where.AND.length >= 3);
  });

  it('keeps universities with null code, website, notes, or English name eligible', () => {
    const where = publicUniversityNotExcludedWhere();
    const serialized = JSON.stringify(where);
    assert.match(serialized, /"code":null/);
    assert.match(serialized, /"website":null/);
    assert.match(serialized, /"notes":null/);
    assert.match(serialized, /"name_en":null/);
    assert.equal(
      isPublicExcludedUniversity({
        name: 'جامعة مؤتة',
        name_en: 'Mutah University',
        code: null,
        website: null,
        notes: null,
      }),
      false
    );
  });
});
