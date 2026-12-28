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
const availability = require('./fieldTraining.gradingAvailability');

const JOB_LEASE_MS = 5 * 60 * 1000;
const WORKER_CONCURRENCY = 2;
const WORKER_ACTIVE_DELAY_MS = 1000;
const WORKER_IDLE_MIN_MS = 30 * 1000;
const WORKER_IDLE_MAX_MS = 15 * 60 * 1000;
const RETRYABLE_CODES = new Set(['AI_PROVIDER_ERROR', 'AI_PROVIDER_TIMEOUT', 'AI_EMPTY_RESPONSE']);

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

function kindForMode(mode) {
  if (mode === 'AUTOMATED') return 'AUTOMATED';
  if (mode === 'LIVE') return 'LIVE';
  if (mode === 'HYBRID') return 'HYBRID';
  return 'AI_ASSISTED';
}

function usesAiProvider(kind) {
  return kind !== 'AUTOMATED' && kind !== 'LIVE';
}

function assertKindAvailable(kind) {
  if (usesAiProvider(kind) && !availability.aiAvailable()) throw provider.providerUnavailableError();
  if (kind === 'AUTOMATED' && !availability.automatedAvailable()) {
    throw new ApiError(
      409,
      'التقييم الآلي غير متاح حاليًا. استخدم التصحيح اليدوي.',
      { reason: 'AUTOMATED_EXECUTION_UNAVAILABLE' },
      'AUTOMATED_EXECUTION_UNAVAILABLE'
    );
  }
}

async function enqueueEvaluationJob(submissionId, { kind = 'AI_ASSISTED', userId = null, mockMode = null } = {}) {
  assertKindAvailable(kind);
  if (mockMode && !provider.isIsolatedTestEnvironment()) {
    throw new ApiError(400, 'Unsupported evaluation option', null, 'EVALUATION_OPTION_REJECTED');
  }
  const submission = await repo.findSubmissionById(submissionId);
  if (!submission) throw new ApiError(404, 'Submission not found');
  const attempts = await listAttempts(submissionId);
  const attemptNumber = attempts[attempts.length - 1]?.attempt_number || 1;
  const idempotencyKey = `${submissionId}:${attemptNumber}:${kind}`;
  const existing = await prisma.field_training_evaluation_jobs.findUnique({
    where: { idempotency_key: idempotencyKey },
  });
  if (existing) return existing;
  try {
    const job = await prisma.field_training_evaluation_jobs.create({
      data: {
        submission_id: submissionId,
        attempt_number: attemptNumber,
        kind,
        status: 'pending',
        idempotency_key: idempotencyKey,
        requested_by_id: userId,
        history_json: [historyEntry('pending', mockMode ? { mock_mode: mockMode } : {})],
        usage_json: mockMode ? { mock_mode: mockMode } : null,
      },
    });
    wakeEvaluationWorker();
    return job;
  } catch (err) {
    if (err.code !== 'P2002') throw err;
    return prisma.field_training_evaluation_jobs.findUnique({ where: { idempotency_key: idempotencyKey } });
  }
}

