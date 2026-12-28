'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { recordAudit } = require('../../utils/auditRecorder');
const resolver = require('./fieldTraining.taskAssignment.resolver');

const TASK_INCLUDE = {
  field_training_task_specialization_rules: true,
  field_training_task_student_assignments: true,
};

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

async function loadMappingIndex() {
  const members = await prisma.field_training_specialization_group_members.findMany({
    select: { group_id: true, specialty_id: true, university_specialty_id: true },
  });
  const byUniversitySpecialty = {};
  const bySpecialty = {};
  for (const row of members) {
    if (row.university_specialty_id) byUniversitySpecialty[row.university_specialty_id] = row.group_id;
    if (row.specialty_id) bySpecialty[row.specialty_id] = row.group_id;
  }
  return { byUniversitySpecialty, bySpecialty };
}

async function loadStudentProfiles(studentIds) {
  const ids = [...new Set((studentIds || []).filter(Boolean))];
  if (!ids.length) return [];
  return prisma.users.findMany({
    where: { id: { in: ids } },
    select: {
      id: true,
      full_name: true,
      email: true,
      primary_university_id: true,
      university_specialty_id: true,
      specialty_id: true,
      specialties: { select: { id: true, name_ar: true, name_en: true, code: true } },
      university_specialty: {
        select: { id: true, name_ar: true, name_en: true, code: true, specialty_id: true, university_id: true },
      },
    },
  });
}

async function loadOpportunityAssignmentContext(opportunityId) {
  const [tasks, applications, mappingIndex] = await Promise.all([
    prisma.field_training_tasks.findMany({
      where: { opportunity_id: opportunityId },
      include: TASK_INCLUDE,
      orderBy: [{ sort_order: 'asc' }, { created_at: 'asc' }],
    }),
    prisma.field_training_applications.findMany({
      where: { opportunity_id: opportunityId, status: 'approved' },
      select: {
        id: true,
        student_id: true,
        status: true,
        training_status: true,
        completion_letter_issued_at: true,
      },
    }),
    loadMappingIndex(),
  ]);
  const students = await loadStudentProfiles(applications.map((app) => app.student_id));
  const studentById = new Map(students.map((row) => [row.id, row]));
  return { tasks, applications, students, studentById, mappingIndex };
}

function resolveForStudent(task, student, mappingIndex) {
  return resolver.resolveTaskAssignment({
    task,
    student,
    rules: task.field_training_task_specialization_rules || task.specialization_rules || [],
    assignments: task.field_training_task_student_assignments || task.student_assignments || [],
    mappingIndex,
  });
}

async function personalizeMappedTasksForStudent(studentId, tasks, { includeNotApplicable = false } = {}) {
  const mappingIndex = await loadMappingIndex();
  const [student] = await loadStudentProfiles([studentId]);
  const taskIds = (tasks || []).map((task) => task.id).filter(Boolean);
  const hydrated = taskIds.length
    ? await prisma.field_training_tasks.findMany({
        where: { id: { in: taskIds } },
        include: TASK_INCLUDE,
      })
    : [];
  const byId = new Map(hydrated.map((row) => [row.id, row]));
  const decorated = (tasks || []).map((task) => {
    const full = byId.get(task.id) || task;
    const resolution = resolveForStudent(full, student || { id: studentId }, mappingIndex);
    return {
      ...task,
      assignment: resolution,
      effective_requirement: resolution.requirement,
      assignment_source: resolution.source,
      is_required: Boolean(resolution.mandatory),
      mapping_unresolved: Boolean(resolution.mappingUnresolved),
      review_state: resolution.reviewState || null,
      category: task.category ?? full.category ?? null,
      assignment_mode: task.assignment_mode || full.assignment_mode || 'ALL_SPECIALIZATIONS',
    };
  });
  return includeNotApplicable ? decorated : decorated.filter((task) => task.assignment?.applies);
}

async function decorateTasksForStudent(opportunityId, studentId, tasks) {
  return personalizeMappedTasksForStudent(studentId, tasks);
}

