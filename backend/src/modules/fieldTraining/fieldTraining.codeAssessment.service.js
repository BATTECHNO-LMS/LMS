'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { recordAudit } = require('../../utils/auditRecorder');
const repo = require('./fieldTraining.repository');
const { assertManageOpportunityAccess } = require('./fieldTraining.access');
const github = require('./fieldTraining.github.client');
const isolation = require('./fieldTraining.codeIsolation');
const engine = require('./fieldTraining.codeAssessment.engine');
const { inspectZipBuffer } = require('./fieldTraining.submissionConfig');

async function loadTaskForStaff(taskId, user) {
  const task = await prisma.field_training_tasks.findUnique({
    where: { id: taskId },
    include: { field_training_opportunities: true },
  });
  if (!task) throw new ApiError(404, 'Task not found');
  await assertManageOpportunityAccess(user, task.field_training_opportunities);
  return task;
}

async function loadSubmissionForStaff(submissionId, user) {
  const submission = await repo.findSubmissionById(submissionId);
  if (!submission) throw new ApiError(404, 'Submission not found');
  const opp = submission.field_training_tasks?.field_training_opportunities;
  if (!opp) throw new ApiError(404, 'Opportunity not found');
  await assertManageOpportunityAccess(user, opp);
  return submission;
}

function extractGithubSubmission(body = {}, payload = {}) {
  return {
    repository_url: body.github_url || payload.github_url || null,
    branch: body.github_branch || payload.github_branch || null,
    commit: body.github_commit || payload.github_commit || null,
    project_description: body.project_description || payload.project_description || null,
    setup_instructions: body.setup_instructions || payload.setup_instructions || null,
    supporting_documentation: body.supporting_documentation || payload.supporting_documentation || null,
  };
}

async function getExecutionStatus() {
  return isolation.probeIsolation();
}

async function saveAssessmentConfig(taskId, body, user) {
  const task = await loadTaskForStaff(taskId, user);
  let normalized;
  try {
    normalized = engine.normalizeAssessmentConfig(body);
  } catch (err) {
    throw new ApiError(400, err.message);
  }
  const saved = await prisma.field_training_code_assessment_configs.upsert({
    where: { task_id: task.id },
    create: { task_id: task.id, ...normalized },
    update: { ...normalized, updated_at: new Date() },
  });
  await recordAudit({
    userId: user.userId,
    actionType: 'FIELD_TRAINING_CODE_ASSESSMENT_SAVED',
    entityType: 'field_training_task',
    entityId: task.id,
    newValues: { language: saved.language, runtime: saved.runtime, private_test_count: (saved.private_tests || []).length },
  });
  return { config: engine.staffAssessmentConfig(saved), isolation: isolation.probeIsolation() };
}

async function getStaffAssessmentConfig(taskId, user) {
  await loadTaskForStaff(taskId, user);
  const row = await prisma.field_training_code_assessment_configs.findUnique({ where: { task_id: taskId } });
  return { config: engine.staffAssessmentConfig(row), isolation: isolation.probeIsolation() };
}

