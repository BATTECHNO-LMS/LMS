'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { recordAudit } = require('../../utils/auditRecorder');
const engine = require('./fieldTraining.rubric.engine');
const repo = require('./fieldTraining.repository');
const { assertManageOpportunityAccess } = require('./fieldTraining.access');

function mapCriterion(row) {
  return engine.normalizeCriterion({
    id: row.id,
    criterion_name: row.criterion_name,
    criterion_description: row.criterion_description,
    max_marks: row.max_marks != null ? Number(row.max_marks) : 10,
    weight: row.weight != null ? Number(row.weight) : 0,
    performance_levels: row.performance_levels,
    acceptance_conditions: row.acceptance_conditions,
    required_evidence: row.required_evidence,
    is_mandatory: row.is_mandatory,
    grader_instructions: row.grader_instructions,
    student_visible: row.student_visible,
    sort_order: row.sort_order,
  });
}

async function loadRubric(rubricId) {
  const rubric = await prisma.rubrics.findUnique({
    where: { id: rubricId },
    include: { rubric_criteria: { orderBy: [{ sort_order: 'asc' }, { created_at: 'asc' }] } },
  });
  if (!rubric) throw new ApiError(404, 'Rubric not found');
  return rubric;
}

function snapshotFromRubric(rubric) {
  return {
    rubric_id: rubric.id,
    title: rubric.title,
    description: rubric.description,
    criteria: (rubric.rubric_criteria || []).map(mapCriterion),
  };
}

async function listReusableRubrics() {
  const rows = await prisma.rubrics.findMany({
    orderBy: { updated_at: 'desc' },
    take: 100,
    include: { rubric_criteria: true },
  });
  return {
    rubrics: rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      status: row.status,
      criteria_count: row.rubric_criteria.length,
      criteria: row.rubric_criteria.map(mapCriterion),
    })),
  };
}

async function resolveWritableRubricId(body) {
  if (!body.id) return null;
  const existing = await prisma.rubrics.findUnique({
    where: { id: body.id },
    include: {
      assessments: { select: { id: true }, take: 1 },
      field_training_rubric_versions: { select: { id: true }, take: 1 },
    },
  });
  if (!existing) throw new ApiError(404, 'Rubric not found');
  const fieldTrainingOwned = existing.field_training_rubric_versions.length > 0;
  if (!fieldTrainingOwned) {
    return null;
  }
  return existing.id;
}

async function saveReusableRubric(body, user) {
  const validation = engine.validateRubricDefinition(body.criteria || [], {
    requireCompleteWeights: Boolean(body.publish),
  });
  if (!validation.valid) {
    throw new ApiError(400, 'Rubric definition is invalid', validation.errors, 'RUBRIC_INVALID');
  }
  const writableId = await resolveWritableRubricId(body);
  const rubric = writableId
    ? await prisma.rubrics.update({
        where: { id: writableId },
        data: {
          title: String(body.title || '').trim(),
          description: body.description || null,
          status: body.status || 'active',
          updated_at: new Date(),
        },
      })
    : await prisma.rubrics.create({
        data: {
          title: String(body.title || '').trim() || 'Field training rubric',
          description: body.description || null,
          status: body.status || 'active',
        },
      });

  await prisma.rubric_criteria.deleteMany({ where: { rubric_id: rubric.id } });
  for (const criterion of validation.criteria) {
    await prisma.rubric_criteria.create({
      data: {
        rubric_id: rubric.id,
        criterion_name: criterion.criterion_name,
        criterion_description: criterion.criterion_description,
        weight: criterion.weight,
        max_marks: criterion.max_marks,
        performance_levels: criterion.performance_levels,
        acceptance_conditions: criterion.acceptance_conditions,
        required_evidence: criterion.required_evidence,
        is_mandatory: criterion.is_mandatory,
        grader_instructions: criterion.grader_instructions,
        student_visible: criterion.student_visible,
        sort_order: criterion.sort_order,
      },
    });
  }

  const full = await loadRubric(rubric.id);
  const latest = await prisma.field_training_rubric_versions.findFirst({
    where: { rubric_id: rubric.id },
    orderBy: { version_number: 'desc' },
  });
  const version = await prisma.field_training_rubric_versions.create({
    data: {
      rubric_id: rubric.id,
      version_number: (latest?.version_number || 0) + 1,
      snapshot_json: snapshotFromRubric(full),
      created_by_id: user.userId,
    },
  });
  await recordAudit({
    userId: user.userId,
    actionType: 'FIELD_TRAINING_RUBRIC_SAVED',
    entityType: 'rubrics',
    entityId: rubric.id,
    newValues: { version: version.version_number },
  });
  return { rubric: { ...snapshotFromRubric(full), status: full.status }, version };
}

