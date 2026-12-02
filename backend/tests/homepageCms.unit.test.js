const test = require('node:test');
const assert = require('node:assert');

test('homepageCms default document shape', () => {
  const {
    DEFAULT_SECTION_ORDER,
  } = require('../src/modules/public/homepageCms.service');

  assert.ok(Array.isArray(DEFAULT_SECTION_ORDER));
  assert.ok(DEFAULT_SECTION_ORDER.includes('impact'));
  assert.ok(DEFAULT_SECTION_ORDER.includes('active-universities'));
  assert.ok(DEFAULT_SECTION_ORDER.includes('agreements'));
  assert.ok(DEFAULT_SECTION_ORDER.includes('events'));
  assert.ok(DEFAULT_SECTION_ORDER.includes('news'));
  assert.ok(DEFAULT_SECTION_ORDER.includes('gallery'));
});