async function assertStudentCanAccessTask(taskId, studentId) {
  const task = await prisma.field_training_tasks.findUnique({
    where: { id: taskId },
    include: TASK_INCLUDE,
  });
  if (!task) throw new ApiError(404, 'Task not found');
  const mappingIndex = await loadMappingIndex();
  const [student] = await loadStudentProfiles([studentId]);
  const resolution = resolveForStudent(task, student || { id: studentId }, mappingIndex);
  if (!resolution.applies) {
    throw new ApiError(403, 'هذه المهمة غير مخصصة لتخصصك', null, 'TASK_NOT_APPLICABLE');
  }
  return { task, resolution };
}

function deriveLegacyRequired(mode, isRequired, rules, assignments) {
  if (mode === resolver.ASSIGNMENT_MODE.ALL_SPECIALIZATIONS) return isRequired !== false;
  if (mode === resolver.ASSIGNMENT_MODE.SELECTED_SPECIALIZATIONS) {
    return asArray(rules).some((row) => resolver.normalizeRequirement(row.requirement) === resolver.REQUIREMENT.MANDATORY);
  }
  return asArray(assignments).some(
    (row) => resolver.normalizeRequirement(row.requirement) === resolver.REQUIREMENT.MANDATORY
  );
}

function normalizeRules(rules) {
  return asArray(rules)
    .map((row) => ({
      specialty_id: row.specialty_id || null,
      university_specialty_id: row.university_specialty_id || null,
      group_id: row.group_id || null,
      requirement: resolver.normalizeRequirement(row.requirement),
    }))
    .filter((row) => row.specialty_id || row.university_specialty_id || row.group_id);
}

function normalizeStudentAssignments(rows, kind) {
  return asArray(rows)
    .map((row) => ({
      student_id: row.student_id,
      requirement: resolver.normalizeRequirement(row.requirement, resolver.REQUIREMENT.MANDATORY),
      kind,
      reason: row.reason || null,
    }))
    .filter((row) => row.student_id);
}

function isCompletedEnrollment(app) {
  if (!app) return false;
  if (app.completion_letter_issued_at) return true;
  const status = String(app.training_status || '').toLowerCase();
  return ['completed', 'passed', 'failed'].includes(status);
}

