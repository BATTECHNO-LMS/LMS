'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { recordAudit } = require('../../utils/auditRecorder');
const repo = require('./fieldTraining.repository');
const { assertManageOpportunityAccess } = require('./fieldTraining.access');
const { resolveGradingMode, usesAssistedEvaluation } = require('./fieldTraining.gradingMode');
const engine = require('./fieldTraining.aiEvaluation.engine');
const provider = require('./fieldTraining.aiEvaluation.provider');
const resubmission = require('./fieldTraining.resubmission.engine');
const rubricEngine = require('./fieldTraining.rubric.engine');

function historyEntry(status, detail = {}) {
  return { at: new Date().toISOString(), status, ...detail };
}

function snapshotFromSubmission(submission) {
  return {
    submitted_at: submission.submitted_at,
    receipt_code: submission.receipt_code || null,
    solution_notes: submission.solution_notes || null,
    project_url: submission.project_url || null,
    submission_payload: submission.submission_payload || null,
    files: (submission.field_training_task_submission_files || []).map((row) => ({
      id: row.id,
      file_id: row.file_id,
      file_name: row.file_name,
    })),
    review_status: submission.review_status || null,
    instructor_feedback: submission.instructor_feedback || null,
    manual_score: submission.manual_score ?? null,
    max_score: submission.max_score ?? null,
    is_draft: Boolean(submission.is_draft),
  };
}

async function listAttempts(submissionId) {
  return prisma.field_training_submission_attempts.findMany({
    where: { submission_id: submissionId },
    orderBy: { attempt_number: 'asc' },
  });
}

async function recordAttempt(submission) {
  if (!submission?.id || submission.is_draft) return null;
  const existing = await listAttempts(submission.id);
  const latest = existing[existing.length - 1];
  const latestSubmitted = latest?.snapshot_json?.submitted_at
    ? new Date(latest.snapshot_json.submitted_at).toISOString()
    : null;
  const currentSubmitted = submission.submitted_at ? new Date(submission.submitted_at).toISOString() : null;
  if (latest && latestSubmitted && currentSubmitted && latestSubmitted === currentSubmitted) {
    return latest;
  }
  const attemptNumber = (latest?.attempt_number || 0) + 1;
  return prisma.field_training_submission_attempts.create({
    data: {
      submission_id: submission.id,
      attempt_number: attemptNumber,
      snapshot_json: snapshotFromSubmission(submission),
      submitted_at: submission.submitted_at || new Date(),
    },
  });
}

async function assertCanSubmitAttempt(task, submission) {
  const attempts = submission?.id ? await listAttempts(submission.id) : [];
  const decision = resubmission.evaluateResubmission({ task, submission, attempts });
  if (!decision.allowed) {
    throw new ApiError(409, 'Resubmission is not available', decision, 'RESUBMISSION_BLOCKED');
  }
  return decision;
}

async function enqueueEvaluationJob(submissionId, { kind = 'AI_ASSISTED', userId = null, mockMode = null } = {}) {
  const submission = await repo.findSubmissionById(submissionId);
  if (!submission) throw new ApiError(404, 'Submission not found');
  const attempts = await listAttempts(submissionId);
  const attemptNumber = attempts[attempts.length - 1]?.attempt_number || 1;
  const idempotencyKey = `${submissionId}:${attemptNumber}:${kind}`;
  const existing = await prisma.field_training_evaluation_jobs.findUnique({
    where: { idempotency_key: idempotencyKey },
  });
  if (existing) return existing;
  return prisma.field_training_evaluation_jobs.create({
    data: {
      submission_id: submissionId,
      attempt_number: attemptNumber,
      kind,
      status: 'pending',
      idempotency_key: idempotencyKey,
      requested_by_id: userId,
      history_json: [historyEntry('pending', { mock_mode: mockMode || null })],
      usage_json: mockMode ? { mock_mode: mockMode } : null,
    },
  });
}

