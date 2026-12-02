const path = require('path');
const fs = require('fs');
const { ApiError } = require('../../utils/apiError');
const { recordAudit } = require('../../utils/auditRecorder');
const { getStorageBackend, getProvider } = require('../../shared/storage/storageProvider');
const filesService = require('../files/files.service');
const {
  assertManageOpportunityAccess,
  assertApplicationStudentAccess,
  resolveApplicationStudentUniversityId,
  isSystemWideAdmin,
  isUniversityScopedFieldTrainingUser,
} = require('./fieldTraining.access');
const ftEligibility = require('./fieldTraining.eligibility');
const ftNotify = require('./fieldTraining.notifications');
const hoursMod = require('./fieldTraining.hours');
const taskProgress = require('./fieldTraining.taskProgress');
const { eligibilityBucket } = require('./fieldTrainingEvaluation.eligibilityReasons');
const supervisorScope = require('./fieldTraining.supervisorScope');
const repo = require('./fieldTraining.repository');
const workflow = require('./fieldTraining.workflow');
const { INSTRUCTION_MIME, INSTRUCTION_MAX_BYTES } = require('./fieldTraining.upload');
const {
  resolveGradingMode,
  syncRequiresAiFlag,
  normalizeGradingMode,
  initialReviewStatusForGradingMode,
  requiresAiSelfEvaluation,
} = require('./fieldTraining.gradingMode');
const {
  isAllowedSubmissionFile,
  validateSubmissionFilesList,
  MAX_FILES_PER_SUBMISSION,
} = require('./fieldTraining.submissionFileRules');
const { getAiSupportedFileTypesConfig } = require('./fieldTraining.contentExtract');
const { prisma } = require('../../config/db');
const adminOpportunities = require('./fieldTraining.opportunities.admin.service');
const ftApplications = require('./fieldTraining.applications.service');
const {
  buildStudentWhere,
  rethrowFieldTrainingReadError,
} = require('./fieldTraining.service.shared');

const {
  assertActiveParticipant,
  assertStudentCanAccessOpportunity,
  mapApplicationAdminRow,
} = ftApplications;

function resolveTaskGradingModeFromBody(body) {
  if (body.grading_mode != null) {
    const mode = normalizeGradingMode(body.grading_mode);
    if (!mode) throw new ApiError(400, 'طريقة تصحيح المهمة غير صالحة');
    return mode;
  }
  if (body.requires_ai_self_evaluation === true) return 'AI';
  if (body.requires_ai_self_evaluation === false) return 'MANUAL';
  return null;
}


async function listOpportunityTasks(opportunityId, { studentId, user } = {}) {
  const opp = await repo.findById(opportunityId);
  if (!opp) throw new ApiError(404, 'Opportunity not found');
  if (user) await assertManageOpportunityAccess(user, opp);

  let applicationId;
  if (studentId) {
    const app = await assertActiveParticipant(opportunityId, studentId, {
      requireTrainingAccess: true,
    });
    applicationId = app.id;
  }

  const tasks = await repo.findTasksByOpportunity(opportunityId, {
    applicationId,
    exposeStudentSubmissionAudit: Boolean(applicationId),
  });
  return { tasks };
}

async function resolveInstructionFileInput(fileId, user) {
  if (!fileId) return null;
  const resolved = await filesService.resolveUploadInput({ fileId }, user);
  if (!resolved) throw new ApiError(400, 'ملف التعليمات غير صالح');
  if (resolved.mimeType && !INSTRUCTION_MIME.has(resolved.mimeType)) {
    throw new ApiError(400, 'نوع ملف التعليمات غير مدعوم');
  }
  if (resolved.size && resolved.size > INSTRUCTION_MAX_BYTES) {
    throw new ApiError(400, 'حجم ملف التعليمات كبير جداً');
  }
  return resolved;
}

function instructionFileDataFromResolved(resolved, userId) {
  return {
    instruction_file_path: resolved.filePath,
    instruction_file_name: resolved.fileName,
    instruction_file_mime_type: resolved.mimeType,
    instruction_file_size: resolved.size ?? null,
    instruction_file_uploaded_at: new Date(),
    instruction_file_uploaded_by_id: userId,
  };
}

function clearInstructionFileData() {
  return {
    instruction_file_path: null,
    instruction_file_name: null,
    instruction_file_mime_type: null,
    instruction_file_size: null,
    instruction_file_uploaded_at: null,
    instruction_file_uploaded_by_id: null,
  };
}

