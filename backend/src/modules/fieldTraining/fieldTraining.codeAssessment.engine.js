'use strict';

const STUDENT_FORBIDDEN_KEYS = Object.freeze([
  'private_tests',
  'private_test_cases',
  'expected_outputs_private',
  'github_password',
  'github_token',
  'personal_access_token',
]);

const CREDENTIAL_KEYS = Object.freeze([
  'github_password',
  'github_token',
  'personal_access_token',
  'github_pat',
  'pat',
  'password',
]);

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function normalizeTestCase(raw = {}, { confidential = false } = {}) {
  return {
    id: raw.id || null,
    name: String(raw.name || raw.title || '').trim() || (confidential ? 'Private test' : 'Public test'),
    input: raw.input ?? null,
    expected_output: raw.expected_output ?? raw.expected ?? null,
    points: Number.isFinite(Number(raw.points)) ? Number(raw.points) : 1,
    confidential: Boolean(confidential),
  };
}

function normalizeAssessmentConfig(body = {}) {
  const language = String(body.language || '').trim();
  const runtime = String(body.runtime || '').trim();
  if (!language) throw new Error('Supported language is required');
  if (!runtime) throw new Error('Approved runtime is required');
  return {
    language,
    runtime,
    required_files: asArray(body.required_files).map((row) => String(row).trim()).filter(Boolean),
    require_readme: body.require_readme !== false,
    build_requirements: body.build_requirements && typeof body.build_requirements === 'object' ? body.build_requirements : {},
    public_tests: asArray(body.public_tests).map((row) => normalizeTestCase(row, { confidential: false })),
    private_tests: asArray(body.private_tests).map((row) => normalizeTestCase(row, { confidential: true })),
    execution_limits: body.execution_limits && typeof body.execution_limits === 'object' ? body.execution_limits : {},
    rubric_mapping: asArray(body.rubric_mapping),
  };
}

function publicAssessmentConfig(row) {
  if (!row) return null;
  return {
    language: row.language,
    runtime: row.runtime,
    required_files: row.required_files || [],
    require_readme: row.require_readme !== false,
    build_requirements: row.build_requirements || {},
    public_tests: asArray(row.public_tests).map((test) => ({
      id: test.id || null,
      name: test.name,
      points: test.points,
    })),
    execution_limits: {
      timeout_ms: row.execution_limits?.timeout_ms || null,
      memory_mb: row.execution_limits?.memory_mb || null,
    },
    rubric_mapping: asArray(row.rubric_mapping).map((rowMap) => ({
      criterion: rowMap.criterion || rowMap.criterion_name || null,
      source: rowMap.source || 'verified_tests',
    })),
    private_test_count: asArray(row.private_tests).length,
  };
}

function staffAssessmentConfig(row) {
  if (!row) return null;
  return {
    ...publicAssessmentConfig(row),
    public_tests: row.public_tests || [],
    private_tests: row.private_tests || [],
    execution_limits: row.execution_limits || {},
    rubric_mapping: row.rubric_mapping || [],
  };
}

function containsCredentialFields(body = {}) {
  const payload = body.submission_payload && typeof body.submission_payload === 'object' ? body.submission_payload : {};
  return CREDENTIAL_KEYS.some((key) => {
    const value = body[key] ?? payload[key];
    return value != null && String(value).trim() !== '';
  });
}

function stripStudentSecrets(value) {
  if (!value || typeof value !== 'object') return value;
  if (Array.isArray(value)) return value.map(stripStudentSecrets);
  const out = {};
  for (const [key, nested] of Object.entries(value)) {
    if (STUDENT_FORBIDDEN_KEYS.includes(key)) continue;
    out[key] = stripStudentSecrets(nested);
  }
  return out;
}

function studentRevisionView(row) {
  if (!row) return null;
  return {
    repository_url: row.repository_url,
    branch: row.branch,
    submitted_commit: row.submitted_commit,
    frozen_commit: row.frozen_commit,
    project_description: row.project_description,
    setup_instructions: row.setup_instructions,
    supporting_documentation: row.supporting_documentation,
    verification_status: row.verification_status,
    verified_at: row.verified_at,
    missing_files: row.verification_json?.missing_files || [],
    readme_present: row.verification_json?.readme_present ?? null,
  };
}

function observedResultsView(job) {
  const result = job?.result_json || {};
  return {
    executed: Boolean(job?.executed),
    status: job?.status || 'not_requested',
    build_status: result.build_status || null,
    passed_tests: result.passed_tests || [],
    failed_tests: result.failed_tests || [],
    runtime_errors: result.runtime_errors || [],
    measurements: result.measurements || null,
    blocker: result.blocker || null,
    frozen_commit: job?.frozen_commit || null,
  };
}

function mapVerifiedResultsToRubric({ job, mapping = [], rubricCriteria = [] } = {}) {
  if (!job?.executed || job?.status !== 'completed' || !job?.result_json?.verified) {
    return {
      mapped: false,
      reason: 'Rubric mapping uses only verified automated results after isolated execution.',
      scores: [],
    };
  }
  const passed = new Set((job.result_json.passed_tests || []).map((row) => row.name || row.id));
  const scores = asArray(mapping).map((row) => {
    const tests = asArray(row.tests);
    const hit = tests.length ? tests.every((name) => passed.has(name)) : false;
    const criterion = rubricCriteria.find((item) => item.criterion_name === (row.criterion || row.criterion_name));
    return {
      criterion: row.criterion || row.criterion_name || null,
      verified: hit,
      proposed_marks: hit ? Number(row.marks ?? criterion?.max_marks ?? 0) : 0,
    };
  });
  return { mapped: true, scores, official: false };
}

module.exports = {
  STUDENT_FORBIDDEN_KEYS,
  CREDENTIAL_KEYS,
  normalizeAssessmentConfig,
  publicAssessmentConfig,
  staffAssessmentConfig,
  containsCredentialFields,
  stripStudentSecrets,
  studentRevisionView,
  observedResultsView,
  mapVerifiedResultsToRubric,
};
