'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { recordAudit } = require('../../utils/auditRecorder');
const assignment = require('./fieldTraining.taskAssignment.service');
const engine = require('./fieldTraining.learningPath.engine');

const PATH_INCLUDE = {
  stages: {
    orderBy: { sort_order: 'asc' },
    include: { tasks: { orderBy: { sort_order: 'asc' } } },
  },
  prerequisites: true,
};

function mapPath(row) {
  if (!row) return null;
  return {
    id: row.id,
    opportunity_id: row.opportunity_id,
    progression_mode: row.progression_mode,
    status: row.status,
    sequential_condition: row.sequential_condition,
    published_at: row.published_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
    stages: (row.stages || []).map((stage) => ({
      id: stage.id,
      code: stage.code,
      title_ar: stage.title_ar,
      title_en: stage.title_en,
      description: stage.description,
      sort_order: stage.sort_order,
      estimated_hours: stage.estimated_hours != null ? Number(stage.estimated_hours) : null,
      is_milestone: Boolean(stage.is_milestone),
      milestone_condition: stage.milestone_condition,
      release_at: stage.release_at,
      instructor_released: Boolean(stage.instructor_released),
      tasks: (stage.tasks || []).map((item) => ({
        id: item.id,
        task_id: item.task_id,
        sort_order: item.sort_order,
        release_at: item.release_at,
        instructor_released: Boolean(item.instructor_released),
      })),
    })),
    prerequisites: (row.prerequisites || []).map((rule) => ({
      id: rule.id,
      task_id: rule.task_id,
      prerequisite_task_id: rule.prerequisite_task_id,
      prerequisite_stage_id: rule.prerequisite_stage_id,
      condition: rule.condition,
    })),
  };
}

async function loadPath(opportunityId) {
  return prisma.field_training_learning_paths.findUnique({
    where: { opportunity_id: opportunityId },
    include: PATH_INCLUDE,
  });
}

async function loadOverrides(opportunityId, studentId = null) {
  return prisma.field_training_learning_path_overrides.findMany({
    where: {
      opportunity_id: opportunityId,
      revoked_at: null,
      ...(studentId ? { student_id: studentId } : {}),
    },
    orderBy: { created_at: 'desc' },
  });
}

async function loadSubmissions(opportunityId, studentId = null) {
  return prisma.field_training_task_submissions.findMany({
    where: {
      field_training_tasks: { opportunity_id: opportunityId },
      ...(studentId ? { student_id: studentId } : {}),
    },
  });
}

async function studentApplicability(opportunityId) {
  const ctx = await assignment.loadOpportunityAssignmentContext(opportunityId);
  return ctx.students.map((student) => ({
    student_id: student.id,
    applicable_task_ids: ctx.tasks
      .filter((task) => task.is_published !== false && assignment.resolveForStudent(task, student, ctx.mappingIndex).applies)
      .map((task) => task.id),
  }));
}

async function validateOpportunityPath(opportunityId, mapped) {
  const ctx = await assignment.loadOpportunityAssignmentContext(opportunityId);
  return engine.validateLearningPathGraph({
    tasks: ctx.tasks,
    stages: mapped?.stages || [],
    prerequisites: mapped?.prerequisites || [],
    progressionMode: mapped?.progression_mode,
    studentApplicability: await studentApplicability(opportunityId),
  });
}

async function getLearningPath(opportunityId) {
  const path = await loadPath(opportunityId);
  const mapped = mapPath(path);
  const validation = mapped ? await validateOpportunityPath(opportunityId, mapped) : { valid: true, errors: [] };
  const history = path
    ? await prisma.field_training_learning_path_history.findMany({
        where: { path_id: path.id },
        orderBy: { created_at: 'desc' },
        take: 40,
      })
    : [];
  const overrides = path ? await loadOverrides(opportunityId) : [];
  return { path: mapped, validation, history, overrides };
}

