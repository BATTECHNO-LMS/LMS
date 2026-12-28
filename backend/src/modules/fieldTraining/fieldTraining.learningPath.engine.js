'use strict';

const { hasRealSubmission } = require('./fieldTraining.taskSemantics');

const PROGRESSION_MODE = Object.freeze({
  ALL_AVAILABLE: 'ALL_AVAILABLE',
  SEQUENTIAL: 'SEQUENTIAL',
  PREREQUISITE: 'PREREQUISITE',
  SCHEDULED: 'SCHEDULED',
  INSTRUCTOR_RELEASE: 'INSTRUCTOR_RELEASE',
});

const CONDITION = Object.freeze({
  SUBMISSION: 'SUBMISSION',
  PASSING: 'PASSING',
  PUBLISHED_EVALUATION: 'PUBLISHED_EVALUATION',
  MILESTONE_COMPLETION: 'MILESTONE_COMPLETION',
});

const ACCEPTED = Object.freeze(['approved', 'graded']);
const RETURNED = Object.freeze(['needs_revision', 'rejected']);

const FORECAST_ASSUMPTIONS = Object.freeze([
  'Forecast uses only applicable mandatory tasks that are still incomplete.',
  'Optional tasks are excluded from the completion forecast and are never treated as required.',
  'The estimate assumes one remaining mandatory task is completed per calendar day.',
  'Returned work is treated as incomplete until a new accepted evaluation is published.',
  'Existing submissions and grades are not rewritten by progression rules.',
]);

function normalizeMode(value) {
  const mode = String(value || PROGRESSION_MODE.ALL_AVAILABLE).trim().toUpperCase();
  return PROGRESSION_MODE[mode] || PROGRESSION_MODE.ALL_AVAILABLE;
}

function normalizeCondition(value, fallback = CONDITION.SUBMISSION) {
  const condition = String(value || fallback).trim().toUpperCase();
  return CONDITION[condition] || fallback;
}

function taskIdOf(task) {
  return String(task?.id || task?.task_id || '');
}

function isAccepted(submission) {
  if (!hasRealSubmission(submission)) return false;
  return ACCEPTED.includes(String(submission.review_status || '').toLowerCase());
}

function isReturned(submission) {
  if (!hasRealSubmission(submission)) return false;
  return RETURNED.includes(String(submission.review_status || '').toLowerCase());
}

function conditionMet(condition, submission) {
  const normalized = normalizeCondition(condition);
  if (normalized === CONDITION.SUBMISSION) return hasRealSubmission(submission);
  if (normalized === CONDITION.PASSING || normalized === CONDITION.PUBLISHED_EVALUATION) {
    return isAccepted(submission);
  }
  return false;
}

function stageTasks(stage, tasksById) {
  return (stage.tasks || [])
    .map((row) => {
      const task = tasksById.get(String(row.task_id || row.id));
      if (!task) return null;
      return { ...task, path_sort_order: row.sort_order ?? 0, release_at: row.release_at || stage.release_at || null, instructor_released: Boolean(row.instructor_released || stage.instructor_released) };
    })
    .filter(Boolean)
    .sort((a, b) => (a.path_sort_order || 0) - (b.path_sort_order || 0));
}

function applicableTasks(tasks, applicableIds) {
  const allowed = applicableIds ? new Set([...applicableIds].map(String)) : null;
  return (tasks || []).filter((task) => {
    if (task.is_published === false) return false;
    if (!allowed) return task.assignment ? Boolean(task.assignment.applies) : true;
    return allowed.has(taskIdOf(task));
  });
}

function milestoneComplete(stage, tasksById, submissionsByTask, applicableIds, condition) {
  const required = stageTasks(stage, tasksById).filter((task) => {
    if (applicableIds && !applicableIds.has(taskIdOf(task))) return false;
    return task.effective_requirement !== 'OPTIONAL' && task.is_required !== false;
  });
  if (!required.length) return true;
  return required.every((task) => conditionMet(condition || stage.milestone_condition, submissionsByTask.get(taskIdOf(task))));
}

function detectCycles(taskIds, edges) {
  const graph = new Map(taskIds.map((id) => [id, []]));
  for (const edge of edges) {
    if (!graph.has(edge.from) || !graph.has(edge.to)) continue;
    graph.get(edge.from).push(edge.to);
  }
  const visiting = new Set();
  const visited = new Set();
  const cycles = [];

  function walk(node, stack) {
    if (visiting.has(node)) {
      const start = stack.indexOf(node);
      cycles.push(stack.slice(start).concat(node));
      return;
    }
    if (visited.has(node)) return;
    visiting.add(node);
    stack.push(node);
    for (const next of graph.get(node) || []) walk(next, stack);
    stack.pop();
    visiting.delete(node);
    visited.add(node);
  }

  for (const id of taskIds) walk(id, []);
  return cycles;
}