async function assertTaskInstructionDownloadAccess(taskId, user, { asAdmin = false, asAcademic = false } = {}) {
  const task = await repo.findTaskById(taskId);
  if (!task) throw new ApiError(404, 'Task not found');
  const opp = task.field_training_opportunities;
  if (!opp) throw new ApiError(404, 'Opportunity not found');
  if (!task.instruction_file_path) throw new ApiError(404, 'Instruction file not found');

  if (asAdmin) {
    await assertManageOpportunityAccess(user, opp);
  } else if (asAcademic) {
    if (!user?.universityId) throw new ApiError(403, 'Forbidden');
    const allowed = await repo.opportunityHasApprovedStudentFromUniversity(opp.id, user.universityId);
    if (!allowed) throw new ApiError(403, 'Forbidden');
  } else {
    await assertActiveParticipant(opp.id, user.userId, { requireTrainingAccess: true });
  }

  return task;
}

async function getTaskInstructionDownloadUrl(taskId, user, options = {}) {
  const task = await assertTaskInstructionDownloadAccess(taskId, user, options);
  const stored = task.instruction_file_path;

  if (getStorageBackend() === 'r2' && String(stored).startsWith('uploads/')) {
    const signed = await getProvider().createPresignedGetUrl({ storageKey: stored });
    return { url: signed.url, expiresIn: signed.expiresIn, file_name: task.instruction_file_name };
  }

  if (!repo.submissionFileExists(stored)) {
    throw new ApiError(404, 'File not found');
  }

  return { delivery: 'stream', file_name: task.instruction_file_name };
}

async function downloadTaskInstructionFile(taskId, user, options = {}) {
  const task = await assertTaskInstructionDownloadAccess(taskId, user, options);
  const stored = task.instruction_file_path;

  if (getStorageBackend() === 'r2' && String(stored).startsWith('uploads/')) {
    const signed = await getProvider().createPresignedGetUrl({ storageKey: stored });
    return {
      redirectUrl: signed.url,
      fileName: task.instruction_file_name,
      mimeType: task.instruction_file_mime_type || 'application/octet-stream',
    };
  }

  if (!repo.submissionFileExists(stored)) {
    throw new ApiError(404, 'File not found');
  }

  return {
    absPath: repo.resolveSubmissionAbsolutePath(stored),
    fileName: task.instruction_file_name,
    mimeType: task.instruction_file_mime_type || 'application/octet-stream',
  };
}

async function createOpportunityTask(opportunityId, body, user) {
  const opp = await repo.findById(opportunityId);
  if (!opp) throw new ApiError(404, 'Opportunity not found');
  await assertManageOpportunityAccess(user, opp);

  const gradingMode = resolveTaskGradingModeFromBody(body) || 'AI';
  const requiresAi = syncRequiresAiFlag(gradingMode);
  if (requiresAi && !String(body.ai_self_evaluation_prompt || '').trim()) {
    // Allow create without prompt but warn via empty — keep flexible like before
  }

  const count = await repo.countTasksByOpportunity(opportunityId);
  const task = await repo.createTask({
    opportunity_id: opportunityId,
    title: body.title.trim(),
    description: body.description ?? null,
    sort_order: body.sort_order ?? count,
    due_date: repo.toDateOnly(body.due_date),
    ai_self_evaluation_prompt: requiresAi ? body.ai_self_evaluation_prompt ?? null : null,
    requires_ai_self_evaluation: requiresAi,
    grading_mode: gradingMode,
    is_final_task: body.is_final_task ?? false,
    is_required: body.is_required !== false,
  });

  let taskRow = task;
  if (body.instruction_file_id) {
    const resolved = await resolveInstructionFileInput(body.instruction_file_id, user);
    const fileData = instructionFileDataFromResolved(resolved, user.userId);
    taskRow = await repo.updateTask(task.id, fileData);
  }
  await recordAudit({
    userId: user?.userId ?? null,
    actionType: 'FIELD_TRAINING_TASK_CREATED',
    entityType: 'field_training_task',
    entityId: taskRow.id,
    newValues: {
      opportunityId,
      title: taskRow.title,
      grading_mode: taskRow.grading_mode ?? gradingMode,
      is_final_task: Boolean(taskRow.is_final_task),
      is_required: taskRow.is_required !== false,
      has_instruction_file: Boolean(body.instruction_file_id),
    },
  });
  await ftNotify.notifyApprovedStudentsNewTask({
    opportunityId,
    opportunityTitle: opp.title,
    taskTitle: taskRow.title,
  });

  return { task: repo.mapTaskRow(taskRow) };
}