async function loadEvaluationContext(submissionId) {
  const submission = await repo.findSubmissionById(submissionId);
  if (!submission) throw new ApiError(404, 'Submission not found');
  const task = await prisma.field_training_tasks.findUnique({
    where: { id: submission.task_id },
    include: {
      field_training_opportunities: true,
      rubric_version: true,
      field_training_task_reference_materials: true,
    },
  });
  return { submission, task };
}

function extractionLimitations(submission) {
  const limits = [];
  if (submission.file_extraction_status && !['ok', 'partial'].includes(submission.file_extraction_status)) {
    limits.push(`File extraction status: ${submission.file_extraction_status}`);
  }
  if (!submission.file_extracted_text && submission.file_name) {
    limits.push('No extracted file text was available; file contents were not invented.');
  }
  if (submission.url_extraction_status && submission.url_extraction_status !== 'ok' && submission.project_url) {
    limits.push(`URL extraction status: ${submission.url_extraction_status}`);
  }
  return limits;
}

async function persistProposed(submissionId, attemptNumber, source, result, extras = {}) {
  return prisma.field_training_proposed_evaluations.upsert({
    where: {
      submission_id_attempt_number_source: {
        submission_id: submissionId,
        attempt_number: attemptNumber,
        source,
      },
    },
    update: {
      job_id: extras.jobId || null,
      status: extras.status || 'proposed',
      result_json: result,
      proposed_score: result?.proposed_total ?? null,
      max_score: extras.maxScore ?? null,
      official: false,
      updated_at: new Date(),
    },
    create: {
      submission_id: submissionId,
      attempt_number: attemptNumber,
      job_id: extras.jobId || null,
      source,
      status: extras.status || 'proposed',
      result_json: result,
      proposed_score: result?.proposed_total ?? null,
      max_score: extras.maxScore ?? null,
      official: false,
    },
  });
}