async function persistTaskAssignment({
  taskId,
  body,
  user,
  enrolledStudentIds,
  requirePublishedConfirmation = false,
}) {
  const task = await prisma.field_training_tasks.findUnique({
    where: { id: taskId },
    include: TASK_INCLUDE,
  });
  if (!task) throw new ApiError(404, 'Task not found');

  const mode = resolver.normalizeMode(body.assignment_mode || task.assignment_mode);
  const existingRules = (task.field_training_task_specialization_rules || []).map((row) => ({
    specialty_id: row.specialty_id || null,
    university_specialty_id: row.university_specialty_id || null,
    group_id: row.group_id || null,
    requirement: resolver.normalizeRequirement(row.requirement),
  }));
  const existingModeAssignments = (task.field_training_task_student_assignments || [])
    .filter((row) => row.kind !== 'ADMIN_OVERRIDE')
    .map((row) => ({
      student_id: row.student_id,
      requirement: resolver.normalizeRequirement(row.requirement, resolver.REQUIREMENT.MANDATORY),
      kind: 'MODE_ASSIGNMENT',
      reason: row.reason || null,
    }));
  const rules =
    mode !== resolver.ASSIGNMENT_MODE.SELECTED_SPECIALIZATIONS
      ? []
      : body.specialization_rules !== undefined
        ? normalizeRules(body.specialization_rules)
        : existingRules;
  const modeAssignments =
    mode !== resolver.ASSIGNMENT_MODE.SELECTED_STUDENTS
      ? []
      : body.student_assignments !== undefined
        ? normalizeStudentAssignments(body.student_assignments, 'MODE_ASSIGNMENT')
        : existingModeAssignments;
  let overrides = normalizeStudentAssignments(body.student_overrides, 'ADMIN_OVERRIDE');

  const applications = await prisma.field_training_applications.findMany({
    where: { opportunity_id: task.opportunity_id, status: 'approved' },
    select: {
      id: true,
      student_id: true,
      training_status: true,
      completion_letter_issued_at: true,
    },
  });
  if (requirePublishedConfirmation && applications.length) {
    if (body.confirm_published_assignment_change !== true) {
      throw new ApiError(
        409,
        'يلزم تأكيد صريح لتغيير متطلبات مهمة منشورة تؤثر على التسجيل الحالي',
        null,
        'PUBLISHED_ASSIGNMENT_CONFIRMATION_REQUIRED'
      );
    }
    if (!String(body.assignment_change_reason || '').trim()) {
      throw new ApiError(400, 'سبب تغيير متطلبات المهمة المنشورة مطلوب');
    }
  }
  const enrolledIds = enrolledStudentIds?.length
    ? enrolledStudentIds
    : applications.map((row) => row.student_id);
  const allowed = new Set((enrolledIds || []).map(String));
  for (const row of [...modeAssignments, ...overrides]) {
    if (allowed.size && !allowed.has(String(row.student_id))) {
      throw new ApiError(403, 'لا يمكن تعيين طالب خارج نطاق الفرصة', null, 'STUDENT_OUT_OF_SCOPE');
    }
    if (row.kind === 'ADMIN_OVERRIDE' && !String(row.reason || '').trim()) {
      throw new ApiError(400, 'سبب التعديل الفردي مطلوب');
    }
  }

  const mappingIndex = await loadMappingIndex();
  const students = await loadStudentProfiles(applications.map((row) => row.student_id));
  const studentById = new Map(students.map((row) => [row.id, row]));
  const draftTask = {
    ...task,
    assignment_mode: mode,
    is_required: body.is_required !== undefined ? body.is_required !== false : task.is_required,
    unconfigured_specialization_policy:
      body.unconfigured_specialization_policy || task.unconfigured_specialization_policy,
    specialization_rules: rules,
    student_assignments: [...modeAssignments, ...overrides],
  };
  const completedApps = applications.filter(isCompletedEnrollment);
  if (completedApps.length && body.apply_to_completed_enrollments !== true) {
    for (const app of completedApps) {
      const student = studentById.get(app.student_id) || { id: app.student_id };
      const previous = resolveForStudent(task, student, mappingIndex);
      const next = resolver.resolveTaskAssignment({
        task: draftTask,
        student,
        rules,
        assignments: draftTask.student_assignments,
        mappingIndex,
      });
      if (previous.requirement !== next.requirement) {
        overrides = overrides.filter((row) => String(row.student_id) !== String(app.student_id));
        overrides.push({
          student_id: app.student_id,
          requirement: previous.requirement,
          kind: 'ADMIN_OVERRIDE',
          reason: 'Frozen historical assignment for completed training record',
        });
      }
    }
  }

  const isRequired =
    body.is_required !== undefined
      ? body.is_required !== false
      : deriveLegacyRequired(mode, task.is_required, rules, modeAssignments);

  const before = {
    assignment_mode: task.assignment_mode,
    is_required: task.is_required,
    rules: task.field_training_task_specialization_rules,
    assignments: task.field_training_task_student_assignments,
  };

  await prisma.$transaction(async (tx) => {
    await tx.field_training_tasks.update({
      where: { id: taskId },
      data: {
        assignment_mode: mode,
        is_required: isRequired,
        category: body.category !== undefined ? body.category : task.category,
        estimated_hours: body.estimated_hours !== undefined ? body.estimated_hours : task.estimated_hours,
        unconfigured_specialization_policy:
          body.unconfigured_specialization_policy || task.unconfigured_specialization_policy,
      },
    });
    await tx.field_training_task_specialization_rules.deleteMany({ where: { task_id: taskId } });
    if (rules.length) {
      await tx.field_training_task_specialization_rules.createMany({
        data: rules.map((row) => ({ ...row, task_id: taskId })),
      });
    }
    await tx.field_training_task_student_assignments.deleteMany({
      where: { task_id: taskId, kind: 'MODE_ASSIGNMENT' },
    });
    if (modeAssignments.length) {
      await tx.field_training_task_student_assignments.createMany({
        data: modeAssignments.map((row) => ({
          task_id: taskId,
          student_id: row.student_id,
          requirement: row.requirement,
          kind: 'MODE_ASSIGNMENT',
          reason: row.reason,
          assigned_by_id: user?.userId || null,
        })),
      });
    }
    for (const row of overrides) {
      await tx.field_training_task_student_assignments.upsert({
        where: { task_id_student_id: { task_id: taskId, student_id: row.student_id } },
        create: {
          task_id: taskId,
          student_id: row.student_id,
          requirement: row.requirement,
          kind: 'ADMIN_OVERRIDE',
          reason: row.reason,
          assigned_by_id: user?.userId || null,
        },
        update: {
          requirement: row.requirement,
          kind: 'ADMIN_OVERRIDE',
          reason: row.reason,
          assigned_by_id: user?.userId || null,
        },
      });
    }
    await tx.field_training_task_assignment_history.create({
      data: {
        task_id: taskId,
        actor_id: user?.userId || null,
        reason: body.assignment_change_reason || null,
        before_json: before,
        after_json: { assignment_mode: mode, rules, modeAssignments, overrides },
        impact_json: {
          enrolled: applications.length,
          completed_frozen: completedApps.length,
          apply_to_completed_enrollments: body.apply_to_completed_enrollments === true,
        },
      },
    });
  });

  await recordAudit({
    userId: user?.userId ?? null,
    actionType: 'FIELD_TRAINING_TASK_ASSIGNMENT_UPDATED',
    entityType: 'field_training_task',
    entityId: taskId,
    oldValues: before,
    newValues: { assignment_mode: mode, is_required: isRequired },
  });
}