async function freezeGithubRevision(submission, task, body = {}, payload = {}) {
  if (engine.containsCredentialFields(body)) {
    throw new ApiError(400, 'GitHub passwords and personal access tokens are not accepted');
  }
  const extracted = extractGithubSubmission(body, payload);
  if (!extracted.repository_url) return null;
  const parsed = github.parseGithubRepositoryUrl(extracted.repository_url);
  if (!parsed.valid) throw new ApiError(400, parsed.error);

  const config = await prisma.field_training_code_assessment_configs.findUnique({ where: { task_id: task.id } });
  const verification = await github.verifyGithubRevision({
    repositoryUrl: extracted.repository_url,
    branch: extracted.branch,
    commit: extracted.commit,
    requiredFiles: config?.required_files || [],
    requireReadme: config ? config.require_readme !== false : true,
    allowPrivateFixture: Boolean(process.env.GITHUB_READ_TOKEN),
  });
  if (!verification.ok && verification.status !== 'integration_not_configured') {
    throw new ApiError(400, verification.error || 'GitHub revision could not be verified');
  }
  if (!verification.frozen_commit) {
    throw new ApiError(400, 'A commit identifier is required so later repository changes cannot alter the submission');
  }

  const previous = await prisma.field_training_github_revisions.count({ where: { submission_id: submission.id } });
  const revision = await prisma.field_training_github_revisions.create({
    data: {
      submission_id: submission.id,
      attempt_number: previous + 1,
      repository_url: verification.repository_url,
      owner: verification.owner,
      repo: verification.repo,
      branch: verification.branch,
      submitted_commit: verification.submitted_commit,
      frozen_commit: verification.frozen_commit,
      project_description: extracted.project_description,
      setup_instructions: extracted.setup_instructions,
      supporting_documentation: extracted.supporting_documentation,
      verification_status: verification.status,
      verification_json: {
        accessible: verification.accessible,
        readme_present: verification.readme_present,
        missing_files: verification.missing_files || [],
        history: verification.history || [],
        integration: verification.integration,
        read_only: true,
        current_head_at_verification: verification.current_head || null,
      },
      verified_at: verification.status === 'verified' ? new Date() : null,
    },
  });
  return revision;
}

async function recordBlockedExecution(submission, revision) {
  const probe = isolation.probeIsolation();
  const result = {
    executed: false,
    verified: false,
    build_status: null,
    passed_tests: [],
    failed_tests: [],
    runtime_errors: [],
    measurements: null,
    blocker: probe.blocker,
    cleanup: { created: false, cleaned: true },
    ai_recommendations: null,
  };
  return prisma.field_training_code_execution_jobs.create({
    data: {
      submission_id: submission.id,
      revision_id: revision?.id || null,
      frozen_commit: revision?.frozen_commit || null,
      status: probe.execution_enabled ? 'queued' : 'blocked',
      executed: false,
      isolation_json: probe,
      result_json: result,
    },
  });
}

async function afterSubmissionSaved(submission, task, body = {}) {
  const payload = submission.submission_payload || {};
  const githubUrl = payload.github_url || body.github_url;
  if (!githubUrl && task.task_type !== 'PROGRAMMING_ASSIGNMENT') return null;
  if (engine.containsCredentialFields(body) || engine.containsCredentialFields(payload)) {
    throw new ApiError(400, 'GitHub passwords and personal access tokens are not accepted');
  }
  let revision = null;
  if (githubUrl) {
    revision = await freezeGithubRevision(submission, task, body, payload);
  }
  if (task.task_type === 'PROGRAMMING_ASSIGNMENT' || githubUrl) {
    await recordBlockedExecution(submission, revision);
  }
  return revision;
}

async function verifySubmissionRevision(submissionId, user) {
  const submission = await loadSubmissionForStaff(submissionId, user);
  const latest = await prisma.field_training_github_revisions.findFirst({
    where: { submission_id: submissionId },
    orderBy: { attempt_number: 'desc' },
  });
  if (!latest) throw new ApiError(404, 'No GitHub revision is recorded for this submission');
  const config = await prisma.field_training_code_assessment_configs.findUnique({
    where: { task_id: submission.task_id },
  });
  const verification = await github.verifyGithubRevision({
    repositoryUrl: latest.repository_url,
    branch: latest.branch,
    commit: latest.frozen_commit,
    requiredFiles: config?.required_files || [],
    requireReadme: config ? config.require_readme !== false : true,
    allowPrivateFixture: Boolean(process.env.GITHUB_READ_TOKEN),
  });
  const currentHead = await github.verifyGithubRevision({
    repositoryUrl: latest.repository_url,
    branch: latest.branch,
    commit: null,
    requiredFiles: [],
    requireReadme: false,
    allowPrivateFixture: Boolean(process.env.GITHUB_READ_TOKEN),
  });
  return {
    frozen_commit: latest.frozen_commit,
    submitted_commit: latest.submitted_commit,
    unchanged: latest.frozen_commit === latest.submitted_commit || Boolean(latest.frozen_commit),
    later_head: currentHead.frozen_commit || currentHead.current_head || null,
    drifted: Boolean(currentHead.frozen_commit && currentHead.frozen_commit !== latest.frozen_commit),
    verification,
    immutable: true,
  };
}