async function processJob(jobId) {
  const job = await prisma.field_training_evaluation_jobs.findUnique({ where: { id: jobId } });
  if (!job) throw new ApiError(404, 'Evaluation job not found');
  if (['completed', 'cancelled'].includes(job.status)) return job;
  if (job.status === 'processing') return job;

  const claimed = await prisma.field_training_evaluation_jobs.updateMany({
    where: { id: jobId, status: { in: ['pending', 'failed'] } },
    data: {
      status: 'processing',
      started_at: new Date(),
      updated_at: new Date(),
      history_json: [...(Array.isArray(job.history_json) ? job.history_json : []), historyEntry('processing')],
    },
  });
  if (!claimed.count) {
    return prisma.field_training_evaluation_jobs.findUnique({ where: { id: jobId } });
  }

  const { submission, task } = await loadEvaluationContext(job.submission_id);
  const criteria = task?.rubric_version?.snapshot_json?.criteria || [];
  const gradeScale = task?.grade_scale != null ? Number(task.grade_scale) : 100;
  const limitations = extractionLimitations(submission);
  const untrusted = [
    submission.solution_notes,
    submission.file_extracted_text,
    submission.url_extracted_text,
    JSON.stringify(submission.submission_payload || {}),
  ].join('\n');
  const injection = engine.detectPromptInjection(untrusted);

  try {
    const current = await prisma.field_training_evaluation_jobs.findUnique({ where: { id: jobId } });
    if (current?.status === 'cancelled') return current;

    if (job.kind === 'AUTOMATED') {
      const automated = submission.submission_payload?.automated_test_results;
      if (!automated) {
        throw new ApiError(409, 'Automated test results are not available', null, 'AUTOMATED_RESULTS_MISSING');
      }
      const proposed = {
        criterion_scores: [],
        missing_requirements: automated.failed || [],
        identified_mistakes: automated.failed || [],
        recommended_improvements: [],
        proposed_total: Number(automated.score),
        uncertainty: 'Automated results were supplied by an authorized source; code was not executed by this evaluator.',
        extraction_limitations: limitations,
      };
      await persistProposed(submission.id, job.attempt_number, 'AUTOMATED', proposed, {
        jobId,
        maxScore: gradeScale,
      });
      return prisma.field_training_evaluation_jobs.update({
        where: { id: jobId },
        data: {
          status: 'completed',
          result_json: proposed,
          review_required: true,
          finished_at: new Date(),
          updated_at: new Date(),
          history_json: [...(current.history_json || []), historyEntry('completed')],
        },
      });
    }

    if (job.kind === 'LIVE') {
      let proposedTotal = null;
      if (task.linked_assessment_id) {
        const attempt = await repo.findAssessmentAttempt(task.linked_assessment_id, submission.application_id);
        proposedTotal = attempt?.score != null ? Number(attempt.score) : null;
      }
      const proposed = {
        criterion_scores: [],
        missing_requirements: proposedTotal == null ? ['Live assessment score is not available'] : [],
        identified_mistakes: [],
        recommended_improvements: [],
        proposed_total: proposedTotal,
        uncertainty: proposedTotal == null
          ? 'Live assessment evidence is incomplete; no score was fabricated.'
          : 'Live assessment score is proposed for human review.',
        extraction_limitations: limitations,
      };
      await persistProposed(submission.id, job.attempt_number, 'LIVE', proposed, { jobId, maxScore: gradeScale });
      return prisma.field_training_evaluation_jobs.update({
        where: { id: jobId },
        data: {
          status: proposedTotal == null ? 'failed' : 'completed',
          review_required: true,
          result_json: proposed,
          error_code: proposedTotal == null ? 'LIVE_SCORE_UNAVAILABLE' : null,
          finished_at: new Date(),
          updated_at: new Date(),
          history_json: [...(current.history_json || []), historyEntry(proposedTotal == null ? 'failed' : 'completed')],
        },
      });
    }

    const prompt = engine.buildEvaluationPrompt({
      task,
      rubric: task.rubric_version?.snapshot_json || { criteria },
      referenceMaterials: task.field_training_task_reference_materials || [],
      submission,
      extractionLimitations: limitations,
    });
    const mockMode = job.usage_json?.mock_mode || null;
    const providerResult = await provider.evaluateWithProvider({
      systemPrompt: prompt.systemPrompt,
      userInput: prompt.userInput,
      criteria,
      gradeScale,
      mockMode,
    });
    const parsed = engine.extractJson(providerResult.text);
    const validation = engine.validateStructuredEvaluation(parsed, { criteria, gradeScale });
    if (!validation.valid) {
      await persistProposed(
        submission.id,
        job.attempt_number,
        'AI_ASSISTED',
        { malformed: true, errors: validation.errors, raw_excerpt: String(providerResult.text || '').slice(0, 500) },
        { jobId, status: 'review_required', maxScore: gradeScale }
      );
      return prisma.field_training_evaluation_jobs.update({
        where: { id: jobId },
        data: {
          status: 'failed',
          review_required: true,
          error_code: 'MALFORMED_RESPONSE',
          error_message: 'AI response failed server-side validation',
          result_json: { errors: validation.errors },
          finished_at: new Date(),
          updated_at: new Date(),
          usage_json: {
            provider: providerResult.provider,
            model: providerResult.model,
            simulated: Boolean(providerResult.simulated),
            input_chars: prompt.userInput.length,
            output_chars: String(providerResult.text || '').length,
            estimated_cost: 0,
          },
          history_json: [...(current.history_json || []), historyEntry('failed', { code: 'MALFORMED_RESPONSE' })],
        },
      });
    }

    const result = {
      ...validation.result,
      injection_detected: injection,
      extraction_limitations: [...(validation.result.extraction_limitations || []), ...limitations],
    };
    await persistProposed(submission.id, job.attempt_number, 'AI_ASSISTED', result, {
      jobId,
      maxScore: gradeScale,
    });
    return prisma.field_training_evaluation_jobs.update({
      where: { id: jobId },
      data: {
        status: 'completed',
        review_required: true,
        result_json: result,
        finished_at: new Date(),
        updated_at: new Date(),
        usage_json: {
          provider: providerResult.provider,
          model: providerResult.model,
          simulated: Boolean(providerResult.simulated),
          input_chars: prompt.userInput.length,
          output_chars: String(providerResult.text || '').length,
          estimated_cost: 0,
        },
        history_json: [...(current.history_json || []), historyEntry('completed')],
      },
    });
  } catch (error) {
    const current = await prisma.field_training_evaluation_jobs.findUnique({ where: { id: jobId } });
    if (current?.status === 'cancelled') return current;
    return prisma.field_training_evaluation_jobs.update({
      where: { id: jobId },
      data: {
        status: 'failed',
        review_required: true,
        error_code: error.code || 'AI_PROVIDER_ERROR',
        error_message: String(error.message || 'Evaluation failed').slice(0, 1000),
        finished_at: new Date(),
        updated_at: new Date(),
        history_json: [
          ...(Array.isArray(current?.history_json) ? current.history_json : []),
          historyEntry('failed', { code: error.code || 'AI_PROVIDER_ERROR' }),
        ],
      },
    });
  }
}