async function attachRubricToTask(taskId, body, user) {
  const task = await repo.findTaskById(taskId);
  if (!task) throw new ApiError(404, 'Task not found');
  await assertManageOpportunityAccess(user, task.field_training_opportunities);
  const rubric = await loadRubric(body.rubric_id);
  const validation = engine.validateRubricDefinition(rubric.rubric_criteria.map(mapCriterion), {
    requireCompleteWeights: true,
  });
  if (!validation.valid) {
    throw new ApiError(400, 'Rubric cannot be attached until weights total 100', validation.errors, 'RUBRIC_INVALID');
  }
  let version = body.rubric_version_id
    ? await prisma.field_training_rubric_versions.findUnique({ where: { id: body.rubric_version_id } })
    : await prisma.field_training_rubric_versions.findFirst({
        where: { rubric_id: rubric.id },
        orderBy: { version_number: 'desc' },
      });
  if (!version) {
    version = await prisma.field_training_rubric_versions.create({
      data: {
        rubric_id: rubric.id,
        version_number: 1,
        snapshot_json: snapshotFromRubric(rubric),
        created_by_id: user.userId,
      },
    });
  }
  const gradeScale = body.grade_scale != null ? Number(body.grade_scale) : Number(task.grade_scale || 100);
  if (!(gradeScale > 0)) {
    throw new ApiError(400, 'Grade scale must be greater than zero', null, 'RUBRIC_INVALID');
  }
  await prisma.field_training_tasks.update({
    where: { id: taskId },
    data: {
      rubric_id: rubric.id,
      rubric_version_id: version.id,
      criteria_published: Boolean(body.criteria_published),
      grade_scale: gradeScale,
    },
  });
  return getTaskEvaluationAdmin(taskId, user);
}

async function getTaskEvaluationAdmin(taskId, user) {
  const task = await prisma.field_training_tasks.findUnique({
    where: { id: taskId },
    include: {
      field_training_opportunities: true,
      rubric_version: true,
      field_training_task_reference_materials: { orderBy: { created_at: 'asc' } },
    },
  });
  if (!task) throw new ApiError(404, 'Task not found');
  await assertManageOpportunityAccess(user, task.field_training_opportunities);
  return {
    task_id: task.id,
    rubric_id: task.rubric_id,
    rubric_version_id: task.rubric_version_id,
    criteria_published: Boolean(task.criteria_published),
    grade_scale: task.grade_scale != null ? Number(task.grade_scale) : 100,
    rubric: task.rubric_version?.snapshot_json || null,
    reference_materials: task.field_training_task_reference_materials,
  };
}

async function saveReferenceMaterial(taskId, body, user) {
  const task = await repo.findTaskById(taskId);
  if (!task) throw new ApiError(404, 'Task not found');
  await assertManageOpportunityAccess(user, task.field_training_opportunities);
  if (!engine.REFERENCE_KINDS.includes(String(body.kind || '').toUpperCase())) {
    throw new ApiError(400, 'Unsupported reference material kind');
  }
  if (!String(body.title || '').trim()) throw new ApiError(400, 'Reference title is required');
  const row = body.id
    ? await prisma.field_training_task_reference_materials.update({
        where: { id: body.id },
        data: {
          kind: String(body.kind).toUpperCase(),
          title: String(body.title).trim(),
          body_text: body.body_text || null,
          is_private: true,
          updated_at: new Date(),
        },
      })
    : await prisma.field_training_task_reference_materials.create({
        data: {
          task_id: taskId,
          kind: String(body.kind).toUpperCase(),
          title: String(body.title).trim(),
          body_text: body.body_text || null,
          is_private: true,
          created_by_id: user.userId,
        },
      });
  return { material: row };
}

async function deleteReferenceMaterial(taskId, materialId, user) {
  const task = await repo.findTaskById(taskId);
  if (!task) throw new ApiError(404, 'Task not found');
  await assertManageOpportunityAccess(user, task.field_training_opportunities);
  await prisma.field_training_task_reference_materials.deleteMany({
    where: { id: materialId, task_id: taskId },
  });
  return { id: materialId };
}

async function attachStudentCriteria(tasks) {
  const versionIds = [...new Set((tasks || []).map((task) => task.rubric_version_id).filter(Boolean))];
  const versions = versionIds.length
    ? await prisma.field_training_rubric_versions.findMany({ where: { id: { in: versionIds } } })
    : [];
  const byId = new Map(versions.map((row) => [row.id, row.snapshot_json]));
  return (tasks || []).map((task) => {
    const snapshot = task.criteria_published ? byId.get(task.rubric_version_id) : null;
    const safeTask = { ...task };
    for (const key of engine.STUDENT_FORBIDDEN_KEYS) delete safeTask[key];
    delete safeTask.field_training_task_reference_materials;
    delete safeTask.reference_materials;
    return {
      ...safeTask,
      evaluation_criteria: snapshot ? engine.publicCriteria(snapshot.criteria || []) : [],
    };
  });
}

async function hydrateStudentTasks(opportunityId, tasks) {
  const ids = (tasks || []).map((task) => task.id);
  if (!ids.length) return tasks;
  const rows = await prisma.field_training_tasks.findMany({
    where: { id: { in: ids } },
    select: { id: true, rubric_version_id: true, criteria_published: true, grade_scale: true },
  });
  const byId = new Map(rows.map((row) => [row.id, row]));
  const merged = tasks.map((task) => ({ ...task, ...(byId.get(task.id) || {}) }));
  return attachStudentCriteria(merged);
}