async function updateOpportunityTask(taskId, body, user) {
  const task = await repo.findTaskById(taskId);
  if (!task) throw new ApiError(404, 'Task not found');
  await assertManageOpportunityAccess(user, task.field_training_opportunities);

  const data = {};
  if (body.title != null) data.title = body.title.trim();
  if (body.description !== undefined) data.description = body.description;
  if (body.sort_order != null) data.sort_order = body.sort_order;
  if (body.due_date !== undefined) data.due_date = repo.toDateOnly(body.due_date);
  if (body.ai_self_evaluation_prompt !== undefined) {
    data.ai_self_evaluation_prompt = body.ai_self_evaluation_prompt;
  }
  const gradingMode = resolveTaskGradingModeFromBody(body);
  if (gradingMode) {
    data.grading_mode = gradingMode;
    data.requires_ai_self_evaluation = syncRequiresAiFlag(gradingMode);
    if (gradingMode !== 'AI') {
      data.ai_self_evaluation_prompt = body.ai_self_evaluation_prompt !== undefined
        ? body.ai_self_evaluation_prompt
        : null;
    }
  } else if (body.requires_ai_self_evaluation !== undefined) {
    data.requires_ai_self_evaluation = body.requires_ai_self_evaluation;
    data.grading_mode = body.requires_ai_self_evaluation ? 'AI' : 'MANUAL';
  }
  if (body.is_final_task !== undefined) data.is_final_task = body.is_final_task;
  if (body.is_required !== undefined) data.is_required = body.is_required;
  if (body.remove_instruction_file) {
    Object.assign(data, clearInstructionFileData());
  }
  if (body.instruction_file_id) {
    const resolved = await resolveInstructionFileInput(body.instruction_file_id, user);
    Object.assign(data, instructionFileDataFromResolved(resolved, user.userId));
  }

  const updated = await repo.updateTask(taskId, data);
  const changedFields = Object.keys(data).filter((k) => !k.startsWith('instruction_file'));
  if (body.remove_instruction_file || body.instruction_file_id) changedFields.push('instruction_file');
  await recordAudit({
    userId: user?.userId ?? null,
    actionType: 'FIELD_TRAINING_TASK_UPDATED',
    entityType: 'field_training_task',
    entityId: taskId,
    oldValues: {
      title: task.title,
      grading_mode: task.grading_mode ?? null,
      due_date: task.due_date ?? null,
      is_required: task.is_required ?? null,
      is_final_task: task.is_final_task ?? null,
    },
    newValues: {
      opportunityId: task.opportunity_id,
      title: updated?.title ?? task.title,
      grading_mode: updated?.grading_mode ?? task.grading_mode ?? null,
      due_date: updated?.due_date ?? null,
      is_required: updated?.is_required ?? null,
      is_final_task: updated?.is_final_task ?? null,
      changed_fields: changedFields,
    },
  });
  return { task: repo.mapTaskRow(updated) };
}

async function deleteOpportunityTask(taskId, user) {
  const task = await repo.findTaskById(taskId);
  if (!task) throw new ApiError(404, 'Task not found');
  await assertManageOpportunityAccess(user, task.field_training_opportunities);
  await repo.deleteTask(taskId);
  await recordAudit({
    userId: user?.userId ?? null,
    actionType: 'FIELD_TRAINING_TASK_DELETED',
    entityType: 'field_training_task',
    entityId: taskId,
    oldValues: { opportunityId: task.opportunity_id, title: task.title },
  });
  return { ok: true };
}

async function listOpportunitySubmissions(opportunityId, user) {
  const opp = await repo.findById(opportunityId);
  if (!opp) throw new ApiError(404, 'Opportunity not found');
  await assertManageOpportunityAccess(user, opp);
  const submissions = await repo.findSubmissionsByOpportunity(opportunityId);
  const profiles = await repo.findStudentProfilesByIds([...new Set(submissions.map((s) => s.student_id))]);
  const byId = Object.fromEntries(profiles.map((u) => [u.id, u]));
  const scopedSubmissions =
    isUniversityScopedFieldTrainingUser(user) && user?.universityId
      ? submissions.filter(
          (submission) =>
            String(byId[submission.student_id]?.primary_university_id ?? '') ===
            String(user.universityId)
        )
      : submissions;
  return {
    submissions: scopedSubmissions.map((s) => ({
      ...s,
      student_name: byId[s.student_id]?.full_name ?? null,
      student_email: byId[s.student_id]?.email ?? null,
      student_university: byId[s.student_id]?.university?.name ?? null,
      student_specialty: byId[s.student_id]?.specialty ?? null,
    })),
  };
}

