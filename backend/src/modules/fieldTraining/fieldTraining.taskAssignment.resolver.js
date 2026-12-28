'use strict';

/**
 * Canonical Field Training task assignment resolver.
 * Precedence: ADMIN_OVERRIDE > MODE_ASSIGNMENT / specialization rule > opportunity default.
 * Unmapped students are never silently dropped from a task that has any mandatory rule.
 */

const ASSIGNMENT_MODE = Object.freeze({
  ALL_SPECIALIZATIONS: 'ALL_SPECIALIZATIONS',
  SELECTED_SPECIALIZATIONS: 'SELECTED_SPECIALIZATIONS',
  SELECTED_STUDENTS: 'SELECTED_STUDENTS',
});

const REQUIREMENT = Object.freeze({
  MANDATORY: 'MANDATORY',
  OPTIONAL: 'OPTIONAL',
  NOT_APPLICABLE: 'NOT_APPLICABLE',
});

const ASSIGNMENT_SOURCE = Object.freeze({
  OPPORTUNITY_DEFAULT: 'OPPORTUNITY_DEFAULT',
  SPECIALIZATION_RULE: 'SPECIALIZATION_RULE',
  STUDENT_MODE_ASSIGNMENT: 'STUDENT_MODE_ASSIGNMENT',
  STUDENT_OVERRIDE: 'STUDENT_OVERRIDE',
  UNCONFIGURED_DEFAULT: 'UNCONFIGURED_DEFAULT',
  UNRESOLVED_MAPPING_FAIL_CLOSED: 'UNRESOLVED_MAPPING_FAIL_CLOSED',
});

function normalizeMode(value) {
  const key = String(value || ASSIGNMENT_MODE.ALL_SPECIALIZATIONS).toUpperCase();
  return ASSIGNMENT_MODE[key] || ASSIGNMENT_MODE.ALL_SPECIALIZATIONS;
}

function normalizeRequirement(value, fallback = REQUIREMENT.NOT_APPLICABLE) {
  const key = String(value || '').toUpperCase();
  return REQUIREMENT[key] || fallback;
}

function isActiveTask(task) {
  if (!task) return false;
  if (task.archived_at || task.deleted_at) return false;
  if (task.is_published === false) return false;
  const status = String(task.status || '').toLowerCase();
  if (status && ['draft', 'archived', 'cancelled', 'deleted', 'inactive'].includes(status)) {
    return false;
  }
  return true;
}

function studentMappingFromProfile(student, mappingIndex = {}) {
  const universitySpecialtyId = student?.university_specialty_id || student?.university_specialty?.id || null;
  const specialtyId =
    student?.specialty_id ||
    student?.specialties?.id ||
    student?.university_specialty?.specialty_id ||
    null;
  const groupId =
    (universitySpecialtyId && mappingIndex.byUniversitySpecialty?.[universitySpecialtyId]) ||
    (specialtyId && mappingIndex.bySpecialty?.[specialtyId]) ||
    null;
  const unresolved = !universitySpecialtyId && !specialtyId;
  return {
    studentId: student?.id || student?.student_id || null,
    universitySpecialtyId,
    specialtyId,
    groupId,
    unresolved,
    universitySpecialtyName:
      student?.university_specialty?.name_ar || student?.university_specialty?.name_en || null,
    specialtyName: student?.specialties?.name_ar || student?.specialties?.name_en || null,
  };
}

function matchSpecializationRule(rules, mapping) {
  const list = Array.isArray(rules) ? rules : [];
  if (mapping.universitySpecialtyId) {
    const exact = list.find(
      (rule) => rule.university_specialty_id && String(rule.university_specialty_id) === String(mapping.universitySpecialtyId)
    );
    if (exact) return exact;
  }
  if (mapping.groupId) {
    const grouped = list.find((rule) => rule.group_id && String(rule.group_id) === String(mapping.groupId));
    if (grouped) return grouped;
  }
  if (mapping.specialtyId) {
    const canonical = list.find(
      (rule) =>
        rule.specialty_id &&
        !rule.university_specialty_id &&
        String(rule.specialty_id) === String(mapping.specialtyId)
    );
    if (canonical) return canonical;
  }
  return null;
}

function assignmentForStudent(assignments, studentId) {
  const list = Array.isArray(assignments) ? assignments : [];
  const rows = list.filter((row) => String(row.student_id) === String(studentId));
  const override = rows.find((row) => String(row.kind) === 'ADMIN_OVERRIDE');
  if (override) return { row: override, source: ASSIGNMENT_SOURCE.STUDENT_OVERRIDE };
  const mode = rows.find((row) => String(row.kind) !== 'ADMIN_OVERRIDE') || rows[0];
  if (mode) return { row: mode, source: ASSIGNMENT_SOURCE.STUDENT_MODE_ASSIGNMENT };
  return null;
}

function buildResult({ task, requirement, source, mapping, applies }) {
  const req = normalizeRequirement(requirement);
  const applicable = applies !== false && req !== REQUIREMENT.NOT_APPLICABLE;
  const mappingUnresolved = Boolean(mapping?.unresolved);
  return {
    taskId: task?.id || null,
    applies: applicable,
    requirement: applicable ? req : REQUIREMENT.NOT_APPLICABLE,
    mandatory: applicable && req === REQUIREMENT.MANDATORY,
    optional: applicable && req === REQUIREMENT.OPTIONAL,
    source,
    mappingUnresolved,
    reviewState: mappingUnresolved ? 'ADMIN_REVIEW_REQUIRED' : null,
    mapping,
    isFinalTask: Boolean(task?.is_final_task),
    blocksCompletion: applicable && req === REQUIREMENT.MANDATORY,
  };
}

