import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { capabilityNotice } from '../src/features/fieldTraining/taskSubmissionConfig.js';

describe('field training assignment capability notices', () => {
  it('describes team assignments as an available workspace, not an incomplete phase', () => {
    assert.equal(capabilityNotice('TEAM_ASSIGNMENT'), 'teamWorkspaceAvailable');
    assert.notEqual(capabilityNotice('TEAM_ASSIGNMENT'), 'teamIncomplete');
  });

  it('keeps automated code execution explicitly unavailable', () => {
    assert.equal(capabilityNotice('PROGRAMMING_ASSIGNMENT'), 'codeTestingIncomplete');
  });
});