async function assertSubmissionDownloadAccess(submissionId, user, { asAdmin = false } = {}) {
  const submission = await repo.findSubmissionById(submissionId);
  if (!submission) throw new ApiError(404, 'Submission not found');
  const opp = submission.field_training_tasks?.field_training_opportunities;
  if (!opp) throw new ApiError(404, 'Opportunity not found');

  if (asAdmin) {
    await assertManageOpportunityAccess(user, opp);
    await assertApplicationStudentAccess(user, submission.student_id);
  } else {
    if (submission.student_id !== user.userId) {
      throw new ApiError(403, 'Forbidden');
    }
    await assertStudentCanAccessOpportunity(opp, user.userId);
  }

  if (!submission.file_path) {
    throw new ApiError(404, 'File not found');
  }

  return submission;
}

async function getSubmissionDownloadUrl(submissionId, user, { asAdmin = false } = {}) {
  const submission = await assertSubmissionDownloadAccess(submissionId, user, { asAdmin });

  if (getStorageBackend() === 'r2' && String(submission.file_path).startsWith('uploads/')) {
    const signed = await getProvider().createPresignedGetUrl({ storageKey: submission.file_path });
    return {
      url: signed.url,
      expiresIn: signed.expiresIn,
    };
  }

  if (!repo.submissionFileExists(submission.file_path)) {
    throw new ApiError(404, 'File not found');
  }

  return { delivery: 'stream' };
}

async function downloadSubmissionFile(submissionId, user, { asAdmin = false } = {}) {
  const submission = await assertSubmissionDownloadAccess(submissionId, user, { asAdmin });

  if (getStorageBackend() === 'r2' && String(submission.file_path).startsWith('uploads/')) {
    const signed = await getProvider().createPresignedGetUrl({ storageKey: submission.file_path });
    return {
      redirectUrl: signed.url,
      fileName: submission.file_name,
      mimeType: submission.mime_type || 'application/octet-stream',
    };
  }

  if (!repo.submissionFileExists(submission.file_path)) {
    throw new ApiError(404, 'File not found');
  }

  return {
    absPath: repo.resolveSubmissionAbsolutePath(submission.file_path),
    fileName: submission.file_name,
    mimeType: submission.mime_type || 'application/octet-stream',
  };
}