/**
 * @param {{
 *   task: object,
 *   student: object,
 *   rules?: object[],
 *   assignments?: object[],
 *   mappingIndex?: object,
 * }} input
 */
function resolveTaskAssignment(input = {}) {
  const task = input.task || {};
  const mapping = studentMappingFromProfile(input.student || {}, input.mappingIndex || {});
  if (!isActiveTask(task)) {
    return buildResult({
      task,
      requirement: REQUIREMENT.NOT_APPLICABLE,
      source: ASSIGNMENT_SOURCE.OPPORTUNITY_DEFAULT,
      mapping,
      applies: false,
    });
  }

  const studentAssignment = assignmentForStudent(
    input.assignments || task.student_assignments || task.field_training_task_student_assignments,
    mapping.studentId
  );
  if (studentAssignment?.source === ASSIGNMENT_SOURCE.STUDENT_OVERRIDE) {
    return buildResult({
      task,
      requirement: studentAssignment.row.requirement,
      source: ASSIGNMENT_SOURCE.STUDENT_OVERRIDE,
      mapping,
    });
  }

  const mode = normalizeMode(task.assignment_mode);
  if (mode === ASSIGNMENT_MODE.ALL_SPECIALIZATIONS) {
    const requirement = task.is_required === false ? REQUIREMENT.OPTIONAL : REQUIREMENT.MANDATORY;
    return buildResult({
      task,
      requirement,
      source: ASSIGNMENT_SOURCE.OPPORTUNITY_DEFAULT,
      mapping,
    });
  }

  if (mode === ASSIGNMENT_MODE.SELECTED_STUDENTS) {
    if (studentAssignment) {
      return buildResult({
        task,
        requirement: studentAssignment.row.requirement,
        source: studentAssignment.source,
        mapping,
      });
    }
    return buildResult({
      task,
      requirement: REQUIREMENT.NOT_APPLICABLE,
      source: ASSIGNMENT_SOURCE.STUDENT_MODE_ASSIGNMENT,
      mapping,
      applies: false,
    });
  }

  const rules =
    input.rules || task.specialization_rules || task.field_training_task_specialization_rules || [];
  const rule = matchSpecializationRule(rules, mapping);
  if (rule) {
    return buildResult({
      task,
      requirement: rule.requirement,
      source: ASSIGNMENT_SOURCE.SPECIALIZATION_RULE,
      mapping,
    });
  }

  const hasMandatoryRule = rules.some((row) => normalizeRequirement(row.requirement) === REQUIREMENT.MANDATORY);
  if (mapping.unresolved && hasMandatoryRule) {
    return buildResult({
      task,
      requirement: REQUIREMENT.MANDATORY,
      source: ASSIGNMENT_SOURCE.UNRESOLVED_MAPPING_FAIL_CLOSED,
      mapping,
    });
  }

  const fallback = normalizeRequirement(
    task.unconfigured_specialization_policy,
    REQUIREMENT.NOT_APPLICABLE
  );
  return buildResult({
    task,
    requirement: fallback,
    source: ASSIGNMENT_SOURCE.UNCONFIGURED_DEFAULT,
    mapping,
    applies: fallback !== REQUIREMENT.NOT_APPLICABLE,
  });
}

function decorateTaskForStudent(task, resolution) {
  return {
    ...task,
    assignment: resolution,
    effective_requirement: resolution.requirement,
    assignment_source: resolution.source,
    is_required: resolution.mandatory,
    mapping_unresolved: resolution.mappingUnresolved,
    review_state: resolution.reviewState || null,
  };
}

function summarizePreview({ students = [], resolutionsByStudentId = {} }) {
  const buckets = {
    total: students.length,
    mandatory: [],
    optional: [],
    not_applicable: [],
    unresolved: [],
  };
  for (const student of students) {
    const resolution = resolutionsByStudentId[student.id] || resolutionsByStudentId[student.student_id];
    const row = {
      student_id: student.id || student.student_id,
      full_name: student.full_name || student.student_name || null,
      email: student.email || null,
      specialty: student.university_specialty?.name_ar || student.specialties?.name_ar || null,
      requirement: resolution?.requirement || REQUIREMENT.NOT_APPLICABLE,
      source: resolution?.source || null,
      mapping_unresolved: Boolean(resolution?.mappingUnresolved),
    };
    if (row.mapping_unresolved) buckets.unresolved.push(row);
    if (resolution?.mandatory) buckets.mandatory.push(row);
    else if (resolution?.optional) buckets.optional.push(row);
    else buckets.not_applicable.push(row);
  }
  return {
    total_enrolled: buckets.total,
    mandatory_count: buckets.mandatory.length,
    optional_count: buckets.optional.length,
    not_applicable_count: buckets.not_applicable.length,
    unresolved_count: buckets.unresolved.length,
    mandatory: buckets.mandatory,
    optional: buckets.optional,
    not_applicable: buckets.not_applicable,
    unresolved: buckets.unresolved,
  };
}

module.exports = {
  ASSIGNMENT_MODE,
  REQUIREMENT,
  ASSIGNMENT_SOURCE,
  normalizeMode,
  normalizeRequirement,
  isActiveTask,
  studentMappingFromProfile,
  matchSpecializationRule,
  resolveTaskAssignment,
  decorateTaskForStudent,
  summarizePreview,
};