async function processPendingJobs(limit = 5) {
  const jobs = await prisma.field_training_evaluation_jobs.findMany({
    where: { status: 'pending' },
    orderBy: { created_at: 'asc' },
    take: limit,
  });
  const processed = [];
  for (const job of jobs) processed.push(await processJob(job.id));
  return processed;
}

let workerTimer = null;
function startEvaluationWorker() {
  if (workerTimer || String(process.env.FT_AI_EVAL_DISABLE_WORKER || '') === 'true') return;
  workerTimer = setInterval(() => {
    processPendingJobs().catch((error) => {
      // eslint-disable-next-line no-console
      console.error('[evaluation-worker]', error.message);
    });
  }, 4000);
  if (typeof workerTimer.unref === 'function') workerTimer.unref();
}

function stopEvaluationWorker() {
  if (workerTimer) clearInterval(workerTimer);
  workerTimer = null;
}

async function afterSubmissionSaved(submission, task, userId) {
  const full = await repo.findSubmissionById(submission.id);
  await recordAttempt(full || submission);
  const mode = resolveGradingMode(task);
  if (!usesAssistedEvaluation(task) || mode === 'NONE' || mode === 'MANUAL') return null;
  const kind = mode === 'AUTOMATED' ? 'AUTOMATED' : mode === 'LIVE' ? 'LIVE' : 'AI_ASSISTED';
  return enqueueEvaluationJob(submission.id, { kind, userId });
}

async function retryJob(jobId, user) {
  const job = await prisma.field_training_evaluation_jobs.findUnique({
    where: { id: jobId },
    include: { submission: { include: { field_training_tasks: { include: { field_training_opportunities: true } } } } },
  });
  if (!job) throw new ApiError(404, 'Evaluation job not found');
  await assertManageOpportunityAccess(user, job.submission.field_training_tasks.field_training_opportunities);
  if (job.status !== 'failed') throw new ApiError(409, 'Only failed jobs can be retried');
  if (job.retry_count >= job.max_retries) {
    throw new ApiError(409, 'Retry limit reached; human review is required');
  }
  const updated = await prisma.field_training_evaluation_jobs.update({
    where: { id: jobId },
    data: {
      status: 'pending',
      retry_count: job.retry_count + 1,
      error_code: null,
      error_message: null,
      finished_at: null,
      updated_at: new Date(),
      history_json: [...(Array.isArray(job.history_json) ? job.history_json : []), historyEntry('retry')],
    },
  });
  return processJob(updated.id);
}