async function submitTaskFile(taskId, file, studentId, body = {}, user = { userId: studentId }) {
  const projectUrl = body.project_url?.trim() || null;
  const solutionNotes =
    body.solution_notes?.trim() ||
    body.final_student_notes?.trim() ||
    body.student_self_evaluation_input?.trim() ||
    null;

  const fileIdList = [
    ...(Array.isArray(body.fileIds) ? body.fileIds : []),
    body.fileId,
    body.analysis_file_id,
  ].filter(Boolean);
  const uniqueFileIds = [...new Set(fileIdList.map(String))];

  if (uniqueFileIds.length > MAX_FILES_PER_SUBMISSION) {
    throw new ApiError(400, `الحد الأقصى لعدد الملفات هو ${MAX_FILES_PER_SUBMISSION}`);
  }

  const multerFiles = [
    ...(Array.isArray(file) ? file : []),
    ...(Array.isArray(body._multerFiles) ? body._multerFiles : []),
  ];
  if (file && !Array.isArray(file) && file.path) {
    multerFiles.push(file);
  }

  const resolvedFiles = [];
  for (const fileId of uniqueFileIds) {
    const resolved = await filesService.resolveUploadInput(
      {
        file: null,
        fileId,
        localPathBuilder: (f) => repo.buildRelativeFilePath(taskId, path.basename(f.filename)),
      },
      user
    );
    if (!resolved) continue;
    const check = isAllowedSubmissionFile({
      fileName: resolved.fileName,
      mimeType: resolved.mimeType,
      size: resolved.size || 1,
    });
    if (!check.valid) {
      throw new ApiError(400, check.errors[0] || 'نوع الملف غير مدعوم', null, 'UNSUPPORTED_FILE_TYPE');
    }
    resolvedFiles.push({
      file_id: resolved.fileId || fileId,
      file_path: resolved.filePath,
      file_name: check.fileName || resolved.fileName,
      mime_type: check.mimeType || resolved.mimeType,
      file_size: resolved.size || check.size || null,
      is_archive: check.isArchive,
      extraction_status: null,
    });
  }

  for (const multerFile of multerFiles) {
    const check = isAllowedSubmissionFile({
      fileName: multerFile.originalname,
      mimeType: multerFile.mimetype,
      size: multerFile.size || 1,
    });
    if (!check.valid) {
      throw new ApiError(400, check.errors[0] || 'نوع الملف غير مدعوم', null, 'UNSUPPORTED_FILE_TYPE');
    }
    const relative = repo.buildRelativeFilePath(taskId, path.basename(multerFile.filename));
    resolvedFiles.push({
      file_id: null,
      file_path: relative,
      file_name: check.fileName,
      mime_type: check.mimeType,
      file_size: multerFile.size || null,
      is_archive: check.isArchive,
      extraction_status: null,
    });
  }

  const listCheck = validateSubmissionFilesList(
    resolvedFiles.map((f) => ({
      fileName: f.file_name,
      mimeType: f.mime_type,
      size: f.file_size || 1,
    }))
  );
  if (!listCheck.valid) {
    throw new ApiError(400, listCheck.errors[0] || 'ملفات التسليم غير صالحة');
  }

  if (!resolvedFiles.length && !projectUrl && !solutionNotes) {
    throw new ApiError(400, 'أرفق ملف الحل أو أدخل رابط المشروع أو وصف الحل');
  }

  const task = await repo.findTaskById(taskId);
  if (!task) throw new ApiError(404, 'Task not found');
  const oppStatus = task.field_training_opportunities?.status;
  if (!['published', 'in_progress'].includes(oppStatus)) {
    throw new ApiError(400, 'الفرصة غير متاحة');
  }

  const app = await assertActiveParticipant(task.opportunity_id, studentId, {
    requireTrainingAccess: true,
  });

  const gradingMode = resolveGradingMode(task);

  if (requiresAiSelfEvaluation(task)) {
    if (!body.student_self_evaluation_input?.trim()) {
      throw new ApiError(400, 'التقييم الذاتي مطلوب قبل التسليم');
    }
    if (!body.ai_response_inserted_text?.trim() || !body.ai_raw_response?.trim()) {
      throw new ApiError(400, 'يجب إجراء تحليل الذكاء الاصطناعي قبل التسليم');
    }
    const fileOk = ['ok', 'partial'].includes(body.file_extraction_status);
    const urlOk = body.url_extraction_status === 'ok';
    const hasReadableArchiveFallback =
      resolvedFiles.some((f) => f.is_archive) && Boolean(body.student_self_evaluation_input?.trim());
    if (!fileOk && !urlOk && !hasReadableArchiveFallback) {
      throw new ApiError(
        400,
        'يجب توفر مصدر قابل للتحليل (ملف أو رابط) قبل التسليم'
      );
    }
  }

  if (projectUrl) {
    const urlFetch = require('./fieldTraining.urlFetch');
    if (!urlFetch.isValidHttpUrlShape(projectUrl)) {
      throw new ApiError(400, 'الرابط يجب أن يكون عامًا ومتاحًا.');
    }
  }

  const dueDate = task.due_date ? new Date(task.due_date) : null;
  const isLate = dueDate ? new Date() > dueDate : false;
  const reviewStatus = initialReviewStatusForGradingMode(gradingMode);

  const primary = resolvedFiles[0] || null;
  const submission = await repo.upsertSubmissionExtended({
    taskId,
    applicationId: app.id,
    studentId,
    filePath: primary?.file_path ?? null,
    fileName: primary?.file_name ?? null,
    mimeType: primary?.mime_type ?? null,
    files: resolvedFiles,
    extra: {
      student_self_evaluation_input: body.student_self_evaluation_input ?? null,
      solution_notes: solutionNotes,
      ai_prompt_used: gradingMode === 'AI' ? body.ai_prompt_used ?? null : null,
      ai_model_provider: gradingMode === 'AI' ? body.ai_model_provider ?? null : null,
      ai_model_name: gradingMode === 'AI' ? body.ai_model_name ?? null : null,
      ai_raw_response: gradingMode === 'AI' ? body.ai_raw_response ?? null : null,
      ai_response_inserted_text: gradingMode === 'AI' ? body.ai_response_inserted_text ?? null : null,
      final_student_notes: body.final_student_notes ?? null,
      project_url: projectUrl,
      analysis_file_id: body.analysis_file_id || body.fileId || primary?.file_id || null,
      file_extraction_status: body.file_extraction_status ?? null,
      file_extracted_text: body.file_extracted_text ?? null,
      url_extraction_status: body.url_extraction_status ?? null,
      url_extracted_text: body.url_extracted_text ?? null,
      extraction_errors: body.extraction_errors ?? null,
      ai_evaluated_at:
        gradingMode === 'AI' && body.ai_evaluated_at
          ? new Date(body.ai_evaluated_at)
          : gradingMode === 'AI' && body.ai_raw_response
            ? new Date()
            : null,
      is_late: isLate,
      review_status: reviewStatus,
    },
  });

  const appUpdate = { training_status: 'task_submitted' };
  if (task.is_final_task) {
    appUpdate.final_task_status = gradingMode === 'NONE' ? 'approved' : 'submitted';
  }
  await repo.updateApplication(app.id, appUpdate);
  await workflow.persistEligibility(app.id);

  await recordAudit({
    userId: user?.userId ?? studentId,
    subjectUserId: studentId,
    actionType: 'FIELD_TRAINING_TASK_SUBMITTED',
    entityType: 'field_training_task_submission',
    entityId: submission?.id ?? null,
    newValues: {
      opportunityId: task.opportunity_id,
      taskId,
      taskTitle: task.title,
      fileCount: resolvedFiles.length,
      totalBytes: resolvedFiles.reduce((s, f) => s + Number(f.file_size || 0), 0),
      fileNames: resolvedFiles.map((f) => f.file_name).slice(0, 20),
      hasProjectUrl: Boolean(projectUrl),
      isLate,
      reviewStatus,
    },
  });

  const opp = await repo.findById(task.opportunity_id);
  const profiles = await repo.findStudentProfilesByIds([studentId]);
  await ftNotify.notifyFieldTrainingTaskSubmitted({
    opportunityId: task.opportunity_id,
    opportunityTitle: task.field_training_opportunities?.title,
    universityId: profiles[0]?.primary_university_id ?? null,
    studentName: profiles[0]?.full_name,
    taskTitle: task.title,
    instructorId: opp?.assigned_instructor_id,
  });

  return { submission: repo.mapSubmissionRow(submission, { exposeStudentOwnAudit: true }) };
}

