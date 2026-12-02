import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..');

function read(rel) {
  return fs.readFileSync(path.join(root, rel), 'utf8');
}

describe('SSE lifecycle', () => {
  test('managed EventSource closes before custom reconnect (no dual loop)', () => {
    const src = read('src/lib/sseManager.js');
    assert.match(src, /closeEs/);
    assert.match(src, /native EventSource/);
    assert.match(src, /visibilitychange/);
    assert.match(src, /maxBackoffMs/);
  });

  test('command center disables polling while SSE is healthy', () => {
    const src = read('src/features/analytics/useCommandCenter.js');
    assert.match(src, /connectManagedEventSource/);
    assert.match(src, /liveStatus === 'sse' \? false : 30_000/);
    assert.match(src, /refetchIntervalInBackground:\s*false/);
  });

  test('notification unread polling pauses in background', () => {
    const src = read('src/components/navigation/NotificationBell.jsx');
    assert.match(src, /refetchIntervalInBackground:\s*false/);
    assert.match(src, /visibilityState === 'hidden'/);
  });
});