function criteriaFromVersion(version) {
  const snapshot = version?.snapshot_json || {};
  return Array.isArray(snapshot.criteria) ? snapshot.criteria : [];
}

async function getGradingWorkspace(submissionId, user) {
  const submission = await repo.findSubmissionById(submissionId);
  if (!submission) throw new ApiError(404, 'Submission not found');
  const opp = submission.field_training_tasks?.field_training_opportunities;
  if (!opp) throw new ApiError(404, 'Opportunity not found');
  await assertManageOpportunityAccess(user, opp);
  const task = await prisma.field_training_tasks.findUnique({
    where: { id: submission.task_id },
    include: { rubric_version: true, field_training_task_reference_materials: true },
  });
  const existing = await prisma.field_training_submission_rubric_grades.findUnique({
    where: { submission_id: submissionId },
    include: { rubric_version: true },
  });
  const version = existing?.rubric_version || task?.rubric_version || null;
  const criteria = criteriaFromVersion(version);
  const calculation = engine.calculateRubricScore({
    criteria,
    scores: existing?.scores_json || {},
    gradeScale: task?.grade_scale != null ? Number(task.grade_scale) : 100,
  });
  return {
    submission: repo.mapSubmissionRow(submission, { exposeAiAudit: true }),
    rubric_version: version
      ? { id: version.id, version_number: version.version_number, snapshot: version.snapshot_json }
      : null,
    grade: existing,
    calculation,
    reference_materials: task?.field_training_task_reference_materials || [],
  };
}

async function saveGradingDraft(submissionId, body, user) {
  const workspace = await getGradingWorkspace(submissionId, user);
  if (!workspace.rubric_version) throw new ApiError(400, 'Attach a rubric before criterion grading');
  if (workspace.grade?.status === 'published') {
    throw new ApiError(409, 'Published rubric grades cannot be overwritten by a draft');
  }
  const calculation = engine.calculateRubricScore({
    criteria: workspace.rubric_version.snapshot.criteria || [],
    scores: body.scores || {},
    gradeScale: workspace.calculation.max_score,
  });
  if (calculation.errors.some((error) => error.code === 'SCORE_OUT_OF_RANGE')) {
    throw new ApiError(400, 'Criterion scores are outside the allowed range', calculation.errors, 'RUBRIC_SCORE_INVALID');
  }
  const grade = await prisma.field_training_submission_rubric_grades.upsert({
    where: { submission_id: submissionId },
    update: {
      scores_json: body.scores || {},
      normalized_score: calculation.normalized_score,
      max_score: calculation.max_score,
      status: 'draft',
      grader_id: user.userId,
      updated_at: new Date(),
    },
    create: {
      submission_id: submissionId,
      rubric_version_id: workspace.rubric_version.id,
      scores_json: body.scores || {},
      normalized_score: calculation.normalized_score,
      max_score: calculation.max_score,
      status: 'draft',
      grader_id: user.userId,
    },
  });
  return { grade, calculation };
}

async function publishRubricGrade(submissionId, body, user) {
  const existing = await prisma.field_training_submission_rubric_grades.findUnique({
    where: { submission_id: submissionId },
  });
  if (existing?.status === 'published') {
    throw new ApiError(409, 'Published rubric grades are historical and cannot be republished');
  }
  const draft = await saveGradingDraft(submissionId, body, user);
  const workspace = await getGradingWorkspace(submissionId, user);
  const calculation = engine.calculateRubricScore({
    criteria: workspace.rubric_version.snapshot.criteria || [],
    scores: body.scores || draft.grade.scores_json,
    gradeScale: workspace.calculation.max_score,
    requireComplete: true,
  });
  if (!calculation.valid) {
    throw new ApiError(400, 'Rubric grade is incomplete or invalid', calculation.errors, 'RUBRIC_SCORE_INVALID');
  }
  const ftService = require('./fieldTraining.service');
  const reviewed = await ftService.reviewSubmission(
    submissionId,
    {
      review_status: body.review_status || 'graded',
      instructor_feedback: body.instructor_feedback || null,
      manual_feedback: body.instructor_feedback || null,
      manual_score: calculation.normalized_score,
      max_score: calculation.max_score,
    },
    user
  );
  const grade = await prisma.field_training_submission_rubric_grades.update({
    where: { submission_id: submissionId },
    data: {
      scores_json: body.scores || draft.grade.scores_json,
      normalized_score: calculation.normalized_score,
      max_score: calculation.max_score,
      status: 'published',
      published_at: new Date(),
      grader_id: user.userId,
      updated_at: new Date(),
    },
  });
  const competency = require('./fieldTraining.competency.service');
  await competency.recalculateAfterReview(submissionId, 'RUBRIC_PUBLISHED');
  return { grade, calculation, submission: reviewed.submission };
}

module.exports = {
  listReusableRubrics,
  saveReusableRubric,
  attachRubricToTask,
  getTaskEvaluationAdmin,
  saveReferenceMaterial,
  deleteReferenceMaterial,
  hydrateStudentTasks,
  getGradingWorkspace,
  saveGradingDraft,
  publishRubricGrade,
};