async function getAiSupportedSubmissionFileTypes() {
  return getAiSupportedFileTypesConfig();
}

async function listStudentOpportunityTasks(opportunityId, studentId) {
  const published = await repo.findPublishedById(opportunityId);
  if (!published) throw new ApiError(404, 'Opportunity not found');
  await assertStudentCanAccessOpportunity(published, studentId);
  return listOpportunityTasks(opportunityId, { studentId });
}

async function reviewSubmission(submissionId, body, user) {
  const submission = await repo.findSubmissionById(submissionId);
  if (!submission) throw new ApiError(404, 'Submission not found');
  const opp = submission.field_training_tasks?.field_training_opportunities;
  if (!opp) throw new ApiError(404, 'Opportunity not found');
  await assertManageOpportunityAccess(user, opp);

  const feedback = body.manual_feedback ?? body.instructor_feedback;
  let reviewStatus = body.review_status;
  if (reviewStatus === 'approved' && body.manual_score != null) {
    reviewStatus = 'graded';
  }

  const updated = await repo.updateSubmissionReview(submissionId, {
    review_status: reviewStatus,
    instructor_feedback: feedback,
    manual_score: body.manual_score,
    max_score: body.max_score,
    reviewed_by_id: user.userId,
  });

  const approvedLike = ['approved', 'graded'].includes(reviewStatus);
  const app = await repo.findApplicationById(submission.application_id);
  if (approvedLike && submission.field_training_tasks?.is_final_task && app) {
    await repo.updateApplication(app.id, { final_task_status: 'approved' });
  }
  if (reviewStatus === 'needs_revision' && submission.field_training_tasks?.is_final_task) {
    await repo.updateApplication(submission.application_id, { final_task_status: 'pending' });
  }
  if (app) {
    await workflow.persistEligibility(app.id);
  }

  const oppFull = await repo.findById(opp.id);
  await ftNotify.notifyStudentTaskReviewed({
    studentId: submission.student_id,
    opportunityId: opp.id,
    opportunityTitle: oppFull?.title || opp.title,
    taskTitle: submission.field_training_tasks?.title,
    reviewStatus,
  });

  await recordAudit({
    userId: user.userId,
    actionType: 'FIELD_TRAINING_SUBMISSION_REVIEWED',
    entityType: 'field_training_task_submission',
    entityId: submissionId,
    newValues: {
      review_status: reviewStatus,
      manual_score: body.manual_score ?? null,
    },
  });

  return { submission: repo.mapSubmissionRow(updated) };
}

async function getEligibilityCatalog() {
  const universities = await ftEligibility.findEligibilityCatalog();
  return { universities };
}

