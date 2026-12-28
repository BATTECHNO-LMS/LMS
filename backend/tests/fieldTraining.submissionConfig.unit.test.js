'use strict';

const { describe, it } = require('node:test');
const assert = require('node:assert/strict');
const {
  TASK_TYPES,
  defaultConfigForType,
  resolveTaskSubmissionConfig,
  validateSafeUrl,
  inspectZipBuffer,
  validateSubmissionAgainstConfig,
  capabilityForType,
} = require('../src/modules/fieldTraining/fieldTraining.submissionConfig');
const { hasRealSubmission } = require('../src/modules/fieldTraining/fieldTraining.taskSemantics');
const { submissionCountsTowardProgress } = require('../src/modules/fieldTraining/fieldTraining.taskProgress');

function zipWithName(name, data = 'hello') {
  const nameBuf = Buffer.from(name);
  const dataBuf = Buffer.from(data);
  const header = Buffer.alloc(30);
  header.writeUInt32LE(0x04034b50, 0);
  header.writeUInt16LE(20, 4);
  header.writeUInt16LE(0, 6);
  header.writeUInt16LE(0, 8);
  header.writeUInt32LE(0, 14);
  header.writeUInt32LE(dataBuf.length, 18);
  header.writeUInt32LE(dataBuf.length, 22);
  header.writeUInt16LE(nameBuf.length, 26);
  header.writeUInt16LE(0, 28);
  return Buffer.concat([header, nameBuf, dataBuf]);
}

describe('flexible submission configuration', () => {
  it('exposes every required assignment type with a default field set', () => {
    assert.equal(TASK_TYPES.length, 11);
    for (const type of TASK_TYPES) {
      const config = defaultConfigForType(type);
      assert.ok(config.fields.length > 0, type);
    }
  });

  it('maps legacy tasks to compatible file, URL, and notes behavior', () => {
    const config = resolveTaskSubmissionConfig({});
    assert.equal(config.legacy, true);
    const missing = validateSubmissionAgainstConfig({ task: {}, files: [], payload: {}, legacyFallback: {} });
    assert.equal(missing.valid, false);
    const notesOnly = validateSubmissionAgainstConfig({
      task: {},
      files: [],
      payload: {},
      legacyFallback: { solution_notes: 'legacy notes' },
    });
    assert.equal(notesOnly.valid, true);
  });

  it('rejects unsafe URL schemes and non-approved hosts', () => {
    assert.equal(validateSafeUrl('javascript:alert(1)', { kind: 'website' }).valid, false);
    assert.equal(validateSafeUrl('https://evil.example/repo', { kind: 'github' }).valid, false);
    assert.equal(validateSafeUrl('https://github.com/org/repo', { kind: 'github' }).valid, true);
    assert.equal(validateSafeUrl('https://www.figma.com/file/abc', { kind: 'figma' }).valid, true);
    assert.equal(validateSafeUrl('https://vimeo.com/123', { kind: 'video' }).valid, true);
  });

  it('rejects archives with unsafe paths or blocked files', () => {
    assert.equal(inspectZipBuffer(zipWithName('../escape.txt')).valid, false);
    assert.equal(inspectZipBuffer(zipWithName('payload.exe')).valid, false);
    assert.equal(inspectZipBuffer(zipWithName('src/main.py')).valid, true);
  });

  it('requires configured fields and ignores drafts in progress', () => {
    const task = { task_type: 'DOCUMENT_ASSIGNMENT', submission_config: defaultConfigForType('DOCUMENT_ASSIGNMENT') };
    const missing = validateSubmissionAgainstConfig({ task, files: [], payload: {} });
    assert.equal(missing.valid, false);
    const ok = validateSubmissionAgainstConfig({
      task,
      files: [{ file_name: 'report.pdf', mime_type: 'application/pdf', file_size: 1200 }],
      payload: {},
    });
    assert.equal(ok.valid, true);
    assert.equal(hasRealSubmission({ id: 's1', is_draft: true, review_status: 'pending' }), false);
    assert.equal(submissionCountsTowardProgress({ is_draft: true, review_status: 'pending' }), false);
  });

  it('exposes team collaboration and keeps automated code testing disabled', () => {
    assert.equal(capabilityForType('TEAM_ASSIGNMENT').team_collaboration, true);
    assert.equal(capabilityForType('PROGRAMMING_ASSIGNMENT').automated_code_testing, false);
  });
});