async function previewAssignmentChange(opportunityId, taskId, draft) {
  const current = await prisma.field_training_tasks.findUnique({
    where: { id: taskId },
    include: TASK_INCLUDE,
  });
  const nextPreview = await previewAssignment(opportunityId, {
    ...draft,
    task_id: taskId,
  });
  const ctx = await loadOpportunityAssignmentContext(opportunityId);
  let newlyMandatory = 0;
  let submittedAffected = 0;
  let completedProtected = 0;
  const submissions = await prisma.field_training_task_submissions.findMany({
    where: { task_id: taskId },
    select: { application_id: true, student_id: true },
  });
  const submittedStudents = new Set(submissions.map((row) => String(row.student_id)));
  for (const student of ctx.students) {
    const before = current ? resolveForStudent(current, student, ctx.mappingIndex) : null;
    const after = resolver.resolveTaskAssignment({
      task: {
        id: taskId,
        assignment_mode: resolver.normalizeMode(draft.assignment_mode),
        is_required: draft.is_required !== false,
        is_final_task: Boolean(draft.is_final_task),
        unconfigured_specialization_policy: draft.unconfigured_specialization_policy || 'NOT_APPLICABLE',
      },
      student,
      rules: normalizeRules(draft.specialization_rules),
      assignments: [
        ...normalizeStudentAssignments(draft.student_assignments, 'MODE_ASSIGNMENT'),
        ...normalizeStudentAssignments(draft.student_overrides, 'ADMIN_OVERRIDE'),
      ],
      mappingIndex: ctx.mappingIndex,
    });
    if (!before?.mandatory && after.mandatory) newlyMandatory += 1;
    if (submittedStudents.has(String(student.id)) && before?.requirement !== after.requirement) {
      submittedAffected += 1;
    }
    const app = ctx.applications.find((row) => String(row.student_id) === String(student.id));
    if (isCompletedEnrollment(app) && before?.requirement !== after.requirement) completedProtected += 1;
  }
  return {
    ...nextPreview,
    newly_mandatory_count: newlyMandatory,
    submitted_affected_count: submittedAffected,
    completed_protected_count: completedProtected,
    future_enrollments_note: 'New enrollments receive the saved assignment rules immediately.',
  };
}