async function loadVerifiedAutomatedResults(submissionId, gradeScale) {
  const execution = await prisma.field_training_code_execution_jobs.findFirst({
    where: { submission_id: submissionId, executed: true, status: 'completed' },
    orderBy: { created_at: 'desc' },
  });
  const result = execution?.result_json;
  if (!execution || result?.verified !== true) return null;
  const passed = Array.isArray(result.passed_tests) ? result.passed_tests : [];
  const failed = Array.isArray(result.failed_tests) ? result.failed_tests : [];
  const total = passed.length + failed.length;
  if (!total) return null;
  return {
    execution_id: execution.id,
    passed,
    failed,
    score: Math.round((passed.length / total) * gradeScale * 100) / 100,
  };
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

/**
 * Live evaluation reads evidence from the stored submission files on the server.
 * Client-supplied extraction text is never trusted for a real provider call.
 */
async function extractStoredFile(file) {
  const contentExtract = require('./fieldTraining.contentExtract');
  try {
    if (repo.submissionFileExists(file.file_path)) {
      const buffer = await require('fs').promises.readFile(repo.resolveSubmissionAbsolutePath(file.file_path));
      return await contentExtract.extractTextFromBuffer({ buffer, mimeType: file.mime_type, fileName: file.file_name });
    }
    return await contentExtract.extractTextFromStorageKey({
      storageKey: file.file_path,
      mimeType: file.mime_type,
      fileName: file.file_name,
    });
  } catch {
    return { status: 'failed', text: null };
  }
}

async function withInstructionFileText(task) {
  if (!task?.instruction_file_path) return task;
  const extraction = await extractStoredFile({
    file_path: task.instruction_file_path,
    file_name: task.instruction_file_name,
    mime_type: task.instruction_file_mime_type,
  });
  if (!extraction.text) return task;
  return { ...task, description: `${task.description || ''}\n${String(extraction.text).slice(0, 15000)}` };
}

async function withServerExtractedEvidence(submission) {
  const urlFetch = require('./fieldTraining.urlFetch');
  const files = submission.field_training_task_submission_files?.length
    ? submission.field_training_task_submission_files
    : submission.file_path
      ? [{ file_path: submission.file_path, file_name: submission.file_name, mime_type: submission.mime_type }]
      : [];
  const parts = [];
  const statuses = [];
  for (const file of files.slice(0, 10)) {
    // eslint-disable-next-line no-await-in-loop
    const extraction = await extractStoredFile(file);
    statuses.push(extraction.status);
    if (extraction.text) parts.push(`[${file.file_name}]\n${extraction.text}`);
  }
  let fileStatus = 'skipped';
  if (files.length) {
    if (!parts.length) fileStatus = statuses[0] || 'failed';
    else fileStatus = statuses.every((s) => s === 'ok') && files.length <= 10 ? 'ok' : 'partial';
  }
  let url = { status: 'skipped', text: null };
  if (submission.project_url) {
    try {
      url = await urlFetch.fetchAndExtractPublicUrl(submission.project_url);
    } catch {
      url = { status: 'failed', text: null };
    }
  }
  return {
    ...submission,
    file_extraction_status: fileStatus,
    file_extracted_text: parts.length ? parts.join('\n\n').slice(0, 20000) : null,
    url_extraction_status: url.status,
    url_extracted_text: url.text || null,
  };
}

function extractionLimitations(submission) {
  const limits = [];
  if (submission.file_extraction_status && !['ok', 'partial', 'skipped'].includes(submission.file_extraction_status)) {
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
  if (extras.lease) {
    const held = await prisma.field_training_evaluation_jobs.count({
      where: { id: extras.jobId, status: 'processing', started_at: extras.lease },
    });
    if (!held) throw new ApiError(409, 'Evaluation job lease was lost', null, 'JOB_LEASE_LOST');
  }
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

function dailyLimit() {
  const value = Number(process.env.FT_AI_EVAL_DAILY_LIMIT);
  return Number.isInteger(value) && value > 0 ? value : 500;
}

async function assertWithinDailyLimit() {
  if (provider.resolveProviderMode() !== 'live') return;
  const since = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const used = await prisma.field_training_evaluation_jobs.count({
    where: { started_at: { gte: since }, kind: { notIn: ['AUTOMATED', 'LIVE'] } },
  });
  if (used > dailyLimit()) {
    throw new ApiError(429, 'Daily AI evaluation limit reached', null, 'AI_DAILY_LIMIT_REACHED');
  }
}

/** Aggregate provider usage for the last N days. Cost is estimated only when rates are configured. */
async function getUsageSummary(days = 30) {
  const windowDays = Math.min(Math.max(Number(days) || 30, 1), 90);
  const since = new Date(Date.now() - windowDays * 24 * 60 * 60 * 1000);
  const rows = await prisma.field_training_evaluation_jobs.findMany({
    where: { created_at: { gte: since }, kind: { notIn: ['AUTOMATED', 'LIVE'] } },
    select: { status: true, usage_json: true, retry_count: true },
  });
  const summary = { days: windowDays, jobs: rows.length, completed: 0, failed: 0, retries: 0, input_tokens: 0, output_tokens: 0, duration_ms: 0 };
  for (const row of rows) {
    if (row.status === 'completed') summary.completed += 1;
    if (row.status === 'failed') summary.failed += 1;
    summary.retries += row.retry_count || 0;
    summary.input_tokens += Number(row.usage_json?.input_tokens) || 0;
    summary.output_tokens += Number(row.usage_json?.output_tokens) || 0;
    summary.duration_ms += Number(row.usage_json?.duration_ms) || 0;
  }
  const inputRate = Number(process.env.FT_AI_EVAL_INPUT_USD_PER_MTOK);
  const outputRate = Number(process.env.FT_AI_EVAL_OUTPUT_USD_PER_MTOK);
  summary.estimated_cost_usd =
    inputRate > 0 && outputRate > 0
      ? Math.round(((summary.input_tokens * inputRate + summary.output_tokens * outputRate) / 1e6) * 10000) / 10000
      : null;
  summary.daily_limit = dailyLimit();
  return summary;
}

async function processJob(jobId, { pendingOnly = false } = {}) {
  const job = await prisma.field_training_evaluation_jobs.findUnique({ where: { id: jobId } });
  if (!job) throw new ApiError(404, 'Evaluation job not found');
  if (['completed', 'cancelled'].includes(job.status)) return job;
  if (job.status === 'processing') return job;
  if (pendingOnly && job.status !== 'pending') return job;

  const claimedAt = new Date();
  const claimed = await prisma.field_training_evaluation_jobs.updateMany({
    where: { id: jobId, status: { in: pendingOnly ? ['pending'] : ['pending', 'failed'] } },
    data: {
      status: 'processing',
      started_at: claimedAt,
      updated_at: new Date(),
      history_json: [...(Array.isArray(job.history_json) ? job.history_json : []), historyEntry('processing')],
    },
  });
  if (!claimed.count) {
    return prisma.field_training_evaluation_jobs.findUnique({ where: { id: jobId } });
  }

  // Only the worker holding this lease may finalize the job.
  const finish = async (data) => {
    const updated = await prisma.field_training_evaluation_jobs.updateMany({
      where: { id: jobId, status: 'processing', started_at: claimedAt },
      data,
    });
    const row = await prisma.field_training_evaluation_jobs.findUnique({ where: { id: jobId } });
    if (!updated.count && row?.status !== 'cancelled') {
      throw new ApiError(409, 'Evaluation job lease was lost', null, 'JOB_LEASE_LOST');
    }
    return row;
  };

  try {
    const current = await prisma.field_training_evaluation_jobs.findUnique({ where: { id: jobId } });
    if (current?.status === 'cancelled') return current;
    assertKindAvailable(job.kind);

    const context = await loadEvaluationContext(job.submission_id);
    const { task } = context;
    const submission =
      usesAiProvider(job.kind) && provider.resolveProviderMode() === 'live'
        ? await withServerExtractedEvidence(context.submission)
        : context.submission;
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

    if (job.kind === 'AUTOMATED') {
      const automated = await loadVerifiedAutomatedResults(submission.id, gradeScale);
      if (!automated) {
        throw new ApiError(409, 'Automated test results are not available', null, 'AUTOMATED_RESULTS_MISSING');
      }
      const proposed = {
        criterion_scores: [],
        missing_requirements: automated.failed,
        identified_mistakes: automated.failed,
        recommended_improvements: [],
        proposed_total: automated.score,
        execution_id: automated.execution_id,
        uncertainty: 'Automated results come from a verified isolated execution record.',
        extraction_limitations: limitations,
      };
      await persistProposed(submission.id, job.attempt_number, 'AUTOMATED', proposed, {
        jobId,
        lease: claimedAt,
        maxScore: gradeScale,
      });
      return await finish({
          status: 'completed',
          result_json: proposed,
          review_required: true,
          finished_at: new Date(),
          updated_at: new Date(),
          history_json: [...(current.history_json || []), historyEntry('completed')],
      });
    }

    if (job.kind === 'LIVE') {
      let proposedTotal = null;
      if (task.linked_assessment_id) {
        const attempt = await repo.findAssessmentAttempt(task.linked_assessment_id, submission.application_id);
        const max = Number(attempt?.max_score);
        const score = attempt?.score != null ? Number(attempt.score) : null;
        if (attempt?.submitted_at && score != null && max > 0 && score >= 0 && score <= max) {
          proposedTotal = Math.round((score / max) * gradeScale * 100) / 100;
        }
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
      await persistProposed(submission.id, job.attempt_number, 'LIVE', proposed, { jobId, lease: claimedAt, maxScore: gradeScale });
      return await finish({
          status: proposedTotal == null ? 'failed' : 'completed',
          review_required: true,
          result_json: proposed,
          error_code: proposedTotal == null ? 'LIVE_SCORE_UNAVAILABLE' : null,
          finished_at: new Date(),
          updated_at: new Date(),
          history_json: [...(current.history_json || []), historyEntry(proposedTotal == null ? 'failed' : 'completed')],
      });
    }

    let hybridAutomated = null;
    if (job.kind === 'HYBRID') {
      const codeConfig = await prisma.field_training_code_assessment_configs.findUnique({
        where: { task_id: task.id },
      });
      if (codeConfig) {
        hybridAutomated = await loadVerifiedAutomatedResults(submission.id, gradeScale);
        if (!hybridAutomated) {
          throw new ApiError(
            409,
            'Hybrid evaluation requires verified automated results for this task',
            null,
            'HYBRID_COMPONENT_UNAVAILABLE'
          );
        }
      }
    }

    const prompt = engine.buildEvaluationPrompt({
      task: provider.resolveProviderMode() === 'live' ? await withInstructionFileText(task) : task,
      rubric: task.rubric_version?.snapshot_json || { criteria },
      referenceMaterials: task.field_training_task_reference_materials || [],
      submission,
      extractionLimitations: limitations,
    });
    const mockMode = job.usage_json?.mock_mode || null;
    await assertWithinDailyLimit();
    const startedAt = Date.now();
    const providerResult = await provider.evaluateWithProvider({
      systemPrompt: prompt.systemPrompt,
      userInput: prompt.userInput,
      criteria,
      gradeScale,
      mockMode,
    });
    const durationMs = Date.now() - startedAt;
    const parsed = engine.extractJson(providerResult.text);
    const validation = engine.validateStructuredEvaluation(parsed, {
      criteria,
      gradeScale,
      recomputeTotal: !providerResult.simulated,
    });
    const usage = {
      provider: providerResult.provider,
      model: providerResult.model,
      simulated: Boolean(providerResult.simulated),
      input_chars: prompt.userInput.length,
      output_chars: String(providerResult.text || '').length,
      duration_ms: durationMs,
      input_tokens: providerResult.raw?.usage?.prompt_tokens ?? null,
      output_tokens: providerResult.raw?.usage?.completion_tokens ?? null,
      rubric_version_id: task?.rubric_version_id || null,
    };
    if (!validation.valid) {
      await persistProposed(
        submission.id,
        job.attempt_number,
        'AI_ASSISTED',
        { malformed: true, errors: validation.errors, raw_excerpt: String(providerResult.text || '').slice(0, 500) },
        { jobId, lease: claimedAt, status: 'review_required', maxScore: gradeScale }
      );
      return await finish({
          status: 'failed',
          review_required: true,
          error_code: 'MALFORMED_RESPONSE',
          error_message: 'AI response failed server-side validation',
          result_json: { errors: validation.errors },
          finished_at: new Date(),
          updated_at: new Date(),
          usage_json: usage,
          history_json: [...(current.history_json || []), historyEntry('failed', { code: 'MALFORMED_RESPONSE' })],
      });
    }

    const reported = validation.result.extraction_limitations;
    const result = {
      ...validation.result,
      injection_detected: injection,
      extraction_limitations: [
        ...(Array.isArray(reported) ? reported : reported ? [String(reported)] : []),
        ...limitations,
      ],
      ...(hybridAutomated ? { automated_component: hybridAutomated } : {}),
    };
    await persistProposed(submission.id, job.attempt_number, 'AI_ASSISTED', result, {
      jobId,
      lease: claimedAt,
      maxScore: gradeScale,
    });
    return await finish({
        status: 'completed',
        review_required: true,
        result_json: result,
        finished_at: new Date(),
        updated_at: new Date(),
        usage_json: usage,
        history_json: [...(current.history_json || []), historyEntry('completed')],
    });
  } catch (error) {
    const current = await prisma.field_training_evaluation_jobs.findUnique({ where: { id: jobId } });
    if (current?.status === 'cancelled' || error.code === 'JOB_LEASE_LOST') return current;
    const code = error.code || 'AI_PROVIDER_ERROR';
    const history = Array.isArray(current?.history_json) ? current.history_json : [];
    const autoRetry =
      workerState.running &&
      provider.resolveProviderMode() === 'live' &&
      RETRYABLE_CODES.has(code) &&
      (current?.retry_count ?? 0) < (current?.max_retries ?? 0);
    if (autoRetry) {
      const retryCount = current.retry_count + 1;
      const delay = Math.min(30_000 * 2 ** (retryCount - 1), 10 * 60_000);
      let row;
      try {
        row = await finish({
          status: 'pending',
          retry_count: retryCount,
          error_code: code,
          error_message: String(error.message || 'Evaluation failed').slice(0, 1000),
          // updated_at in the future acts as the earliest next attempt time.
          updated_at: new Date(Date.now() + delay),
          history_json: [...history, historyEntry('retry_scheduled', { code, delay_ms: delay })],
        });
      } catch (finishError) {
        if (finishError.code !== 'JOB_LEASE_LOST') throw finishError;
        return prisma.field_training_evaluation_jobs.findUnique({ where: { id: jobId } });
      }
      wakeEvaluationWorker(delay);
      return row;
    }
    try {
      return await finish({
        status: 'failed',
        review_required: true,
        error_code: code,
        error_message: String(error.message || 'Evaluation failed').slice(0, 1000),
        finished_at: new Date(),
        updated_at: new Date(),
        history_json: [...history, historyEntry('failed', { code })],
      });
    } catch (finishError) {
      if (finishError.code !== 'JOB_LEASE_LOST') throw finishError;
      return prisma.field_training_evaluation_jobs.findUnique({ where: { id: jobId } });
    }
  }
}

/** Return jobs abandoned by an interrupted worker to the queue, or fail them at the retry limit. */
async function recoverExpiredLeases(now = new Date()) {
  const cutoff = new Date(now.getTime() - JOB_LEASE_MS);
  const expired = await prisma.field_training_evaluation_jobs.findMany({
    where: { status: 'processing', started_at: { lt: cutoff } },
    take: 20,
  });
  for (const job of expired) {
    const exhausted = job.retry_count >= job.max_retries;
    // eslint-disable-next-line no-await-in-loop
    await prisma.field_training_evaluation_jobs.updateMany({
      where: { id: job.id, status: 'processing', started_at: job.started_at },
      data: {
        status: exhausted ? 'failed' : 'pending',
        retry_count: exhausted ? job.retry_count : job.retry_count + 1,
        review_required: exhausted,
        error_code: 'JOB_LEASE_EXPIRED',
        finished_at: exhausted ? now : null,
        updated_at: now,
        history_json: [
          ...(Array.isArray(job.history_json) ? job.history_json : []),
          historyEntry('lease_expired'),
        ],
      },
    });
  }
  return expired.length;
}

async function processPendingJobs(limit = 5) {
  const now = new Date();
  const jobs = await prisma.field_training_evaluation_jobs.findMany({
    where: {
      OR: [
        { status: 'pending', updated_at: { lte: now } },
        { status: 'processing', started_at: { lt: new Date(now.getTime() - JOB_LEASE_MS) } },
      ],
    },
    orderBy: { created_at: 'asc' },
    take: limit,
    select: { id: true, status: true },
  });
  if (jobs.some((job) => job.status === 'processing')) await recoverExpiredLeases(now);
  const queue = jobs.map((job) => job.id);
  const processed = [];
  const lanes = Array.from({ length: Math.min(WORKER_CONCURRENCY, queue.length) }, async () => {
    while (queue.length) {
      const id = queue.shift();
      // eslint-disable-next-line no-await-in-loop
      processed.push(await processJob(id, { pendingOnly: true }));
    }
  });
  await Promise.all(lanes);
  return processed;
}

const workerState = { running: false, timer: null, busy: false, wakeRequested: false, idleDelay: WORKER_IDLE_MIN_MS, polls: 0 };

function scheduleWorker(delay) {
  if (!workerState.running) return;
  if (workerState.timer) clearTimeout(workerState.timer);
  workerState.timer = setTimeout(() => {
    workerState.inFlight = runWorkerTick();
  }, delay);
  if (typeof workerState.timer.unref === 'function') workerState.timer.unref();
}

async function runWorkerTick() {
  workerState.timer = null;
  if (!workerState.running || workerState.busy) return;
  workerState.busy = true;
  workerState.wakeRequested = false;
  let next = workerState.idleDelay;
  try {
    workerState.polls += 1;
    const processed = await processPendingJobs();
    if (processed.length) {
      workerState.idleDelay = WORKER_IDLE_MIN_MS;
      next = WORKER_ACTIVE_DELAY_MS;
    } else {
      next = workerState.idleDelay;
      workerState.idleDelay = Math.min(workerState.idleDelay * 2, WORKER_IDLE_MAX_MS);
    }
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('[evaluation-worker]', String(error.message).slice(0, 300));
    if (error.code === 'P2021' || error.code === 'P2022') {
      workerState.busy = false;
      void stopEvaluationWorker();
      return;
    }
    next = WORKER_IDLE_MAX_MS;
  }
  workerState.busy = false;
  scheduleWorker(workerState.wakeRequested ? 0 : next);
}

function wakeEvaluationWorker(delay = 0) {
  if (!workerState.running) return;
  if (delay > 0) {
    const timer = setTimeout(() => wakeEvaluationWorker(0), delay);
    if (typeof timer.unref === 'function') timer.unref();
    return;
  }
  workerState.idleDelay = WORKER_IDLE_MIN_MS;
  if (workerState.busy) {
    workerState.wakeRequested = true;
    return;
  }
  scheduleWorker(0);
}

function startEvaluationWorker() {
  if (workerState.running || String(process.env.FT_AI_EVAL_DISABLE_WORKER || '') === 'true') return false;
  if (!availability.aiAvailable()) {
    // eslint-disable-next-line no-console
    console.log('[evaluation-worker] disabled: no AI evaluation provider is configured');
    return false;
  }
  workerState.running = true;
  workerState.idleDelay = WORKER_IDLE_MIN_MS;
  scheduleWorker(WORKER_ACTIVE_DELAY_MS);
  return true;
}

/** Stop scheduling and wait briefly for in-flight jobs; leftovers are recovered by lease expiry. */
async function stopEvaluationWorker(graceMs = 10_000) {
  workerState.running = false;
  if (workerState.timer) clearTimeout(workerState.timer);
  workerState.timer = null;
  if (!workerState.busy || !workerState.inFlight) return;
  let timer;
  await Promise.race([
    workerState.inFlight.catch(() => {}),
    new Promise((resolve) => {
      timer = setTimeout(resolve, graceMs);
    }),
  ]);
  clearTimeout(timer);
}

function evaluationWorkerStats() {
  return { running: workerState.running, polls: workerState.polls, idleDelay: workerState.idleDelay };
}

async function afterSubmissionSaved(submission, task, userId) {
  const full = await repo.findSubmissionById(submission.id);
  await recordAttempt(full || submission);
  const mode = resolveGradingMode(task);
  if (!usesAssistedEvaluation(task) || mode === 'NONE' || mode === 'MANUAL') return null;
  const kind = kindForMode(mode);
  if (usesAiProvider(kind) && !availability.aiAvailable()) return null;
  if (kind === 'AUTOMATED' && !availability.automatedAvailable()) return null;
  const job = await enqueueEvaluationJob(submission.id, { kind, userId });
  if (kind === 'LIVE' && !workerState.running && job.status === 'pending') return processJob(job.id);
  return job;
}

async function retryJob(jobId, user) {
  const job = await prisma.field_training_evaluation_jobs.findUnique({
    where: { id: jobId },
    include: { submission: { include: { field_training_tasks: { include: { field_training_opportunities: true } } } } },
  });
  if (!job) throw new ApiError(404, 'Evaluation job not found');
  await assertManageOpportunityAccess(user, job.submission.field_training_tasks.field_training_opportunities);
  if (job.status !== 'failed') throw new ApiError(409, 'Only failed jobs can be retried');
  assertKindAvailable(job.kind);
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
  const mode = resolveGradingMode(task);
  const modeState = availability.gradingModeAvailability()[mode];
  const supported = usesAssistedEvaluation(task);
  const visibleJobs = provider.isIsolatedTestEnvironment()
    ? jobs
    : jobs.filter((job) => !job.usage_json?.simulated);
  const visibleIds = new Set(visibleJobs.map((job) => job.id));
  return {
    submission_id: submissionId,
    grading_mode: mode,
    availability: supported
      ? modeState
      : { available: false, reason: 'MANUAL_GRADING_ONLY' },
    official_score: submission.manual_score ?? null,
    official_status: submission.review_status,
    attempts,
    jobs: visibleJobs,
    proposals: provider.isIsolatedTestEnvironment()
      ? proposals
      : proposals.filter((row) => !row.job_id || visibleIds.has(row.job_id)),
    resubmission: resubmission.evaluateResubmission({ task, submission, attempts }),
  };
}

async function requestAssistedEvaluation(submissionId, user, body = {}) {
  const { task } = await loadEvaluationContext(submissionId);
  await assertManageOpportunityAccess(user, task.field_training_opportunities);
  const mode = resolveGradingMode(task);
  if (!usesAssistedEvaluation(task)) {
    throw new ApiError(
      409,
      'هذه المهمة تُصحَّح يدويًا.',
      { reason: 'MANUAL_GRADING_ONLY' },
      'MANUAL_GRADING_ONLY'
    );
  }
  const forbidden = ['provider', 'model', 'kind', 'proposed_total', 'score', 'result_json'];
  if (forbidden.some((key) => body[key] !== undefined)) {
    throw new ApiError(400, 'Unsupported evaluation option', null, 'EVALUATION_OPTION_REJECTED');
  }
  const kind = kindForMode(mode);
  const job = await enqueueEvaluationJob(submissionId, {
    kind,
    userId: user.userId,
    mockMode: body.mock_mode || null,
  });
  if (body.process_now || !workerState.running) {
    return job.status === 'pending' ? processJob(job.id) : job;
  }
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
    throw new ApiError(409, 'Automated results require a verified isolated execution record', { reason: 'AUTOMATED_EXECUTION_UNAVAILABLE' }, 'AUTOMATED_EXECUTION_UNAVAILABLE');
  }
  if (!body || body.executed !== true) {
    throw new ApiError(400, 'Automated results require an authorized execution record', null, 'AUTOMATED_EXECUTION_REQUIRED');
  }
  assertKindAvailable('AUTOMATED');
  const gradeScale = Number(task.grade_scale || 100);
  const verified = await loadVerifiedAutomatedResults(submissionId, gradeScale);
  if (!verified) throw new ApiError(409, 'Automated results require a verified isolated execution record', { reason: 'AUTOMATED_EXECUTION_UNAVAILABLE' }, 'AUTOMATED_EXECUTION_UNAVAILABLE');
  // Scores are derived from the execution record; client-supplied values are ignored.
  const payload = {
    ...(submission.submission_payload || {}),
    automated_test_results: {
      executed: true,
      score: verified.score,
      max_score: gradeScale,
      passed: verified.passed,
      failed: verified.failed,
      execution_id: verified.execution_id,
      source: 'verified_execution',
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
    const simulatedJobIds = new Set(
      provider.isIsolatedTestEnvironment() ? [] : jobs.filter((row) => row.usage_json?.simulated).map((row) => row.id)
    );
    const latestProposal =
      proposals.find((row) => row.submission_id === submissionId && !simulatedJobIds.has(row.job_id)) || null;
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
        official_max_score: officialPublished ? task.submission?.max_score ?? null : null,
        published_feedback: officialPublished ? task.submission?.instructor_feedback || null : null,
        rubric_breakdown: officialPublished
          ? engine.studentSafeEvaluation(latestProposal?.result_json)?.criterion_scores || []
          : [],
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
  recoverExpiredLeases,
  getUsageSummary,
  evaluationWorkerStats,
  wakeEvaluationWorker,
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