async function listOpportunityEligibility(opportunityId, user) {
  const opp = await repo.findById(opportunityId);
  if (!opp) throw new ApiError(404, 'Opportunity not found');
  await assertManageOpportunityAccess(user, opp);

  const studentUniversityId = resolveApplicationStudentUniversityId(user, undefined);
  const apps = await repo.findApplicationsByOpportunity(opportunityId, {
    status: 'approved',
    studentUniversityId,
    academicSupervisorWhere: supervisorScope.applicationSupervisorWhere(user),
  });
  const profiles = await repo.findStudentProfilesByIds([...new Set(apps.map((a) => a.student_id))]);
  const byId = Object.fromEntries(profiles.map((profile) => [profile.id, profile]));

  const hoursByApp = await hoursMod.calculateHoursProgressForApplications(
    apps.map((app) => ({ id: app.id, opportunity_id: opportunityId })),
    new Map([[opportunityId, opp.required_training_hours ?? null]])
  );
  const progressByApp = await taskProgress.calculateTaskProgressForApplications(
    apps.map((app) => ({
      id: app.id,
      opportunity_id: opportunityId,
      student_id: app.student_id,
      status: app.status,
    })),
    { opportunitiesById: new Map([[opportunityId, opp]]) }
  );

  const finalTasks = await prisma.field_training_tasks.findMany({
    where: { opportunity_id: opportunityId, is_final_task: true },
    select: {
      id: true,
      requires_ai_self_evaluation: true,
      field_training_task_submissions: {
        select: {
          application_id: true,
          review_status: true,
          student_self_evaluation_input: true,
          ai_response_inserted_text: true,
          ai_evaluated_at: true,
        },
      },
    },
  });

  const officialMod = require('./fieldTraining.officialResult.service');
  const officialRows = await officialMod.resolveFieldTrainingApprovedResults(
    apps.map((app) => app.id),
    {
      applications: apps,
      opportunity: opp,
      opportunities: new Map([[opportunityId, opp]]),
    }
  );
  const officialByApp = new Map(
    officialRows.filter(Boolean).map((row) => [row.applicationId, row])
  );

  const participants = apps.map((app) => {
    const mapped = mapApplicationAdminRow(app, byId[app.student_id], opp, hoursByApp.get(app.id));
    const finalTaskSubs = finalTasks.flatMap((task) =>
      (task.field_training_task_submissions || [])
        .filter((sub) => sub.application_id === app.id)
        .map((sub) => ({
          task_id: task.id,
          requires_ai_self_evaluation: task.requires_ai_self_evaluation,
          review_status: sub.review_status,
          ai_self_evaluation_completed: Boolean(
            sub.student_self_evaluation_input || sub.ai_response_inserted_text || sub.ai_evaluated_at
          ),
        }))
    );
    const aiRequired = finalTasks.some((t) => t.requires_ai_self_evaluation);
    const aiCompleted = !aiRequired
      ? null
      : finalTaskSubs.some((s) => s.requires_ai_self_evaluation && s.ai_self_evaluation_completed);

    return {
      application_id: mapped.id,
      student_id: mapped.student_id,
      student_name: mapped.student_name,
      student_email: mapped.student_email,
      student_university: mapped.student_university,
      student_university_specialty_label: mapped.student_university_specialty_label,
      university_student_number: byId[app.student_id]?.university_student_number || null,
      training_status: mapped.training_status,
      task_progress: mapped.task_progress || progressByApp.get(app.id) || null,
      attendance_percentage: mapped.attendance_percentage,
      minimum_attendance_percentage: opp.minimum_attendance_percentage ?? null,
      training_hours: mapped.training_hours,
      final_task_status: mapped.final_task_status,
      pre_assessment_score:
        app.pre_assessment_score != null ? Number(app.pre_assessment_score) : null,
      post_assessment_score: mapped.post_assessment_score,
      minimum_post_assessment_score:
        opp.minimum_post_assessment_score != null ? Number(opp.minimum_post_assessment_score) : null,
      ai_self_evaluation_completed: aiCompleted,
      eligibility_status:
        officialByApp.get(app.id)?.eligibilityDb || mapped.completion_eligibility_status,
      eligibility_reason: mapped.eligibility_reason,
      qualification: officialMod.toPublicQualificationFromOfficial(officialByApp.get(app.id)),
      expelled_at: mapped.expelled_at,
      expulsion_reason: mapped.expulsion_reason,
      completion_letter_issued_at:
        officialByApp.get(app.id)?.eligibility === 'ELIGIBLE'
          ? mapped.completion_letter_issued_at
          : null,
    };
  });

  return {
    opportunity: {
      id: opp.id,
      title: opp.title,
      minimum_attendance_percentage: opp.minimum_attendance_percentage ?? null,
      required_training_hours:
        opp.required_training_hours != null ? Number(opp.required_training_hours) : null,
      minimum_post_assessment_score:
        opp.minimum_post_assessment_score != null ? Number(opp.minimum_post_assessment_score) : null,
      requires_final_task: opp.requires_final_task ?? true,
      requires_post_assessment: opp.requires_post_assessment ?? true,
      requires_pre_assessment: opp.requires_pre_assessment ?? true,
    },
    participants,
  };
}