function validateLearningPathGraph({
  tasks = [],
  stages = [],
  prerequisites = [],
  progressionMode = PROGRESSION_MODE.ALL_AVAILABLE,
  studentApplicability = [],
} = {}) {
  const errors = [];
  const taskById = new Map(tasks.map((task) => [taskIdOf(task), task]));
  const stageById = new Map(stages.map((stage) => [String(stage.id), stage]));
  const placed = new Map();

  for (const stage of stages) {
    if (!String(stage.title_ar || stage.title || '').trim()) {
      errors.push({ code: 'STAGE_TITLE_REQUIRED', stage_id: stage.id || null });
    }
    for (const row of stage.tasks || []) {
      const id = String(row.task_id || row.id || '');
      if (!taskById.has(id)) {
        errors.push({ code: 'UNKNOWN_TASK', task_id: id, stage_id: stage.id || null });
        continue;
      }
      if (placed.has(id)) {
        errors.push({ code: 'TASK_IN_MULTIPLE_STAGES', task_id: id });
      }
      placed.set(id, String(stage.id));
    }
  }

  const edges = [];
  for (const rule of prerequisites) {
    const taskId = String(rule.task_id || '');
    if (!taskById.has(taskId)) {
      errors.push({ code: 'UNKNOWN_DEPENDENT_TASK', task_id: taskId });
      continue;
    }
    const condition = normalizeCondition(rule.condition);
    if (rule.prerequisite_task_id) {
      const prereqId = String(rule.prerequisite_task_id);
      if (!taskById.has(prereqId)) {
        errors.push({ code: 'UNKNOWN_PREREQUISITE_TASK', task_id: taskId, prerequisite_task_id: prereqId });
        continue;
      }
      if (prereqId === taskId) {
        errors.push({ code: 'SELF_PREREQUISITE', task_id: taskId });
        continue;
      }
      edges.push({ from: prereqId, to: taskId });
      if (normalizeMode(progressionMode) === PROGRESSION_MODE.SEQUENTIAL) {
        const fromStage = stages.find((stage) => String(stage.id) === placed.get(prereqId));
        const toStage = stages.find((stage) => String(stage.id) === placed.get(taskId));
        if (fromStage && toStage && Number(fromStage.sort_order) > Number(toStage.sort_order)) {
          errors.push({
            code: 'IMPOSSIBLE_LATER_STAGE_PREREQUISITE',
            task_id: taskId,
            prerequisite_task_id: prereqId,
          });
        }
      }
    } else if (rule.prerequisite_stage_id) {
      const stageId = String(rule.prerequisite_stage_id);
      const stage = stageById.get(stageId);
      if (!stage) {
        errors.push({ code: 'UNKNOWN_PREREQUISITE_STAGE', task_id: taskId, prerequisite_stage_id: stageId });
        continue;
      }
      if (condition === CONDITION.MILESTONE_COMPLETION && !stage.is_milestone) {
        errors.push({ code: 'MILESTONE_REQUIRED', task_id: taskId, prerequisite_stage_id: stageId });
      }
      for (const row of stage.tasks || []) {
        edges.push({ from: String(row.task_id || row.id), to: taskId });
      }
    } else {
      errors.push({ code: 'PREREQUISITE_TARGET_REQUIRED', task_id: taskId });
    }
  }

  const cycles = detectCycles([...taskById.keys()], edges);
  for (const cycle of cycles) {
    errors.push({ code: 'CIRCULAR_DEPENDENCY', cycle });
  }

  for (const student of studentApplicability) {
    const applicable = new Set((student.applicable_task_ids || []).map(String));
    for (const rule of prerequisites) {
      const taskId = String(rule.task_id || '');
      if (!applicable.has(taskId)) continue;
      if (rule.prerequisite_task_id && !applicable.has(String(rule.prerequisite_task_id))) {
        errors.push({
          code: 'PREREQUISITE_UNAVAILABLE_TO_STUDENT',
          student_id: student.student_id,
          task_id: taskId,
          prerequisite_task_id: String(rule.prerequisite_task_id),
        });
      }
      if (rule.prerequisite_stage_id) {
        const stage = stageById.get(String(rule.prerequisite_stage_id));
        const stageApplicable = (stage?.tasks || []).some((row) => applicable.has(String(row.task_id || row.id)));
        if (!stageApplicable) {
          errors.push({
            code: 'PREREQUISITE_STAGE_UNAVAILABLE_TO_STUDENT',
            student_id: student.student_id,
            task_id: taskId,
            prerequisite_stage_id: String(rule.prerequisite_stage_id),
          });
        }
      }
    }
  }

  return { valid: errors.length === 0, errors, cycles };
}