async function requestExecution(submissionId, user) {
  const submission = await loadSubmissionForStaff(submissionId, user);
  const latest = await prisma.field_training_github_revisions.findFirst({
    where: { submission_id: submissionId },
    orderBy: { attempt_number: 'desc' },
  });
  const job = await recordBlockedExecution(submission, latest);
  if (job.status !== 'blocked') {
    throw new ApiError(409, isolation.BLOCKER);
  }
  return {
    job,
    executed: false,
    isolation: job.isolation_json,
    message: isolation.BLOCKER,
  };
}

async function getStaffSubmissionAssessment(submissionId, user) {
  const submission = await loadSubmissionForStaff(submissionId, user);
  const [config, revisions, jobs] = await Promise.all([
    prisma.field_training_code_assessment_configs.findUnique({ where: { task_id: submission.task_id } }),
    prisma.field_training_github_revisions.findMany({
      where: { submission_id: submissionId },
      orderBy: { attempt_number: 'desc' },
    }),
    prisma.field_training_code_execution_jobs.findMany({
      where: { submission_id: submissionId },
      orderBy: { created_at: 'desc' },
    }),
  ]);
  const latestJob = jobs[0] || null;
  return {
    config: engine.staffAssessmentConfig(config),
    revision: revisions[0] || null,
    revision_history: revisions.map((row) => ({
      attempt_number: row.attempt_number,
      frozen_commit: row.frozen_commit,
      verification_status: row.verification_status,
      created_at: row.created_at,
    })),
    observed_results: engine.observedResultsView(latestJob),
    ai_recommendations: latestJob?.result_json?.ai_recommendations || null,
    rubric_mapping: engine.mapVerifiedResultsToRubric({
      job: latestJob,
      mapping: config?.rubric_mapping || [],
    }),
    isolation: isolation.probeIsolation(),
  };
}

async function hydrateStudentTasks(tasks) {
  const taskIds = (tasks || []).map((task) => task.id).filter(Boolean);
  const submissionIds = (tasks || []).map((task) => task.submission?.id).filter(Boolean);
  const [configs, revisions, jobs] = await Promise.all([
    taskIds.length
      ? prisma.field_training_code_assessment_configs.findMany({ where: { task_id: { in: taskIds } } })
      : [],
    submissionIds.length
      ? prisma.field_training_github_revisions.findMany({
          where: { submission_id: { in: submissionIds } },
          orderBy: { attempt_number: 'desc' },
        })
      : [],
    submissionIds.length
      ? prisma.field_training_code_execution_jobs.findMany({
          where: { submission_id: { in: submissionIds } },
          orderBy: { created_at: 'desc' },
        })
      : [],
  ]);
  return (tasks || []).map((task) => {
    const config = configs.find((row) => row.task_id === task.id) || null;
    const revision = revisions.find((row) => row.submission_id === task.submission?.id) || null;
    const job = jobs.find((row) => row.submission_id === task.submission?.id) || null;
    const submission = task.submission
      ? { ...task.submission, submission_payload: engine.stripStudentSecrets(task.submission.submission_payload) }
      : task.submission;
    return {
      ...task,
      submission,
      code_assessment: {
        config: engine.publicAssessmentConfig(config),
        revision: engine.studentRevisionView(revision),
        observed_results: engine.observedResultsView(job),
        ai_recommendations: null,
        isolation: {
          execution_enabled: false,
          blocker: isolation.BLOCKER,
        },
      },
    };
  });
}

function inspectMaliciousArchive(buffer) {
  return inspectZipBuffer(buffer);
}

module.exports = {
  getExecutionStatus,
  saveAssessmentConfig,
  getStaffAssessmentConfig,
  freezeGithubRevision,
  afterSubmissionSaved,
  verifySubmissionRevision,
  requestExecution,
  getStaffSubmissionAssessment,
  hydrateStudentTasks,
  inspectMaliciousArchive,
  extractGithubSubmission,
};
