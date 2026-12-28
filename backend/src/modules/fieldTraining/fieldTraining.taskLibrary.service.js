'use strict';

const crypto = require('crypto');
const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { recordAudit } = require('../../utils/auditRecorder');
const assignment = require('./fieldTraining.taskAssignment.service');
const resolver = require('./fieldTraining.taskAssignment.resolver');
const { syncRequiresAiFlag } = require('./fieldTraining.gradingMode');
const filesService = require('../files/files.service');

const CATEGORIES = Object.freeze([
  'PROFESSIONAL_DEVELOPMENT',
  'FINAL_PROJECT',
]);

function asArray(value) {
  return Array.isArray(value) ? value : [];
}

function asObject(value) {
  return value && typeof value === 'object' && !Array.isArray(value) ? value : {};
}

function toNumber(value) {
  if (value == null || value === '') return null;
  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function pageParams(query = {}) {
  const page = Math.max(1, Number.parseInt(query.page, 10) || 1);
  const pageSize = Math.min(100, Math.max(1, Number.parseInt(query.pageSize || query.page_size, 10) || 12));
  return { page, pageSize, skip: (page - 1) * pageSize };
}

function stableCode(prefix) {
  return `${prefix}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
}

function dateOnly(value) {
  if (!value) return null;
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return null;
  return d.toISOString().slice(0, 10);
}

function addDays(isoDate, days) {
  if (!isoDate || days == null || days === '') return isoDate || null;
  const d = new Date(`${isoDate}T00:00:00Z`);
  if (Number.isNaN(d.getTime())) return isoDate;
  d.setUTCDate(d.getUTCDate() + Number(days));
  return d.toISOString().slice(0, 10);
}

function snapshotFromTemplate(template) {
  return {
    template_id: template.id,
    code: template.code || null,
    title: template.title,
    description: template.description,
    category: template.category,
    tags: asArray(template.tags),
    difficulty: template.difficulty || null,
    assignment_mode: template.assignment_mode,
    is_required: template.is_required !== false,
    is_final_task: Boolean(template.is_final_task),
    grading_mode: template.grading_mode,
    ai_self_evaluation_prompt: template.ai_self_evaluation_prompt,
    estimated_hours: toNumber(template.estimated_hours),
    suggested_sort_order: template.suggested_sort_order ?? 0,
    assignment_json: template.assignment_json || { specialization_rules: [], student_assignments: [] },
    applicable_specializations: asArray(template.applicable_specializations),
    instruction_file_id: template.instruction_file_id || null,
    instruction_file_path: template.instruction_file_path || null,
    instruction_file_name: template.instruction_file_name || null,
    instruction_file_mime_type: template.instruction_file_mime_type || null,
    instruction_file_size: template.instruction_file_size || null,
    attachment_refs: asArray(template.attachment_refs),
    submission_config: template.submission_config || null,
    task_type: template.task_type || null,
    linked_assessment_id: template.submission_config?.linked_assessment_id || null,
    rubric_ref: template.rubric_ref || null,
    model_answer_ref: template.model_answer_ref || null,
    version_number: template.current_version || 1,
  };
}

async function listCategories({ includeInactive = false } = {}) {
  const rows = await prisma.field_training_task_library_categories.findMany({
    where: includeInactive ? {} : { status: 'active' },
    orderBy: [{ sort_order: 'asc' }, { code: 'asc' }],
  });
  return { categories: rows };
}

async function saveCategory(body) {
  const code = String(body.code || '').trim().toUpperCase();
  if (!code) throw new ApiError(400, 'رمز التصنيف مطلوب');
  const nameAr = String(body.name_ar || body.name || code).trim();
  const row = await prisma.field_training_task_library_categories.upsert({
    where: { code },
    create: {
      code,
      name_ar: nameAr,
      name_en: body.name_en || null,
      status: body.status || 'active',
      sort_order: body.sort_order ?? 0,
    },
    update: {
      name_ar: nameAr,
      name_en: body.name_en !== undefined ? body.name_en : undefined,
      status: body.status || undefined,
      sort_order: body.sort_order !== undefined ? body.sort_order : undefined,
      updated_at: new Date(),
    },
  });
  return { category: row };
}

function templateWriteData(body, existing = null) {
  const title = body.title != null ? String(body.title).trim() : existing?.title;
  if (!title) throw new ApiError(400, 'عنوان القالب مطلوب');
  require('./fieldTraining.gradingAvailability').assertGradingModeSelectable(body.grading_mode, existing?.grading_mode);
  const assignmentJson = body.assignment_json || {
    specialization_rules: body.specialization_rules || existing?.assignment_json?.specialization_rules || [],
    student_assignments: body.student_assignments || existing?.assignment_json?.student_assignments || [],
  };
  return {
    code: body.code != null ? String(body.code).trim().toUpperCase() || null : existing?.code || null,
    title,
    description: body.description !== undefined ? body.description : existing?.description ?? null,
    category: body.category !== undefined ? body.category || null : existing?.category ?? null,
    tags: body.tags !== undefined ? asArray(body.tags) : existing?.tags ?? [],
    difficulty: body.difficulty !== undefined ? body.difficulty || null : existing?.difficulty ?? null,
    assignment_mode: body.assignment_mode
      ? resolver.normalizeMode(body.assignment_mode)
      : existing?.assignment_mode || 'ALL_SPECIALIZATIONS',
    is_required: body.is_required !== undefined ? body.is_required !== false : existing?.is_required !== false,
    is_final_task: body.is_final_task !== undefined ? Boolean(body.is_final_task) : Boolean(existing?.is_final_task),
    grading_mode: body.grading_mode || existing?.grading_mode || 'MANUAL',
    ai_self_evaluation_prompt:
      body.ai_self_evaluation_prompt !== undefined
        ? body.ai_self_evaluation_prompt || null
        : existing?.ai_self_evaluation_prompt ?? null,
    estimated_hours: body.estimated_hours !== undefined ? body.estimated_hours : existing?.estimated_hours ?? null,
    suggested_sort_order: body.suggested_sort_order ?? existing?.suggested_sort_order ?? 0,
    assignment_json: assignmentJson,
    applicable_specializations:
      body.applicable_specializations !== undefined
        ? asArray(body.applicable_specializations)
        : existing?.applicable_specializations ?? [],
    instruction_file_id:
      body.instruction_file_id !== undefined ? body.instruction_file_id || null : existing?.instruction_file_id ?? null,
    instruction_file_path:
      body.instruction_file_path !== undefined
        ? body.instruction_file_path || null
        : existing?.instruction_file_path ?? null,
    instruction_file_name:
      body.instruction_file_name !== undefined
        ? body.instruction_file_name || null
        : existing?.instruction_file_name ?? null,
    instruction_file_mime_type:
      body.instruction_file_mime_type !== undefined
        ? body.instruction_file_mime_type || null
        : existing?.instruction_file_mime_type ?? null,
    instruction_file_size:
      body.instruction_file_size !== undefined ? body.instruction_file_size : existing?.instruction_file_size ?? null,
    attachment_refs: body.attachment_refs !== undefined ? asArray(body.attachment_refs) : existing?.attachment_refs ?? [],
    submission_config:
      body.submission_config !== undefined ? body.submission_config || null : existing?.submission_config ?? null,
    task_type:
      body.task_type !== undefined
        ? require('./fieldTraining.submissionConfig').normalizeTaskType(body.task_type)
        : existing?.task_type ?? null,
    rubric_ref: body.rubric_ref !== undefined ? body.rubric_ref || null : existing?.rubric_ref ?? null,
    model_answer_ref:
      body.model_answer_ref !== undefined ? body.model_answer_ref || null : existing?.model_answer_ref ?? null,
  };
}

async function writeVersion(template, user, tx = prisma) {
  const snapshot = snapshotFromTemplate(template);
  await tx.field_training_task_template_versions.upsert({
    where: {
      template_id_version_number: {
        template_id: template.id,
        version_number: template.current_version || 1,
      },
    },
    create: {
      template_id: template.id,
      version_number: template.current_version || 1,
      snapshot_json: snapshot,
      created_by_id: user?.userId || null,
    },
    update: { snapshot_json: snapshot },
  });
  return snapshot;
}

async function listTemplates(query = {}) {
  const includeArchived = query.includeArchived === true || query.include_archived === 'true' || query.includeArchived === 'true';
  const { page, pageSize, skip } = pageParams(query);
  const where = includeArchived ? {} : { archived_at: null };
  if (query.category) where.category = String(query.category);
  if (query.difficulty) where.difficulty = String(query.difficulty);
  if (query.q) {
    const q = String(query.q).trim();
    where.OR = [
      { title: { contains: q, mode: 'insensitive' } },
      { description: { contains: q, mode: 'insensitive' } },
      { code: { contains: q, mode: 'insensitive' } },
    ];
  }
  const [total, rows, categories] = await Promise.all([
    prisma.field_training_task_templates.count({ where }),
    prisma.field_training_task_templates.findMany({
      where,
      orderBy: [{ suggested_sort_order: 'asc' }, { title: 'asc' }],
      skip,
      take: pageSize,
    }),
    listCategories(),
  ]);
  let templates = rows.map((row) => ({
    ...row,
    estimated_hours: toNumber(row.estimated_hours),
    tags: asArray(row.tags),
    applicable_specializations: asArray(row.applicable_specializations),
  }));
  if (query.tag) {
    const tag = String(query.tag).toLowerCase();
    templates = templates.filter((row) => asArray(row.tags).some((item) => String(item).toLowerCase() === tag));
  }
  if (query.specialization) {
    const spec = String(query.specialization);
    templates = templates.filter((row) => asArray(row.applicable_specializations).map(String).includes(spec));
  }
  return {
    templates,
    categories: categories.categories,
    pagination: { page, pageSize, total, pageCount: Math.max(1, Math.ceil(total / pageSize)) },
  };
}

async function getTemplate(id) {
  const template = await prisma.field_training_task_templates.findUnique({
    where: { id },
    include: { versions: { orderBy: { version_number: 'desc' } } },
  });
  if (!template) throw new ApiError(404, 'Template not found');
  return { template, snapshot: snapshotFromTemplate(template) };
}

async function createTemplate(body, user) {
  if (!String(body.title || '').trim()) throw new ApiError(400, 'عنوان القالب مطلوب');
  const data = templateWriteData(body);
  if (data.task_type && !data.submission_config) {
    data.submission_config = require('./fieldTraining.submissionConfig').defaultConfigForType(data.task_type);
  }
  if (!data.code) data.code = stableCode('FT-TPL');
  if (body.instruction_file_id) {
    const resolved = await filesService.resolveUploadInput({ fileId: body.instruction_file_id }, user);
    if (!resolved) throw new ApiError(400, 'ملف التعليمات غير صالح');
    data.instruction_file_id = body.instruction_file_id;
    data.instruction_file_path = resolved.filePath;
    data.instruction_file_name = resolved.fileName;
    data.instruction_file_mime_type = resolved.mimeType;
    data.instruction_file_size = resolved.size ?? null;
  }
  const row = await prisma.field_training_task_templates.create({
    data: {
      ...data,
      current_version: 1,
      created_by_id: user?.userId || null,
    },
  });
  await writeVersion(row, user);
  await recordAudit({
    userId: user?.userId ?? null,
    actionType: 'FIELD_TRAINING_TASK_TEMPLATE_CREATED',
    entityType: 'field_training_task_template',
    entityId: row.id,
    newValues: { title: row.title, category: row.category, code: row.code, version: 1 },
  });
  return { template: row, snapshot: snapshotFromTemplate(row) };
}

async function updateTemplate(id, body, user) {
  const existing = await prisma.field_training_task_templates.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Template not found');
  const data = templateWriteData(body, existing);
  if (data.task_type && !data.submission_config) {
    data.submission_config = require('./fieldTraining.submissionConfig').defaultConfigForType(data.task_type);
  }
  const archiveOnly =
    body.archived !== undefined &&
    Object.keys(body).every((key) => ['archived', 'includeArchived'].includes(key));
  const nextVersion = archiveOnly ? existing.current_version : (existing.current_version || 1) + 1;
  const row = await prisma.field_training_task_templates.update({
    where: { id },
    data: {
      ...data,
      current_version: nextVersion,
      archived_at: body.archived === true ? new Date() : body.archived === false ? null : existing.archived_at,
      updated_at: new Date(),
    },
  });
  if (!archiveOnly) await writeVersion(row, user);
  await recordAudit({
    userId: user?.userId ?? null,
    actionType: 'FIELD_TRAINING_TASK_TEMPLATE_UPDATED',
    entityType: 'field_training_task_template',
    entityId: id,
    newValues: { title: row.title, version: row.current_version, archived: Boolean(row.archived_at) },
  });
  return { template: row, snapshot: snapshotFromTemplate(row) };
}

async function duplicateTemplate(id, user) {
  const existing = await prisma.field_training_task_templates.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Template not found');
  return createTemplate(
    {
      ...snapshotFromTemplate(existing),
      title: `${existing.title} (copy)`,
      code: stableCode('FT-TPL'),
      specialization_rules: existing.assignment_json?.specialization_rules || [],
      student_assignments: existing.assignment_json?.student_assignments || [],
      assignment_json: existing.assignment_json,
    },
    user
  );
}

async function findExistingInstance(opportunityId, templateId, tx = prisma) {
  return tx.field_training_tasks.findFirst({
    where: { opportunity_id: opportunityId, library_template_id: templateId },
  });
}

async function instantiateTemplate(opportunityId, template, body, user, { tx = prisma, notify = true } = {}) {
  const existing = await findExistingInstance(opportunityId, template.id, tx);
  if (existing) {
    return { task: existing, reused: true, skipped: true };
  }
  const snapshot = snapshotFromTemplate(template);
  const published = body.as_draft !== true && body.is_published !== false;
  const dueDate = dateOnly(body.due_date) || addDays(dateOnly(body.start_date), body.suggested_due_offset_days);
  const gradingMode = snapshot.grading_mode || 'MANUAL';
  require('./fieldTraining.gradingAvailability').assertGradingModeSelectable(gradingMode);
  const count = await tx.field_training_tasks.count({ where: { opportunity_id: opportunityId } });
  let task;
  try {
    task = await tx.field_training_tasks.create({
      data: {
        opportunity_id: opportunityId,
        title: body.title || snapshot.title,
        description: body.description !== undefined ? body.description : snapshot.description,
        sort_order: body.sort_order ?? snapshot.suggested_sort_order ?? count,
        due_date: dueDate ? new Date(`${dueDate}T00:00:00Z`) : null,
        ai_self_evaluation_prompt: gradingMode === 'AI' ? snapshot.ai_self_evaluation_prompt : null,
        requires_ai_self_evaluation: syncRequiresAiFlag(gradingMode),
        grading_mode: gradingMode,
        is_final_task: Boolean(snapshot.is_final_task),
        is_required: body.is_required !== undefined ? body.is_required !== false : snapshot.is_required !== false,
        assignment_mode: snapshot.assignment_mode || 'ALL_SPECIALIZATIONS',
        category: snapshot.category,
        estimated_hours: snapshot.estimated_hours,
        library_template_id: template.id,
        library_template_version: snapshot.version_number,
        library_snapshot_json: snapshot,
        is_published: published,
        instruction_file_path: snapshot.instruction_file_path,
        instruction_file_name: snapshot.instruction_file_name,
        instruction_file_mime_type: snapshot.instruction_file_mime_type,
        instruction_file_size: snapshot.instruction_file_size,
        instruction_file_uploaded_at: snapshot.instruction_file_path ? new Date() : null,
        instruction_file_uploaded_by_id: snapshot.instruction_file_path ? user?.userId || null : null,
        task_type: snapshot.task_type || null,
        submission_config: snapshot.submission_config || null,
        linked_assessment_id: snapshot.linked_assessment_id || null,
      },
    });
  } catch (err) {
    if (err?.code === 'P2002') {
      const raced = await findExistingInstance(opportunityId, template.id, tx);
      if (raced) return { task: raced, reused: true, skipped: true };
    }
    throw err;
  }
  const assignmentBody = {
    assignment_mode: snapshot.assignment_mode,
    is_required: body.is_required !== undefined ? body.is_required : snapshot.is_required,
    specialization_rules: snapshot.assignment_json?.specialization_rules || [],
    student_assignments: snapshot.assignment_json?.student_assignments || [],
    category: snapshot.category,
    estimated_hours: snapshot.estimated_hours,
  };
  if (tx === prisma) {
    await assignment.persistTaskAssignment({
      taskId: task.id,
      body: assignmentBody,
      user,
    });
  } else {
    const rules = asArray(snapshot.assignment_json?.specialization_rules);
    if (rules.length && snapshot.assignment_mode === 'SELECTED_SPECIALIZATIONS') {
      await tx.field_training_task_specialization_rules.createMany({
        data: rules.map((row) => ({
          task_id: task.id,
          specialty_id: row.specialty_id || null,
          university_specialty_id: row.university_specialty_id || null,
          group_id: row.group_id || null,
          requirement: resolver.normalizeRequirement(row.requirement),
        })),
      });
    }
    const studentRows = asArray(snapshot.assignment_json?.student_assignments);
    if (studentRows.length && snapshot.assignment_mode === 'SELECTED_STUDENTS') {
      await tx.field_training_task_student_assignments.createMany({
        data: studentRows
          .filter((row) => row.student_id)
          .map((row) => ({
            task_id: task.id,
            student_id: row.student_id,
            requirement: resolver.normalizeRequirement(row.requirement, resolver.REQUIREMENT.MANDATORY),
            kind: 'MODE_ASSIGNMENT',
            reason: row.reason || null,
            assigned_by_id: user?.userId || null,
          })),
      });
    }
  }
  await recordAudit({
    userId: user?.userId ?? null,
    actionType: 'FIELD_TRAINING_TASK_CREATED',
    entityType: 'field_training_task',
    entityId: task.id,
    newValues: {
      opportunityId,
      title: task.title,
      library_template_id: template.id,
      library_template_version: snapshot.version_number,
      is_published: published,
    },
  });
  if (notify && published && tx === prisma) {
    const opp = await prisma.field_training_opportunities.findUnique({
      where: { id: opportunityId },
      select: { title: true },
    });
    const applicableIds = await assignment.listApplicableStudentIds(opportunityId, task);
    const ftNotify = require('./fieldTraining.notifications');
    await ftNotify.notifyApprovedStudentsNewTask({
      opportunityId,
      opportunityTitle: opp?.title,
      taskTitle: task.title,
      studentIds: applicableIds,
      requirement: snapshot.assignment_mode !== 'ALL_SPECIALIZATIONS'
        ? 'ASSIGNED'
        : snapshot.is_required === false
          ? 'OPTIONAL'
          : 'MANDATORY',
    });
  }
  return { task, reused: false, skipped: false, snapshot };
}

async function applyTemplateToOpportunity(opportunityId, templateId, body, user) {
  const template = await prisma.field_training_task_templates.findUnique({ where: { id: templateId } });
  if (!template || template.archived_at) throw new ApiError(404, 'Template not found');
  const result = await instantiateTemplate(opportunityId, template, body || {}, user);
  const repo = require('./fieldTraining.repository');
  const [decorated] = await assignment.decorateTasksForAdmin(opportunityId, [repo.mapTaskRow(result.task)]);
  return { task: decorated, reused: result.reused, skipped: result.skipped };
}

function requirementForSpecialization(snapshot, specId) {
  const mode = resolver.normalizeMode(snapshot.assignment_mode);
  if (mode === 'ALL_SPECIALIZATIONS') {
    return snapshot.is_required === false ? 'OPTIONAL' : 'MANDATORY';
  }
  if (mode === 'SELECTED_SPECIALIZATIONS') {
    const rules = asArray(snapshot.assignment_json?.specialization_rules);
    const hit = rules.find(
      (row) =>
        String(row.university_specialty_id || '') === String(specId) ||
        String(row.specialty_id || '') === String(specId)
    );
    return hit ? resolver.normalizeRequirement(hit.requirement) : 'NOT_APPLICABLE';
  }
  return 'NOT_APPLICABLE';
}

async function collectApplyItems({ templateIds = [], pathwayId = null, dueDates = {}, startDate = null }) {
  const items = [];
  if (pathwayId) {
    const pathway = await prisma.field_training_pathway_templates.findUnique({
      where: { id: pathwayId },
      include: { tasks: { include: { template: true }, orderBy: { sort_order: 'asc' } } },
    });
    if (!pathway) throw new ApiError(404, 'Pathway not found');
    for (const row of pathway.tasks) {
      items.push({
        template: row.template,
        requirement: row.requirement,
        group_name: row.group_name,
        suggested_due_offset_days: row.suggested_due_offset_days,
        prerequisite_template_id: row.prerequisite_template_id,
        due_date: dueDates[row.template_id] || addDays(startDate, row.suggested_due_offset_days),
      });
    }
    return { pathway, items };
  }
  const ids = asArray(templateIds);
  const templates = await prisma.field_training_task_templates.findMany({
    where: { id: { in: ids }, archived_at: null },
  });
  const byId = new Map(templates.map((row) => [row.id, row]));
  for (const id of ids) {
    const template = byId.get(id);
    if (!template) throw new ApiError(404, `Template not found: ${id}`);
    items.push({
      template,
      requirement: null,
      group_name: null,
      suggested_due_offset_days: null,
      due_date: dueDates[id] || startDate || null,
    });
  }
  return { pathway: null, items };
}

async function previewBulkApply(opportunityId, body = {}) {
  const startDate = dateOnly(body.start_date);
  const { pathway, items } = await collectApplyItems({
    templateIds: body.template_ids,
    pathwayId: body.pathway_id,
    dueDates: asObject(body.due_dates),
    startDate,
  });
  const existing = await prisma.field_training_tasks.findMany({
    where: { opportunity_id: opportunityId },
    select: { id: true, title: true, library_template_id: true, due_date: true },
  });
  const directory = await assignment.assignmentDirectory(opportunityId);
  const specializations = directory.universitySpecialties || directory.university_specialties || [];
  const previewItems = [];
  const mandatoryBySpecialization = {};
  const optionalBySpecialization = {};
  for (const spec of specializations) {
    mandatoryBySpecialization[spec.id] = [];
    optionalBySpecialization[spec.id] = [];
  }
  let workload = 0;
  for (const item of items) {
    const snapshot = snapshotFromTemplate(item.template);
    const duplicate = existing.find(
      (task) => task.library_template_id === snapshot.template_id || task.title === snapshot.title
    );
    const assignmentPreview = await assignment.previewAssignment(opportunityId, {
      assignment_mode: snapshot.assignment_mode,
      is_required: item.requirement ? item.requirement === 'MANDATORY' : snapshot.is_required,
      is_final_task: snapshot.is_final_task,
      specialization_rules: snapshot.assignment_json?.specialization_rules || [],
      student_assignments: snapshot.assignment_json?.student_assignments || [],
    });
    for (const spec of specializations) {
      const req = item.requirement || requirementForSpecialization(snapshot, spec.id);
      if (req === 'MANDATORY') mandatoryBySpecialization[spec.id].push(snapshot.title);
      if (req === 'OPTIONAL') optionalBySpecialization[spec.id].push(snapshot.title);
    }
    if (!duplicate) workload += Number(snapshot.estimated_hours) || 0;
    previewItems.push({
      template_id: snapshot.template_id,
      title: snapshot.title,
      version: snapshot.version_number,
      category: snapshot.category,
      estimated_hours: snapshot.estimated_hours,
      due_date: item.due_date,
      start_date: startDate,
      group_name: item.group_name,
      requirement: item.requirement,
      prerequisite_template_id: item.prerequisite_template_id || null,
      duplicate_task_id: duplicate?.id || null,
      preview: assignmentPreview,
    });
  }
  return {
    pathway: pathway ? { id: pathway.id, title: pathway.title, status: pathway.status } : null,
    total_tasks: previewItems.length,
    duplicates: previewItems.filter((item) => item.duplicate_task_id).length,
    mandatory_by_specialization: mandatoryBySpecialization,
    optional_by_specialization: optionalBySpecialization,
    estimated_student_workload: workload,
    start_date: startDate,
    deadlines: previewItems.map((item) => ({ template_id: item.template_id, title: item.title, due_date: item.due_date })),
    as_draft: body.as_draft === true,
    directory,
    items: previewItems,
  };
}

async function applyBulk(opportunityId, body, user) {
  const preview = await previewBulkApply(opportunityId, body);
  const skipDuplicates = body?.skip_duplicates !== false;
  const asDraft = body?.as_draft === true;
  const created = [];
  const skipped = [];
  await prisma.$transaction(
    async (tx) => {
      for (const item of preview.items) {
        if (skipDuplicates && item.duplicate_task_id) {
          skipped.push({ template_id: item.template_id, task_id: item.duplicate_task_id });
          continue;
        }
        const template = await tx.field_training_task_templates.findUnique({ where: { id: item.template_id } });
        if (!template || template.archived_at) throw new ApiError(404, 'Template not found');
        const result = await instantiateTemplate(
          opportunityId,
          template,
          {
            due_date: item.due_date,
            as_draft: asDraft,
            is_required: item.requirement ? item.requirement === 'MANDATORY' : undefined,
          },
          user,
          { tx, notify: false }
        );
        if (result.skipped) skipped.push({ template_id: item.template_id, task_id: result.task.id });
        else created.push(result.task);
      }
      if (body.pathway_id) {
        await tx.field_training_pathway_applications.create({
          data: {
            pathway_id: body.pathway_id,
            opportunity_id: opportunityId,
            applied_by_id: user?.userId || null,
            preview_json: preview,
          },
        });
      }
    },
    { timeout: 30000 }
  );
  if (!asDraft) {
    const opp = await prisma.field_training_opportunities.findUnique({
      where: { id: opportunityId },
      select: { title: true },
    });
    const ftNotify = require('./fieldTraining.notifications');
    for (const task of created) {
      const applicableIds = await assignment.listApplicableStudentIds(opportunityId, task);
      await ftNotify.notifyApprovedStudentsNewTask({
        opportunityId,
        opportunityTitle: opp?.title,
        taskTitle: task.title,
        studentIds: applicableIds,
        requirement: task.is_required === false ? 'OPTIONAL' : 'MANDATORY',
      });
    }
  }
  return { created, skipped, preview, as_draft: asDraft };
}

async function publishDraftTasks(opportunityId, body, user) {
  const ids = asArray(body.task_ids);
  const where = {
    opportunity_id: opportunityId,
    is_published: false,
    ...(ids.length ? { id: { in: ids } } : {}),
  };
  const drafts = await prisma.field_training_tasks.findMany({ where });
  if (!drafts.length) return { published: [] };
  await prisma.field_training_tasks.updateMany({
    where: { id: { in: drafts.map((row) => row.id) } },
    data: { is_published: true },
  });
  const opp = await prisma.field_training_opportunities.findUnique({
    where: { id: opportunityId },
    select: { title: true },
  });
  const ftNotify = require('./fieldTraining.notifications');
  for (const task of drafts) {
    const applicableIds = await assignment.listApplicableStudentIds(opportunityId, { ...task, is_published: true });
    await ftNotify.notifyApprovedStudentsNewTask({
      opportunityId,
      opportunityTitle: opp?.title,
      taskTitle: task.title,
      studentIds: applicableIds,
      requirement: task.is_required === false ? 'OPTIONAL' : 'MANDATORY',
    });
    await recordAudit({
      userId: user?.userId ?? null,
      actionType: 'FIELD_TRAINING_TASK_UPDATED',
      entityType: 'field_training_task',
      entityId: task.id,
      newValues: { is_published: true },
    });
  }
  return { published: drafts.map((row) => row.id) };
}

async function previewAdoptVersion(opportunityId, taskId) {
  const task = await prisma.field_training_tasks.findUnique({ where: { id: taskId } });
  if (!task || task.opportunity_id !== opportunityId) throw new ApiError(404, 'Task not found');
  if (!task.library_template_id) throw new ApiError(400, 'هذه المهمة غير مرتبطة بقالب مكتبة');
  const template = await prisma.field_training_task_templates.findUnique({ where: { id: task.library_template_id } });
  if (!template) throw new ApiError(404, 'Template not found');
  const currentVersion = task.library_template_version || 1;
  return {
    task_id: task.id,
    current_version: currentVersion,
    latest_version: template.current_version,
    newer_available: template.current_version > currentVersion,
    preserved: {
      due_date: dateOnly(task.due_date),
      submissions: true,
      grades: true,
    },
    current_snapshot: task.library_snapshot_json || null,
    latest_snapshot: snapshotFromTemplate(template),
  };
}

async function adoptTemplateVersion(opportunityId, taskId, body, user) {
  const preview = await previewAdoptVersion(opportunityId, taskId);
  if (!preview.newer_available && body.force !== true) {
    return { adopted: false, preview };
  }
  if (body.confirm_adopt !== true) {
    throw new ApiError(409, 'يلزم تأكيد صريح لاعتماد إصدار أحدث من القالب', null, 'TEMPLATE_ADOPT_CONFIRMATION_REQUIRED');
  }
  const snapshot = preview.latest_snapshot;
  const task = await prisma.field_training_tasks.findUnique({ where: { id: taskId } });
  if (task.is_published) {
    const enrolled = await prisma.field_training_applications.count({
      where: { opportunity_id: opportunityId, status: 'approved' },
    });
    if (enrolled && body.confirm_published_assignment_change !== true) {
      throw new ApiError(
        409,
        'يلزم تأكيد صريح لتغيير متطلبات مهمة منشورة تؤثر على التسجيل الحالي',
        null,
        'PUBLISHED_ASSIGNMENT_CONFIRMATION_REQUIRED'
      );
    }
    if (enrolled && !String(body.assignment_change_reason || '').trim()) {
      throw new ApiError(400, 'سبب تغيير متطلبات المهمة المنشورة مطلوب');
    }
  }
  require('./fieldTraining.gradingAvailability').assertGradingModeSelectable(snapshot.grading_mode, task.grading_mode);
  const updated = await prisma.field_training_tasks.update({
    where: { id: taskId },
    data: {
      title: snapshot.title,
      description: snapshot.description,
      grading_mode: snapshot.grading_mode,
      requires_ai_self_evaluation: syncRequiresAiFlag(snapshot.grading_mode),
      ai_self_evaluation_prompt: snapshot.grading_mode === 'AI' ? snapshot.ai_self_evaluation_prompt : null,
      is_final_task: snapshot.is_final_task,
      is_required: snapshot.is_required,
      assignment_mode: snapshot.assignment_mode,
      category: snapshot.category,
      estimated_hours: snapshot.estimated_hours,
      library_template_version: snapshot.version_number,
      library_snapshot_json: snapshot,
      instruction_file_path: snapshot.instruction_file_path,
      instruction_file_name: snapshot.instruction_file_name,
      instruction_file_mime_type: snapshot.instruction_file_mime_type,
      instruction_file_size: snapshot.instruction_file_size,
    },
  });
  await assignment.persistTaskAssignment({
    taskId,
    body: {
      assignment_mode: snapshot.assignment_mode,
      is_required: snapshot.is_required,
      specialization_rules: snapshot.assignment_json?.specialization_rules || [],
      student_assignments: snapshot.assignment_json?.student_assignments || [],
      confirm_published_assignment_change: body.confirm_published_assignment_change,
      assignment_change_reason: body.assignment_change_reason,
    },
    user,
    requirePublishedConfirmation: Boolean(task.is_published),
  });
  await recordAudit({
    userId: user?.userId ?? null,
    actionType: 'FIELD_TRAINING_TASK_UPDATED',
    entityType: 'field_training_task',
    entityId: taskId,
    newValues: {
      adopted_template_version: snapshot.version_number,
      due_date_preserved: true,
    },
  });
  return { adopted: true, task: updated, preview };
}

async function listPathways() {
  const rows = await prisma.field_training_pathway_templates.findMany({
    where: { archived_at: null },
    include: {
      tasks: {
        include: { template: true },
        orderBy: { sort_order: 'asc' },
      },
    },
    orderBy: { title: 'asc' },
  });
  return { pathways: rows };
}

function pathwayTaskCreates(body) {
  const detailed = asArray(body.tasks);
  if (detailed.length) {
    return detailed.map((row, index) => ({
      template_id: row.template_id,
      sort_order: row.sort_order ?? index,
      group_name: row.group_name || null,
      requirement: row.requirement ? resolver.normalizeRequirement(row.requirement) : null,
      suggested_due_offset_days: row.suggested_due_offset_days ?? null,
      prerequisite_template_id: row.prerequisite_template_id || null,
    }));
  }
  const templateIds = asArray(body.template_ids);
  return templateIds.map((templateId, index) => ({
    template_id: templateId,
    sort_order: index,
  }));
}

async function createPathway(body, user) {
  const title = String(body.title || '').trim();
  if (!title) throw new ApiError(400, 'اسم المسار مطلوب');
  const tasks = pathwayTaskCreates(body);
  const hours = tasks.length
    ? (
        await prisma.field_training_task_templates.findMany({
          where: { id: { in: tasks.map((row) => row.template_id) } },
          select: { estimated_hours: true },
        })
      ).reduce((sum, row) => sum + (Number(row.estimated_hours) || 0), 0)
    : 0;
  const row = await prisma.field_training_pathway_templates.create({
    data: {
      title,
      description: body.description ?? null,
      applicable_specializations: asArray(body.applicable_specializations),
      estimated_workload_hours: body.estimated_workload_hours ?? hours,
      final_project_requirements: body.final_project_requirements ?? null,
      status: body.status || 'draft',
      created_by_id: user?.userId || null,
      tasks: { create: tasks },
    },
    include: { tasks: { include: { template: true }, orderBy: { sort_order: 'asc' } } },
  });
  return { pathway: row };
}

async function updatePathway(id, body) {
  const existing = await prisma.field_training_pathway_templates.findUnique({ where: { id } });
  if (!existing) throw new ApiError(404, 'Pathway not found');
  if (body.tasks || body.template_ids) {
    await prisma.field_training_pathway_template_tasks.deleteMany({ where: { pathway_id: id } });
  }
  const row = await prisma.field_training_pathway_templates.update({
    where: { id },
    data: {
      title: body.title != null ? String(body.title).trim() : existing.title,
      description: body.description !== undefined ? body.description : existing.description,
      applicable_specializations:
        body.applicable_specializations !== undefined
          ? asArray(body.applicable_specializations)
          : existing.applicable_specializations,
      estimated_workload_hours:
        body.estimated_workload_hours !== undefined ? body.estimated_workload_hours : existing.estimated_workload_hours,
      final_project_requirements:
        body.final_project_requirements !== undefined
          ? body.final_project_requirements
          : existing.final_project_requirements,
      status: body.status || existing.status,
      archived_at: body.archived === true ? new Date() : body.archived === false ? null : existing.archived_at,
      updated_at: new Date(),
      ...(body.tasks || body.template_ids ? { tasks: { create: pathwayTaskCreates(body) } } : {}),
    },
    include: { tasks: { include: { template: true }, orderBy: { sort_order: 'asc' } } },
  });
  return { pathway: row };
}

async function previewPathway(opportunityId, pathwayId, body = {}) {
  return previewBulkApply(opportunityId, { ...body, pathway_id: pathwayId });
}

async function applyPathway(opportunityId, pathwayId, body, user) {
  return applyBulk(opportunityId, { ...(body || {}), pathway_id: pathwayId }, user);
}

async function listGroups() {
  const groups = await prisma.field_training_specialization_groups.findMany({
    include: { members: true },
    orderBy: { name_ar: 'asc' },
  });
  return { groups };
}

async function upsertGroup(body, user) {
  const code = String(body.code || '').trim().toUpperCase();
  if (!code) throw new ApiError(400, 'رمز المجموعة مطلوب');
  const group = await prisma.field_training_specialization_groups.upsert({
    where: { code },
    create: {
      code,
      name_ar: body.name_ar || code,
      name_en: body.name_en || null,
    },
    update: {
      name_ar: body.name_ar || undefined,
      name_en: body.name_en !== undefined ? body.name_en : undefined,
      status: body.status || undefined,
    },
  });
  await recordAudit({
    userId: user?.userId ?? null,
    actionType: 'FIELD_TRAINING_SPECIALIZATION_GROUP_SAVED',
    entityType: 'field_training_specialization_group',
    entityId: group.id,
    newValues: { code: group.code },
  });
  return { group };
}

async function mapMember(body, user) {
  if (!body.group_id) throw new ApiError(400, 'group_id مطلوب');
  if (!body.specialty_id && !body.university_specialty_id) {
    throw new ApiError(400, 'يجب تحديد تخصص معتمد');
  }
  const member = await prisma.field_training_specialization_group_members.create({
    data: {
      group_id: body.group_id,
      specialty_id: body.specialty_id || null,
      university_specialty_id: body.university_specialty_id || null,
      approved_by_id: user?.userId || null,
    },
  });
  return { member };
}

module.exports = {
  CATEGORIES,
  snapshotFromTemplate,
  listCategories,
  saveCategory,
  listTemplates,
  getTemplate,
  createTemplate,
  updateTemplate,
  duplicateTemplate,
  applyTemplateToOpportunity,
  previewBulkApply,
  applyBulk,
  publishDraftTasks,
  previewAdoptVersion,
  adoptTemplateVersion,
  listPathways,
  createPathway,
  updatePathway,
  previewPathway,
  applyPathway,
  listGroups,
  upsertGroup,
  mapMember,
};