function normalizeStages(stages = []) {
  return (Array.isArray(stages) ? stages : []).map((stage, index) => ({
    id: stage.id || null,
    code: stage.code ? String(stage.code).slice(0, 80) : null,
    title_ar: String(stage.title_ar || stage.title || '').trim(),
    title_en: stage.title_en ? String(stage.title_en).trim() : null,
    description: stage.description ? String(stage.description) : null,
    sort_order: Number.isFinite(Number(stage.sort_order)) ? Number(stage.sort_order) : index,
    estimated_hours: stage.estimated_hours === '' || stage.estimated_hours == null ? null : Number(stage.estimated_hours),
    is_milestone: Boolean(stage.is_milestone),
    milestone_condition: engine.normalizeCondition(stage.milestone_condition, engine.CONDITION.PUBLISHED_EVALUATION),
    release_at: stage.release_at ? new Date(stage.release_at) : null,
    instructor_released: Boolean(stage.instructor_released),
    tasks: (stage.tasks || stage.task_ids || []).map((row, taskIndex) => {
      const taskId = typeof row === 'string' ? row : row.task_id || row.id;
      return {
        task_id: taskId,
        sort_order: typeof row === 'object' && Number.isFinite(Number(row.sort_order)) ? Number(row.sort_order) : taskIndex,
        release_at: typeof row === 'object' && row.release_at ? new Date(row.release_at) : null,
        instructor_released: typeof row === 'object' ? Boolean(row.instructor_released) : false,
      };
    }),
  }));
}

async function saveLearningPath(opportunityId, body, user) {
  const existing = await loadPath(opportunityId);
  const nextMode = engine.normalizeMode(body.progression_mode || existing?.progression_mode);
  const stages = normalizeStages(body.stages || mapPath(existing)?.stages || []);
  const prerequisites = Array.isArray(body.prerequisites) ? body.prerequisites : mapPath(existing)?.prerequisites || [];
  const publishingChange = existing?.status === 'published';
  if (publishingChange && (!body.confirm_published_change || !String(body.reason || '').trim())) {
    throw new ApiError(400, 'Published learning-path changes require confirmation and a reason', null, 'PATH_CHANGE_CONFIRMATION_REQUIRED');
  }

  const draftView = {
    progression_mode: nextMode,
    stages,
    prerequisites,
  };
  const validation = await validateOpportunityPath(opportunityId, draftView);
  if ((body.status === 'published' || existing?.status === 'published') && !validation.valid) {
    throw new ApiError(400, 'Learning path graph is not valid for publication', validation.errors, 'PATH_GRAPH_INVALID');
  }

  const saved = await prisma.$transaction(async (tx) => {
    const path = existing
      ? await tx.field_training_learning_paths.update({
          where: { id: existing.id },
          data: {
            progression_mode: nextMode,
            sequential_condition: engine.normalizeCondition(body.sequential_condition || existing.sequential_condition),
            updated_by_id: user.userId,
            updated_at: new Date(),
          },
        })
      : await tx.field_training_learning_paths.create({
          data: {
            opportunity_id: opportunityId,
            progression_mode: nextMode,
            sequential_condition: engine.normalizeCondition(body.sequential_condition),
            status: 'draft',
            created_by_id: user.userId,
            updated_by_id: user.userId,
          },
        });

    await tx.field_training_task_prerequisites.deleteMany({ where: { path_id: path.id } });
    await tx.field_training_learning_path_stage_tasks.deleteMany({ where: { path_id: path.id } });
    await tx.field_training_learning_path_stages.deleteMany({ where: { path_id: path.id } });

    const stageIdMap = new Map();
    for (const stage of stages) {
      const created = await tx.field_training_learning_path_stages.create({
        data: {
          ...(/^[0-9a-f-]{36}$/i.test(String(stage.id || '')) ? { id: stage.id } : {}),
          path_id: path.id,
          code: stage.code,
          title_ar: stage.title_ar,
          title_en: stage.title_en,
          description: stage.description,
          sort_order: stage.sort_order,
          estimated_hours: stage.estimated_hours,
          is_milestone: stage.is_milestone,
          milestone_condition: stage.milestone_condition,
          release_at: stage.release_at,
          instructor_released: stage.instructor_released,
        },
      });
      if (stage.id) stageIdMap.set(String(stage.id), created.id);
      stageIdMap.set(String(created.id), created.id);
      for (const task of stage.tasks) {
        await tx.field_training_learning_path_stage_tasks.create({
          data: {
            path_id: path.id,
            stage_id: created.id,
            task_id: task.task_id,
            sort_order: task.sort_order,
            release_at: task.release_at,
            instructor_released: task.instructor_released,
          },
        });
      }
    }

    for (const rule of prerequisites) {
      await tx.field_training_task_prerequisites.create({
        data: {
          path_id: path.id,
          task_id: rule.task_id,
          prerequisite_task_id: rule.prerequisite_task_id || null,
          prerequisite_stage_id: rule.prerequisite_stage_id
            ? stageIdMap.get(String(rule.prerequisite_stage_id)) || rule.prerequisite_stage_id
            : null,
          condition: engine.normalizeCondition(rule.condition),
        },
      });
    }

    await tx.field_training_learning_path_history.create({
      data: {
        path_id: path.id,
        opportunity_id: opportunityId,
        actor_id: user.userId,
        action: existing ? 'UPDATE' : 'CREATE',
        reason: body.reason || null,
        before_json: mapPath(existing),
        after_json: { progression_mode: nextMode, stages, prerequisites },
      },
    });
    return path.id;
  });

  await recordAudit({
    userId: user.userId,
    actionType: 'FIELD_TRAINING_LEARNING_PATH_SAVED',
    entityType: 'field_training_learning_path',
    entityId: saved,
    newValues: { opportunity_id: opportunityId, progression_mode: nextMode },
  });

  return getLearningPath(opportunityId);
}