async function cancelJob(jobId, user) {
  const job = await prisma.field_training_evaluation_jobs.findUnique({
    where: { id: jobId },
    include: { submission: { include: { field_training_tasks: { include: { field_training_opportunities: true } } } } },
  });
  if (!job) throw new ApiError(404, 'Evaluation job not found');
  await assertManageOpportunityAccess(user, job.submission.field_training_tasks.field_training_opportunities);
  if (!['pending', 'processing', 'failed'].includes(job.status)) {
    throw new ApiError(409, 'This evaluation job cannot be cancelled');
  }
  return prisma.field_training_evaluation_jobs.update({
    where: { id: jobId },
    data: {
      status: 'cancelled',
      cancelled_by_id: user.userId,
      finished_at: new Date(),
      updated_at: new Date(),
      history_json: [...(Array.isArray(job.history_json) ? job.history_json : []), historyEntry('cancelled')],
    },
  });
}

async function getAdminEvaluation(submissionId, user) {
  const { submission, task } = await loadEvaluationContext(submissionId);
  await assertManageOpportunityAccess(user, task.field_training_opportunities);
  const [attempts, jobs, proposals] = await Promise.all([
    listAttempts(submissionId),
    prisma.field_training_evaluation_jobs.findMany({
      where: { submission_id: submissionId },
      orderBy: { created_at: 'desc' },
    }),
    prisma.field_training_proposed_evaluations.findMany({
      where: { submission_id: submissionId },
      orderBy: { created_at: 'desc' },
    }),
  ]);
  return {
    submission_id: submissionId,
    grading_mode: resolveGradingMode(task),
    official_score: submission.manual_score ?? null,
    official_status: submission.review_status,
    attempts,
    jobs,
    proposals,
    resubmission: resubmission.evaluateResubmission({ task, submission, attempts }),
  };
}

async function requestAssistedEvaluation(submissionId, user, body = {}) {
  const { task } = await loadEvaluationContext(submissionId);
  await assertManageOpportunityAccess(user, task.field_training_opportunities);
  const mode = resolveGradingMode(task);
  const kind = mode === 'AUTOMATED' ? 'AUTOMATED' : mode === 'LIVE' ? 'LIVE' : 'AI_ASSISTED';
  const job = await enqueueEvaluationJob(submissionId, {
    kind,
    userId: user.userId,
    mockMode: body.mock_mode || null,
  });
  if (body.process_now) return processJob(job.id);
  return job;
}

async function saveAutomatedResults(submissionId, body, user) {
  const { submission, task } = await loadEvaluationContext(submissionId);
  await assertManageOpportunityAccess(user, task.field_training_opportunities);
  const isolatedJob = await prisma.field_training_code_execution_jobs.findFirst({
    where: { submission_id: submissionId, executed: true, status: 'completed' },
    orderBy: { created_at: 'desc' },
  });
  if (!isolatedJob || isolatedJob.result_json?.verified !== true) {
    throw new ApiError(409, 'Automated results require a verified isolated execution record');
  }
  if (!body || body.executed !== true) {
    throw new ApiError(400, 'Automated results require an authorized execution record');
  }
  const payload = {
    ...(submission.submission_payload || {}),
    automated_test_results: {
      executed: true,
      score: Number(body.score),
      max_score: Number(body.max_score || task.grade_scale || 100),
      passed: body.passed || [],
      failed: body.failed || [],
      source: body.source || 'authorized_staff',
    },
  };
  await prisma.field_training_task_submissions.update({
    where: { id: submissionId },
    data: { submission_payload: payload, updated_at: new Date() },
  });
  const job = await enqueueEvaluationJob(submissionId, { kind: 'AUTOMATED', userId: user.userId });
  return processJob(job.id);
}