function overrideUnlocks(overrides, studentId, taskId, stageId) {
  return (overrides || []).some((row) => {
    if (row.revoked_at) return false;
    if (String(row.student_id) !== String(studentId)) return false;
    if (String(row.action || 'UNLOCK') !== 'UNLOCK') return false;
    if (row.task_id && String(row.task_id) === String(taskId)) return true;
    if (row.stage_id && stageId && String(row.stage_id) === String(stageId)) return true;
    return false;
  });
}

function evaluateStudentJourney({
  path = null,
  stages = [],
  prerequisites = [],
  tasks = [],
  submissions = [],
  overrides = [],
  studentId,
  now = new Date(),
} = {}) {
  const published = path && String(path.status) === 'published';
  const mode = published ? normalizeMode(path.progression_mode) : PROGRESSION_MODE.ALL_AVAILABLE;
  const sequentialCondition = normalizeCondition(path?.sequential_condition, CONDITION.SUBMISSION);
  const visible = applicableTasks(tasks);
  const tasksById = new Map(visible.map((task) => [taskIdOf(task), task]));
  const submissionsByTask = new Map();
  for (const submission of submissions || []) {
    if (!submission || submission.is_draft) continue;
    submissionsByTask.set(String(submission.task_id), submission);
  }
  const applicableIds = new Set(visible.map(taskIdOf));
  const orderedStages = [...stages].sort((a, b) => Number(a.sort_order || 0) - Number(b.sort_order || 0));
  const stageByTask = new Map();
  for (const stage of orderedStages) {
    for (const row of stage.tasks || []) stageByTask.set(String(row.task_id || row.id), stage);
  }

  const lockByTask = new Map();
  const reasonsByTask = new Map();

  function addReason(taskId, reason) {
    const list = reasonsByTask.get(taskId) || [];
    list.push(reason);
    reasonsByTask.set(taskId, list);
    lockByTask.set(taskId, true);
  }

  for (const task of visible) {
    const id = taskIdOf(task);
    lockByTask.set(id, false);
    reasonsByTask.set(id, []);
    const stage = stageByTask.get(id) || null;
    if (!published || mode === PROGRESSION_MODE.ALL_AVAILABLE) continue;
    if (overrideUnlocks(overrides, studentId, id, stage?.id)) continue;

    const placement = (stage?.tasks || []).find((row) => String(row.task_id || row.id) === id) || {};
    const releaseAt = placement.release_at || stage?.release_at || null;
    const released = Boolean(placement.instructor_released || stage?.instructor_released);

    if (mode === PROGRESSION_MODE.SCHEDULED && stage) {
      if (releaseAt && new Date(releaseAt) > now) {
        addReason(id, {
          type: 'SCHEDULED_RELEASE',
          release_at: releaseAt,
          message: `Opens at ${new Date(releaseAt).toISOString()}`,
        });
      }
    }

    if (mode === PROGRESSION_MODE.INSTRUCTOR_RELEASE && stage && !released) {
      addReason(id, {
        type: 'INSTRUCTOR_RELEASE',
        message: 'Waiting for instructor release',
      });
    }

    if (mode === PROGRESSION_MODE.SEQUENTIAL && stage) {
      for (const previous of orderedStages) {
        if (Number(previous.sort_order || 0) >= Number(stage.sort_order || 0)) continue;
        const required = stageTasks(previous, tasksById).filter(
          (row) => row.effective_requirement !== 'OPTIONAL' && row.is_required !== false
        );
        for (const prior of required) {
          const submission = submissionsByTask.get(taskIdOf(prior));
          if (!conditionMet(sequentialCondition, submission)) {
            addReason(id, {
              type: 'SEQUENTIAL_STAGE',
              prerequisite_task_id: taskIdOf(prior),
              prerequisite_title: prior.title,
              condition: sequentialCondition,
              failed: isReturned(submission),
              message: `Complete ${prior.title} (${sequentialCondition})`,
            });
          }
        }
      }
    }

    if (mode === PROGRESSION_MODE.PREREQUISITE || mode === PROGRESSION_MODE.SEQUENTIAL) {
      for (const rule of prerequisites.filter((row) => String(row.task_id) === id)) {
        const condition = normalizeCondition(rule.condition);
        if (rule.prerequisite_task_id) {
          const prereqId = String(rule.prerequisite_task_id);
          const prereq = tasksById.get(prereqId);
          if (!prereq) {
            addReason(id, {
              type: 'PREREQUISITE_UNAVAILABLE',
              prerequisite_task_id: prereqId,
              condition,
              message: 'Prerequisite task is not available for this student',
            });
            continue;
          }
          const submission = submissionsByTask.get(prereqId);
          if (!conditionMet(condition, submission)) {
            addReason(id, {
              type: 'TASK_PREREQUISITE',
              prerequisite_task_id: prereqId,
              prerequisite_title: prereq.title,
              condition,
              failed: isReturned(submission) || (hasRealSubmission(submission) && condition !== CONDITION.SUBMISSION && !isAccepted(submission)),
              message: `${prereq.title} requires ${condition}`,
            });
          }
        } else if (rule.prerequisite_stage_id) {
          const stagePrereq = orderedStages.find((row) => String(row.id) === String(rule.prerequisite_stage_id));
          const complete = stagePrereq
            ? milestoneComplete(
                stagePrereq,
                tasksById,
                submissionsByTask,
                applicableIds,
                condition === CONDITION.MILESTONE_COMPLETION ? stagePrereq.milestone_condition : condition
              )
            : false;
          if (!complete) {
            addReason(id, {
              type: condition === CONDITION.MILESTONE_COMPLETION ? 'MILESTONE_PREREQUISITE' : 'STAGE_PREREQUISITE',
              prerequisite_stage_id: rule.prerequisite_stage_id,
              prerequisite_title: stagePrereq?.title_en || stagePrereq?.title_ar || null,
              condition,
              message: `Complete milestone ${stagePrereq?.title_en || stagePrereq?.title_ar || ''}`.trim(),
            });
          }
        }
      }
    }
  }

  const decoratedTasks = visible.map((task) => {
    const id = taskIdOf(task);
    const locked = Boolean(lockByTask.get(id));
    const stage = stageByTask.get(id) || null;
    return {
      ...task,
      learning_path_locked: locked,
      learning_path_lock_reasons: reasonsByTask.get(id) || [],
      learning_path_stage_id: stage?.id || null,
      learning_path_stage_title_ar: stage?.title_ar || null,
      learning_path_stage_title_en: stage?.title_en || null,
    };
  });

  const stageViews = orderedStages.map((stage) => {
    const rows = stageTasks(stage, tasksById);
    const mandatory = rows.filter((task) => task.effective_requirement !== 'OPTIONAL' && task.is_required !== false);
    const completed = mandatory.filter((task) => conditionMet(stage.milestone_condition || CONDITION.PUBLISHED_EVALUATION, submissionsByTask.get(taskIdOf(task))));
    const locked = rows.length > 0 && rows.every((task) => lockByTask.get(taskIdOf(task)));
    const complete = mandatory.length > 0 && completed.length === mandatory.length;
    return {
      id: stage.id,
      title_ar: stage.title_ar,
      title_en: stage.title_en,
      description: stage.description || null,
      sort_order: stage.sort_order,
      estimated_hours: stage.estimated_hours != null ? Number(stage.estimated_hours) : null,
      is_milestone: Boolean(stage.is_milestone),
      milestone_condition: stage.milestone_condition,
      completed: complete,
      locked,
      mandatory_total: mandatory.length,
      mandatory_completed: completed.length,
      task_ids: rows.map(taskIdOf),
    };
  });

  const currentStage = stageViews.find((stage) => !stage.completed && !stage.locked) || stageViews.find((stage) => !stage.completed) || stageViews[stageViews.length - 1] || null;
  const mandatoryOpen = decoratedTasks
    .filter((task) => task.effective_requirement !== 'OPTIONAL' && task.is_required !== false)
    .filter((task) => !hasRealSubmission(submissionsByTask.get(taskIdOf(task))) || isReturned(submissionsByTask.get(taskIdOf(task))));
  const optionalOpen = decoratedTasks
    .filter((task) => task.effective_requirement === 'OPTIONAL' || task.is_required === false)
    .filter((task) => !hasRealSubmission(submissionsByTask.get(taskIdOf(task))));

  const recommendedMandatory = mandatoryOpen
    .filter((task) => !task.learning_path_locked)
    .sort((a, b) => {
      const stageA = stageViews.findIndex((stage) => stage.id === a.learning_path_stage_id);
      const stageB = stageViews.findIndex((stage) => stage.id === b.learning_path_stage_id);
      if (stageA !== stageB) return (stageA < 0 ? 999 : stageA) - (stageB < 0 ? 999 : stageB);
      return String(a.due_date || '9999').localeCompare(String(b.due_date || '9999')) || String(a.title).localeCompare(String(b.title));
    })[0] || null;

  const recommendedOptional = !recommendedMandatory
    ? optionalOpen.filter((task) => !task.learning_path_locked).sort((a, b) => String(a.title).localeCompare(String(b.title)))[0] || null
    : null;

  const upcomingDeadlines = decoratedTasks
    .filter((task) => task.due_date && (!hasRealSubmission(submissionsByTask.get(taskIdOf(task))) || isReturned(submissionsByTask.get(taskIdOf(task)))))
    .sort((a, b) => String(a.due_date).localeCompare(String(b.due_date)))
    .slice(0, 5)
    .map((task) => ({
      task_id: task.id,
      title: task.title,
      due_date: task.due_date,
      locked: task.learning_path_locked,
      optional: task.effective_requirement === 'OPTIONAL' || task.is_required === false,
    }));

  return {
    path: published
      ? {
          id: path.id,
          status: path.status,
          progression_mode: mode,
          sequential_condition: sequentialCondition,
        }
      : {
          id: path?.id || null,
          status: path?.status || 'legacy',
          progression_mode: PROGRESSION_MODE.ALL_AVAILABLE,
          sequential_condition: sequentialCondition,
        },
    current_stage: currentStage,
    completed_stages: stageViews.filter((stage) => stage.completed),
    upcoming_milestones: stageViews.filter((stage) => stage.is_milestone && !stage.completed),
    stages: stageViews,
    mandatory_progress: {
      completed: decoratedTasks.filter(
        (task) =>
          task.effective_requirement !== 'OPTIONAL' &&
          task.is_required !== false &&
          isAccepted(submissionsByTask.get(taskIdOf(task)))
      ).length,
      total: decoratedTasks.filter((task) => task.effective_requirement !== 'OPTIONAL' && task.is_required !== false).length,
    },
    optional_opportunities: optionalOpen.map((task) => ({
      task_id: task.id,
      title: task.title,
      locked: task.learning_path_locked,
    })),
    locked_tasks: decoratedTasks
      .filter((task) => task.learning_path_locked)
      .map((task) => ({
        task_id: task.id,
        title: task.title,
        reasons: task.learning_path_lock_reasons,
      })),
    upcoming_deadlines: upcomingDeadlines,
    recommended_next_task: recommendedMandatory
      ? {
          task_id: recommendedMandatory.id,
          title: recommendedMandatory.title,
          optional: false,
          reason: 'First unlocked incomplete mandatory task by stage order, due date, and title.',
        }
      : recommendedOptional
        ? {
            task_id: recommendedOptional.id,
            title: recommendedOptional.title,
            optional: true,
            reason: 'No mandatory task is currently available. This optional task is not required.',
          }
        : null,
    tasks: decoratedTasks,
  };
}