async function publishLearningPath(opportunityId, body, user) {
  const current = await getLearningPath(opportunityId);
  if (!current.path) throw new ApiError(400, 'Create a learning path before publishing');
  if (!String(body.reason || '').trim()) {
    throw new ApiError(400, 'Publishing a learning path requires a reason');
  }
  if (!current.validation.valid) {
    throw new ApiError(400, 'Learning path graph is not valid for publication', current.validation.errors, 'PATH_GRAPH_INVALID');
  }
  await prisma.field_training_learning_paths.update({
    where: { id: current.path.id },
    data: { status: 'published', published_at: new Date(), updated_by_id: user.userId, updated_at: new Date() },
  });
  await prisma.field_training_learning_path_history.create({
    data: {
      path_id: current.path.id,
      opportunity_id: opportunityId,
      actor_id: user.userId,
      action: 'PUBLISH',
      reason: body.reason,
      before_json: current.path,
      after_json: { status: 'published' },
    },
  });
  return getLearningPath(opportunityId);
}

async function unpublishLearningPath(opportunityId, body, user) {
  const current = await loadPath(opportunityId);
  if (!current) throw new ApiError(404, 'Learning path not found');
  if (!String(body.reason || '').trim()) throw new ApiError(400, 'Unpublishing requires a reason');
  await prisma.field_training_learning_paths.update({
    where: { id: current.id },
    data: { status: 'draft', updated_by_id: user.userId, updated_at: new Date() },
  });
  await prisma.field_training_learning_path_history.create({
    data: {
      path_id: current.id,
      opportunity_id: opportunityId,
      actor_id: user.userId,
      action: 'UNPUBLISH',
      reason: body.reason,
      before_json: { status: current.status },
      after_json: { status: 'draft' },
    },
  });
  return getLearningPath(opportunityId);
}

async function releasePathItem(opportunityId, body, user) {
  const path = await loadPath(opportunityId);
  if (!path) throw new ApiError(404, 'Learning path not found');
  if (!String(body.reason || '').trim()) throw new ApiError(400, 'Release requires a reason');
  if (body.task_id) {
    await prisma.field_training_learning_path_stage_tasks.updateMany({
      where: { path_id: path.id, task_id: body.task_id },
      data: { instructor_released: true },
    });
  } else if (body.stage_id) {
    await prisma.field_training_learning_path_stages.updateMany({
      where: { path_id: path.id, id: body.stage_id },
      data: { instructor_released: true },
    });
  } else {
    throw new ApiError(400, 'Release requires a task or stage');
  }
  await prisma.field_training_learning_path_history.create({
    data: {
      path_id: path.id,
      opportunity_id: opportunityId,
      actor_id: user.userId,
      action: 'RELEASE',
      reason: body.reason,
      after_json: { task_id: body.task_id || null, stage_id: body.stage_id || null },
    },
  });
  return getLearningPath(opportunityId);
}