async function previewAssignment(opportunityId, draft) {
  const ctx = await loadOpportunityAssignmentContext(opportunityId);
  const task = {
    id: draft.task_id || 'draft',
    assignment_mode: resolver.normalizeMode(draft.assignment_mode),
    is_required: draft.is_required !== false,
    is_final_task: Boolean(draft.is_final_task),
    unconfigured_specialization_policy: draft.unconfigured_specialization_policy || 'NOT_APPLICABLE',
    specialization_rules: normalizeRules(draft.specialization_rules),
    student_assignments: [
      ...normalizeStudentAssignments(draft.student_assignments, 'MODE_ASSIGNMENT'),
      ...normalizeStudentAssignments(draft.student_overrides, 'ADMIN_OVERRIDE'),
    ],
  };
  const resolutionsByStudentId = {};
  for (const student of ctx.students) {
    resolutionsByStudentId[student.id] = resolver.resolveTaskAssignment({
      task,
      student,
      rules: task.specialization_rules,
      assignments: task.student_assignments,
      mappingIndex: ctx.mappingIndex,
    });
  }
  return resolver.summarizePreview({ students: ctx.students, resolutionsByStudentId });
}

async function assignmentDirectory(opportunityId) {
  const ctx = await loadOpportunityAssignmentContext(opportunityId);
  const universityIds = [...new Set(ctx.students.map((s) => s.primary_university_id).filter(Boolean))];
  const [specialties, universitySpecialties, groups] = await Promise.all([
    prisma.specialties.findMany({
      where: { status: 'active' },
      orderBy: { name_ar: 'asc' },
      select: { id: true, name_ar: true, name_en: true, code: true },
    }),
    prisma.university_specialties.findMany({
      where: {
        status: 'active',
        ...(universityIds.length ? { university_id: { in: universityIds } } : {}),
      },
      orderBy: { name_ar: 'asc' },
      select: {
        id: true,
        university_id: true,
        specialty_id: true,
        name_ar: true,
        name_en: true,
        code: true,
        college_name_ar: true,
        college_name_en: true,
      },
    }),
    prisma.field_training_specialization_groups.findMany({
      where: { status: 'active' },
      include: { members: true },
      orderBy: { name_ar: 'asc' },
    }),
  ]);

  const counts = {};
  for (const student of ctx.students) {
    const mapping = resolver.studentMappingFromProfile(student, ctx.mappingIndex);
    const key = mapping.universitySpecialtyId || mapping.specialtyId || 'unmapped';
    counts[key] = (counts[key] || 0) + 1;
  }

  return {
    specialties,
    university_specialties: universitySpecialties.map((row) => ({
      ...row,
      student_count: counts[row.id] || 0,
      mapped_group_id: ctx.mappingIndex.byUniversitySpecialty[row.id] || null,
    })),
    groups,
    students: ctx.students.map((student) => ({
      id: student.id,
      full_name: student.full_name,
      email: student.email,
      university_specialty_id: student.university_specialty_id,
      specialty_id: student.specialty_id,
      mapping: resolver.studentMappingFromProfile(student, ctx.mappingIndex),
    })),
    unmapped_students: ctx.students
      .filter((student) => resolver.studentMappingFromProfile(student, ctx.mappingIndex).unresolved)
      .map((student) => ({ id: student.id, full_name: student.full_name, email: student.email })),
  };
}

async function listApplicableStudentIds(opportunityId, task) {
  const ctx = await loadOpportunityAssignmentContext(opportunityId);
  const hydrated =
    task.field_training_task_specialization_rules
      ? task
      : await prisma.field_training_tasks.findUnique({ where: { id: task.id }, include: TASK_INCLUDE });
  return ctx.students
    .filter((student) => resolveForStudent(hydrated, student, ctx.mappingIndex).applies)
    .map((student) => student.id);
}

async function mandatoryTaskIdsForStudent(opportunityId, studentId) {
  const ctx = await loadOpportunityAssignmentContext(opportunityId);
  const student = ctx.studentById.get(studentId) || { id: studentId };
  return ctx.tasks
    .filter((task) => resolveForStudent(task, student, ctx.mappingIndex).mandatory)
    .map((task) => task.id);
}