function buildProgressionReport({ journeys = [], now = new Date() } = {}) {
  return {
    assumptions: FORECAST_ASSUMPTIONS,
    generated_at: now.toISOString(),
    students: journeys.map((row) => {
      const remaining = Math.max(0, (row.journey.mandatory_progress.total || 0) - (row.journey.mandatory_progress.completed || 0));
      const delayed = (row.journey.upcoming_deadlines || []).filter((item) => item.due_date && new Date(item.due_date) < now && !item.optional);
      const forecastDate = remaining ? new Date(now.getTime() + remaining * 24 * 60 * 60 * 1000).toISOString().slice(0, 10) : now.toISOString().slice(0, 10);
      return {
        student_id: row.student_id,
        student_name: row.student_name || null,
        current_stage: row.journey.current_stage,
        mandatory_progress: row.journey.mandatory_progress,
        delayed_milestones: (row.journey.upcoming_milestones || []).filter((stage) =>
          delayed.some((item) => (row.journey.stages || []).find((s) => s.id === stage.id)?.task_ids?.includes(item.task_id))
        ),
        prerequisite_blockers: row.journey.locked_tasks,
        remaining_mandatory: remaining,
        forecast_completion_date: forecastDate,
        forecast_assumptions: FORECAST_ASSUMPTIONS,
      };
    }),
  };
}

module.exports = {
  PROGRESSION_MODE,
  CONDITION,
  FORECAST_ASSUMPTIONS,
  normalizeMode,
  normalizeCondition,
  conditionMet,
  validateLearningPathGraph,
  evaluateStudentJourney,
  buildProgressionReport,
  detectCycles,
};