async function getOpportunityOverviewSummary(opportunityId, user) {
  try {
    const opp = await repo.findById(opportunityId);
    if (!opp) throw new ApiError(404, 'Opportunity not found');
    await assertManageOpportunityAccess(user, opp);

    const studentUniversityId = resolveApplicationStudentUniversityId(user, undefined);
    const apps = await prisma.field_training_applications.findMany({
      where: { opportunity_id: opportunityId },
      select: {
        id: true,
        student_id: true,
        status: true,
        training_status: true,
        attendance_percentage: true,
        completion_letter_issued_at: true,
        completion_eligibility_status: true,
      },
    });

    let scopedApps = apps;
    if (studentUniversityId) {
      const students = apps.length
        ? await prisma.users.findMany({
            where: {
              id: { in: [...new Set(apps.map((a) => a.student_id))] },
              primary_university_id: studentUniversityId,
            },
            select: { id: true },
          })
        : [];
      const allowed = new Set(students.map((s) => s.id));
      scopedApps = apps.filter((a) => allowed.has(a.student_id));
    }

    const approved = scopedApps.filter((a) => a.status === 'approved');
    const inTrainingStatuses = new Set([
      'in_training',
      'task_pending',
      'task_submitted',
      'post_assessment_pending',
      'post_assessment_completed',
    ]);
    const withPct = approved.filter((a) => a.attendance_percentage != null);
    const avgAttendance = withPct.length
      ? Math.round(withPct.reduce((acc, a) => acc + Number(a.attendance_percentage), 0) / withPct.length)
      : null;

    const scopedAppIds = scopedApps.map((a) => a.id);
    const [sessionCount, pendingReviews] = await Promise.all([
      prisma.field_training_sessions.count({ where: { opportunity_id: opportunityId } }),
      scopedAppIds.length
        ? prisma.field_training_task_submissions.count({
            where: {
              application_id: { in: scopedAppIds },
              review_status: 'pending',
            },
          })
        : 0,
    ]);

    return {
      applicationCount: scopedApps.length,
      approvedCount: approved.length,
      approvedNonExpelledCount: approved.filter((a) => a.training_status !== 'expelled').length,
      inTrainingCount: approved.filter((a) => inTrainingStatuses.has(a.training_status)).length,
      avgAttendance,
      pendingReviews,
      eligibleCount: approved.filter((a) => a.completion_eligibility_status === 'eligible').length,
      ineligibleCount: approved.filter((a) => a.completion_eligibility_status === 'ineligible').length,
      eligibilityPendingCount: approved.filter((a) => {
        const bucket = eligibilityBucket(a);
        return bucket === 'PENDING';
      }).length,
      lettersIssued: approved.filter(
        (a) => a.completion_letter_issued_at || a.training_status === 'completed'
      ).length,
      expelledCount: scopedApps.filter((a) => a.training_status === 'expelled').length,
      sessionCount,
    };
  } catch (err) {
    rethrowFieldTrainingReadError(err);
  }
}

module.exports = {
  buildStudentWhere,
  getEligibilityCatalog,
  listOpportunityEligibility,
  listAdminOpportunities: adminOpportunities.listAdminOpportunities,
  getAdminStats: adminOpportunities.getAdminStats,
  getAdminOpportunityById: adminOpportunities.getAdminOpportunityById,
  createAdminOpportunity: adminOpportunities.createAdminOpportunity,
  updateAdminOpportunity: adminOpportunities.updateAdminOpportunity,
  publishOpportunity: adminOpportunities.publishOpportunity,
  archiveOpportunity: adminOpportunities.archiveOpportunity,
  listOpportunityApplications: ftApplications.listOpportunityApplications,
  getOpportunityOverviewSummary,
  reviewApplication: ftApplications.reviewApplication,
  listStudentOpportunities: ftApplications.listStudentOpportunities,
  listMyApplications: ftApplications.listMyApplications,
  getStudentOpportunityById: ftApplications.getStudentOpportunityById,
  applyToOpportunity: ftApplications.applyToOpportunity,
  cancelApplication: ftApplications.cancelApplication,
  listOpportunityTasks,
  createOpportunityTask,
  updateOpportunityTask,
  deleteOpportunityTask,
  listOpportunitySubmissions,
  getSubmissionDownloadUrl,
  downloadSubmissionFile,
  getTaskInstructionDownloadUrl,
  downloadTaskInstructionFile,
  submitTaskFile,
  listStudentOpportunityTasks,
  reviewSubmission,
  getAiSupportedSubmissionFileTypes,
};