async function decorateTasksForAdmin(opportunityId, tasks) {
  const ctx = await loadOpportunityAssignmentContext(opportunityId);
  const taskIds = (tasks || []).map((task) => task.id).filter(Boolean);
  const submissions = taskIds.length
    ? await prisma.field_training_task_submissions.findMany({
        where: { task_id: { in: taskIds } },
        select: { task_id: true, student_id: true, application_id: true, review_status: true },
      })
    : [];
  const submissionsByTask = new Map();
  for (const row of submissions) {
    const list = submissionsByTask.get(row.task_id) || [];
    list.push(row);
    submissionsByTask.set(row.task_id, list);
  }
  return tasks.map((task) => {
    const full = ctx.tasks.find((row) => row.id === task.id) || task;
    const resolutionsByStudentId = {};
    const applicableStudentIds = new Set();
    const mandatoryStudentIds = new Set();
    for (const student of ctx.students) {
      const resolution = resolveForStudent(full, student, ctx.mappingIndex);
      resolutionsByStudentId[student.id] = resolution;
      if (resolution.applies) applicableStudentIds.add(String(student.id));
      if (resolution.mandatory) mandatoryStudentIds.add(String(student.id));
    }
    const preview = resolver.summarizePreview({ students: ctx.students, resolutionsByStudentId });
    const taskSubs = (submissionsByTask.get(task.id) || []).filter((row) =>
      applicableStudentIds.has(String(row.student_id))
    );
    const submittedIds = new Set(taskSubs.map((row) => String(row.student_id)));
    const pendingCorrection = taskSubs.filter((row) =>
      ['pending', 'submitted', 'under_review'].includes(String(row.review_status || '').toLowerCase())
    ).length;
    const passed = taskSubs.filter((row) =>
      ['approved', 'graded'].includes(String(row.review_status || '').toLowerCase())
    ).length;
    const failed = taskSubs.filter((row) =>
      ['rejected', 'needs_revision'].includes(String(row.review_status || '').toLowerCase())
    ).length;
    const pendingSubmission = [...mandatoryStudentIds].filter((id) => !submittedIds.has(id)).length;
    const completionPercentage =
      mandatoryStudentIds.size > 0 ? Math.round((passed / mandatoryStudentIds.size) * 1000) / 10 : null;
    const targetSpecializations = [
      ...new Set(
        (full.field_training_task_specialization_rules || [])
          .filter((rule) => rule.requirement !== 'NOT_APPLICABLE')
          .map((rule) => rule.university_specialty_id || rule.specialty_id || rule.group_id)
          .filter(Boolean)
      ),
    ];
    return {
      ...task,
      assignment_mode: full.assignment_mode || 'ALL_SPECIALIZATIONS',
      category: full.category || null,
      estimated_hours: full.estimated_hours != null ? Number(full.estimated_hours) : null,
      specialization_rules: full.field_training_task_specialization_rules || [],
      student_assignments: full.field_training_task_student_assignments || [],
      target_specialization_ids: targetSpecializations,
      assignment_summary: {
        mandatory_count: preview.mandatory_count,
        optional_count: preview.optional_count,
        not_applicable_count: preview.not_applicable_count,
        unresolved_count: preview.unresolved_count,
        submitted_count: submittedIds.size,
        pending_submission_count: pendingSubmission,
        pending_correction_count: pendingCorrection,
        passed_count: passed,
        failed_count: failed,
        completion_percentage: completionPercentage,
      },
    };
  });
}

module.exports = {
  TASK_INCLUDE,
  loadMappingIndex,
  loadStudentProfiles,
  loadOpportunityAssignmentContext,
  resolveForStudent,
  decorateTasksForStudent,
  personalizeMappedTasksForStudent,
  decorateTasksForAdmin,
  assertStudentCanAccessTask,
  persistTaskAssignment,
  previewAssignment,
  previewAssignmentChange,
  assignmentDirectory,
  listApplicableStudentIds,
  mandatoryTaskIdsForStudent,
};
