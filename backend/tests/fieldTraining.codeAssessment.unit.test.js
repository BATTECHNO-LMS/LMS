'use strict';

const { describe, it, beforeEach, afterEach } = require('node:test');
const assert = require('node:assert/strict');
const github = require('../src/modules/fieldTraining/fieldTraining.github.client');
const isolation = require('../src/modules/fieldTraining/fieldTraining.codeIsolation');
const engine = require('../src/modules/fieldTraining/fieldTraining.codeAssessment.engine');
const { inspectZipBuffer, capabilityForType } = require('../src/modules/fieldTraining/fieldTraining.submissionConfig');

describe('phase 07 github integration and secure code assessment', () => {
  const previousFixture = process.env.FT_GITHUB_FIXTURE;
  const previousIntegration = process.env.FT_GITHUB_INTEGRATION;

  beforeEach(() => {
    process.env.FT_GITHUB_FIXTURE = 'true';
    delete process.env.FT_GITHUB_INTEGRATION;
    github.resetGithubTransport();
  });

  afterEach(() => {
    if (previousFixture == null) delete process.env.FT_GITHUB_FIXTURE;
    else process.env.FT_GITHUB_FIXTURE = previousFixture;
    if (previousIntegration == null) delete process.env.FT_GITHUB_INTEGRATION;
    else process.env.FT_GITHUB_INTEGRATION = previousIntegration;
    github.resetGithubTransport();
  });

  it('parses authorized GitHub URLs and rejects credentials or foreign hosts', () => {
    const parsed = github.parseGithubRepositoryUrl('https://github.com/qa-org/accessible');
    assert.equal(parsed.valid, true);
    assert.equal(parsed.owner, 'qa-org');
    assert.equal(github.parseGithubRepositoryUrl('https://evil.example/qa-org/accessible').valid, false);
    assert.equal(github.parseGithubRepositoryUrl('https://user:secret@github.com/qa-org/accessible').valid, false);
  });

  it('verifies an accessible synthetic repository, README, files, and commit history', async () => {
    const result = await github.verifyGithubRevision({
      repositoryUrl: 'https://github.com/qa-org/accessible',
      branch: 'main',
      commit: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      requiredFiles: ['README.md', 'src/main.py'],
      requireReadme: true,
    });
    assert.equal(result.ok, true);
    assert.equal(result.status, 'verified');
    assert.equal(result.readme_present, true);
    assert.equal(result.history.length > 0, true);
    assert.equal(result.read_only, true);
  });

  it('reports missing required files without treating the repository as complete', async () => {
    const result = await github.verifyGithubRevision({
      repositoryUrl: 'https://github.com/qa-org/missing-files',
      commit: 'cccccccccccccccccccccccccccccccccccccccc',
      requiredFiles: ['README.md', 'src/main.py'],
      requireReadme: true,
    });
    assert.equal(result.ok, false);
    assert.equal(result.status, 'missing_files');
    assert.equal(result.missing_files.includes('src/main.py'), true);
  });

  it('keeps the frozen submitted commit even after the repository head changes', async () => {
    const submitted = await github.verifyGithubRevision({
      repositoryUrl: 'https://github.com/qa-org/accessible',
      commit: 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa',
      requiredFiles: ['README.md'],
    });
    const laterHead = await github.verifyGithubRevision({
      repositoryUrl: 'https://github.com/qa-org/accessible',
      commit: null,
      requiredFiles: [],
      requireReadme: false,
    });
    assert.equal(submitted.frozen_commit, 'aaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaaa');
    assert.equal(laterHead.frozen_commit, 'bbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbbb');
    assert.notEqual(submitted.frozen_commit, laterHead.frozen_commit);
  });

  it('hides private tests and credential fields from student payloads', () => {
    const staff = engine.staffAssessmentConfig({
      language: 'python',
      runtime: 'python-3.12',
      required_files: ['README.md'],
      public_tests: [{ name: 'public', expected_output: '3' }],
      private_tests: [{ name: 'PHASE07_PRIVATE_TEST', expected_output: 'secret-output' }],
      execution_limits: { timeout_ms: 5000 },
      rubric_mapping: [{ criterion: 'Correctness' }],
    });
    const student = engine.publicAssessmentConfig(staff);
    assert.equal(JSON.stringify(student).includes('PHASE07_PRIVATE_TEST'), false);
    assert.equal(JSON.stringify(student).includes('secret-output'), false);
    assert.equal(student.private_test_count, 1);
    const stripped = engine.stripStudentSecrets({
      github_url: 'https://github.com/qa-org/accessible',
      private_tests: [{ name: 'PHASE07_PRIVATE_TEST' }],
      github_token: 'nope',
    });
    assert.equal(stripped.private_tests, undefined);
    assert.equal(engine.containsCredentialFields({ github_password: 'x' }), true);
  });

  it('rejects malicious archives with unsafe paths', () => {
    const name = Buffer.from('../escape.py');
    const header = Buffer.alloc(30);
    header.writeUInt32LE(0x04034b50, 0);
    header.writeUInt16LE(name.length, 26);
    const inspected = inspectZipBuffer(Buffer.concat([header, name, Buffer.alloc(22)]));
    assert.equal(inspected.valid, false);
  });

  it('keeps execution disabled without a hardened isolated worker and refuses host execution', () => {
    const probe = isolation.probeIsolation();
    assert.equal(probe.execution_enabled, false);
    assert.equal(capabilityForType('PROGRAMMING_ASSIGNMENT').automated_code_testing, false);
    const policy = isolation.evaluateExecutionPolicy({
      source: 'print(process.env.DATABASE_URL)\nimport urllib.request\nurllib.request.urlopen("https://example.com")\nwhile True:\n    pass\n',
      requestNetwork: true,
      requestSecrets: true,
      limits: { timeout_ms: 1000, memory_mb: 32 },
    });
    assert.equal(policy.executed, false);
    assert.equal(policy.allowed, false);
    assert.equal(policy.network_allowed, false);
    assert.equal(policy.secrets_injected, false);
    assert.equal(policy.refused_network, true);
    assert.equal(policy.refused_secrets, true);
    assert.equal(policy.timeout_ms, 1000);
  });

  it('reports failed cleanup without creating an execution environment for student code', async () => {
    const failed = await isolation.cleanupDisposableWorkspace('unused', {
      rm: async () => {
        throw new Error('cleanup failed');
      },
    });
    assert.equal(failed.cleaned, false);
    const mapping = engine.mapVerifiedResultsToRubric({
      job: { executed: false, status: 'blocked', result_json: { verified: false } },
      mapping: [{ criterion: 'Correctness', tests: ['public'] }],
    });
    assert.equal(mapping.mapped, false);
  });
});