async function createOverride(opportunityId, body, user) {
  const path = await loadPath(opportunityId);
  if (!path) throw new ApiError(404, 'Learning path not found');
  if (!body.student_id) throw new ApiError(400, 'Student is required');
  if (!String(body.reason || '').trim()) throw new ApiError(400, 'Override requires a reason');
  if (!body.task_id && !body.stage_id) throw new ApiError(400, 'Override requires a task or stage');
  const row = await prisma.field_training_learning_path_overrides.create({
    data: {
      path_id: path.id,
      opportunity_id: opportunityId,
      student_id: body.student_id,
      task_id: body.task_id || null,
      stage_id: body.stage_id || null,
      action: 'UNLOCK',
      reason: String(body.reason).trim(),
      actor_id: user.userId,
    },
  });
  await prisma.field_training_learning_path_history.create({
    data: {
      path_id: path.id,
      opportunity_id: opportunityId,
      actor_id: user.userId,
      action: 'OVERRIDE',
      reason: body.reason,
      after_json: row,
    },
  });
  return { override: row, ...(await getLearningPath(opportunityId)) };
}

async function buildStudentJourney(opportunityId, studentId, tasks) {
  const path = await loadPath(opportunityId);
  const mapped = mapPath(path);
  const submissions = await loadSubmissions(opportunityId, studentId);
  const overrides = await loadOverrides(opportunityId, studentId);
  return engine.evaluateStudentJourney({
    path: mapped,
    stages: mapped?.stages || [],
    prerequisites: mapped?.prerequisites || [],
    tasks,
    submissions,
    overrides,
    studentId,
  });
}

async function attachStudentJourney(opportunityId, studentId, tasks) {
  const journey = await buildStudentJourney(opportunityId, studentId, tasks);
  const byId = new Map(journey.tasks.map((task) => [task.id, task]));
  return {
    tasks: tasks.map((task) => {
      const decorated = byId.get(task.id);
      if (!decorated) {
        return {
          ...task,
          learning_path_locked: false,
          learning_path_lock_reasons: [],
        };
      }
      return {
        ...task,
        learning_path_locked: decorated.learning_path_locked,
        learning_path_lock_reasons: decorated.learning_path_lock_reasons,
        learning_path_stage_id: decorated.learning_path_stage_id,
        learning_path_stage_title_ar: decorated.learning_path_stage_title_ar,
        learning_path_stage_title_en: decorated.learning_path_stage_title_en,
      };
    }),
    learning_path: {
      path: journey.path,
      current_stage: journey.current_stage,
      completed_stages: journey.completed_stages,
      upcoming_milestones: journey.upcoming_milestones,
      stages: journey.stages,
      mandatory_progress: journey.mandatory_progress,
      optional_opportunities: journey.optional_opportunities,
      locked_tasks: journey.locked_tasks,
      upcoming_deadlines: journey.upcoming_deadlines,
      recommended_next_task: journey.recommended_next_task,
    },
  };
}

async function assertStudentCanSubmitTask(task, studentId) {
  const repo = require('./fieldTraining.repository');
  const rows = await repo.findTasksByOpportunity(task.opportunity_id);
  const visible = await assignment.decorateTasksForStudent(
    task.opportunity_id,
    studentId,
    rows.filter((row) => row.is_published !== false)
  );
  const decorated = await attachStudentJourney(task.opportunity_id, studentId, visible);
  const current = decorated.tasks.find((row) => row.id === task.id);
  if (current?.learning_path_locked) {
    throw new ApiError(
      403,
      'هذه المهمة مقفلة حتى تتحقق المتطلبات السابقة',
      current.learning_path_lock_reasons,
      'TASK_PREREQUISITE_LOCKED'
    );
  }
}

async function progressionReport(opportunityId) {
  const ctx = await assignment.loadOpportunityAssignmentContext(opportunityId);
  const journeys = [];
  for (const student of ctx.students) {
    const personalized = ctx.tasks
      .filter((task) => task.is_published !== false)
      .map((task) => {
        const resolution = assignment.resolveForStudent(task, student, ctx.mappingIndex);
        return {
          id: task.id,
          title: task.title,
          due_date: task.due_date,
          is_required: Boolean(resolution.mandatory),
          is_published: task.is_published,
          effective_requirement: resolution.requirement,
          assignment: resolution,
        };
      })
      .filter((task) => task.assignment.applies);
    const journey = await buildStudentJourney(opportunityId, student.id, personalized);
    journeys.push({
      student_id: student.id,
      student_name: student.full_name,
      journey,
    });
  }
  return engine.buildProgressionReport({ journeys });
}

module.exports = {
  getLearningPath,
  saveLearningPath,
  publishLearningPath,
  unpublishLearningPath,
  releasePathItem,
  createOverride,
  attachStudentJourney,
  assertStudentCanSubmitTask,
  progressionReport,
  validateOpportunityPath,
};