async function hydrateStudentTasks(tasks) {
  const ids = (tasks || []).map((task) => task.submission?.id).filter(Boolean);
  const [attempts, proposals, jobs] = ids.length
    ? await Promise.all([
        prisma.field_training_submission_attempts.findMany({ where: { submission_id: { in: ids } } }),
        prisma.field_training_proposed_evaluations.findMany({ where: { submission_id: { in: ids } } }),
        prisma.field_training_evaluation_jobs.findMany({
          where: { submission_id: { in: ids } },
          orderBy: { created_at: 'desc' },
        }),
      ])
    : [[], [], []];
  return (tasks || []).map((task) => {
    const submissionId = task.submission?.id;
    const taskAttempts = attempts.filter((row) => row.submission_id === submissionId);
    const latestJob = jobs.find((row) => row.submission_id === submissionId) || null;
    const latestProposal = proposals.find((row) => row.submission_id === submissionId) || null;
    const officialPublished = ['graded', 'approved'].includes(String(task.submission?.review_status || ''));
    return {
      ...task,
      max_attempts: task.max_attempts ?? null,
      unlimited_attempts: Boolean(task.unlimited_attempts),
      resubmission_deadline: task.resubmission_deadline || null,
      passing_threshold: task.passing_threshold != null ? Number(task.passing_threshold) : null,
      grade_selection_policy: task.grade_selection_policy || 'LATEST',
      student_evaluation: {
        state: resubmission.resolveStudentEvaluationState({
          submission: task.submission,
          task,
          officialScore: task.submission?.manual_score,
        }),
        official_score: officialPublished ? task.submission?.manual_score ?? null : null,
        official_max_score: officialPublished ? task.submission?.max_score ?? task.grade_scale ?? 100 : null,
        published_feedback: officialPublished ? task.submission?.instructor_feedback || null : null,
        rubric_breakdown: officialPublished ? latestProposal?.result_json?.criterion_scores || [] : [],
        strengths: officialPublished ? latestProposal?.result_json?.strengths || [] : [],
        weaknesses: officialPublished ? latestProposal?.result_json?.weaknesses || [] : [],
        evaluation_status: latestJob?.status || null,
        review_required: Boolean(latestJob?.review_required),
        resubmission: resubmission.evaluateResubmission({
          task,
          submission: task.submission,
          attempts: taskAttempts,
        }),
        attempts: taskAttempts.map((row) => ({
          attempt_number: row.attempt_number,
          submitted_at: row.submitted_at,
          receipt_code: row.snapshot_json?.receipt_code || null,
        })),
      },
    };
  });
}

async function applyPublishedGradePolicy(submissionId) {
  const submission = await repo.findSubmissionById(submissionId);
  if (!submission) return null;
  const task = await prisma.field_training_tasks.findUnique({ where: { id: submission.task_id } });
  await recordAttempt(submission);
  const attemptsBefore = await listAttempts(submissionId);
  const latest = attemptsBefore[attemptsBefore.length - 1];
  if (latest) {
    await prisma.field_training_submission_attempts.update({
      where: { id: latest.id },
      data: { snapshot_json: snapshotFromSubmission(submission) },
    });
  }
  const attempts = await listAttempts(submissionId);
  const selected = resubmission.selectOfficialGrade(
    attempts,
    task?.grade_selection_policy,
    task?.passing_threshold
  );
  if (!selected) return submission;
  if (
    Number(submission.manual_score) === Number(selected.score) &&
    String(submission.review_status) === String(selected.review_status)
  ) {
    return submission;
  }
  return prisma.field_training_task_submissions.update({
    where: { id: submissionId },
    data: {
      manual_score: selected.score,
      max_score: selected.max_score ?? submission.max_score,
      updated_at: new Date(),
    },
  });
}

module.exports = {
  recordAttempt,
  assertCanSubmitAttempt,
  enqueueEvaluationJob,
  processJob,
  processPendingJobs,
  startEvaluationWorker,
  stopEvaluationWorker,
  afterSubmissionSaved,
  retryJob,
  cancelJob,
  getAdminEvaluation,
  requestAssistedEvaluation,
  saveAutomatedResults,
  hydrateStudentTasks,
  applyPublishedGradePolicy,
  listAttempts,
};
