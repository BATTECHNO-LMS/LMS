import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

describe('retry amplification guard', () => {
  test('QueryClient does not retry 502/503/504 after apiClient single retry', () => {
    const qc = read('src/lib/queryClient.js');
    assert.match(qc, /status === 502 \|\| status === 503 \|\| status === 504/);
    assert.match(qc, /return false/);
    assert.match(qc, /amplify|apiClient already/i);
  });

  test('apiClient retries safe GET at most once', () => {
    const src = read('src/services/apiClient.js');
    assert.match(src, /__reliabilityRetried/);
    assert.match(src, /SAFE_GET_RETRY_STATUSES/);
    assert.equal((src.match(/__reliabilityRetried:\s*true/g) || []).length, 1);
  });

  test('mutations never retry by default', () => {
    const qc = read('src/lib/queryClient.js');
    assert.match(qc, /mutations:\s*\{[\s\S]*retry:\s*0/);
  });
});
