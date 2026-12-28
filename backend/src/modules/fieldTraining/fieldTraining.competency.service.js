'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { recordAudit } = require('../../utils/auditRecorder');
const { isSystemWideAdmin, isFieldTrainingAdmin, assertManageOpportunityAccess, assertStudentUniversityAccess } = require('./fieldTraining.access');
const { resolvePrimaryUniversityId, resolveStudentSpecialtyId } = require('../../utils/studentScope');
const engine = require('./fieldTraining.competency.engine');

const SKILL_STATUSES = new Set(['active', 'archived']);
const MAPPING_STATUSES = new Set(['draft', 'approved', 'revoked']);
const RELATIONSHIPS = new Set(['PRIMARY', 'SUPPORTING', 'PREREQUISITE']);
const EVIDENCE_TYPES = new Set(['TASK_SCORE', 'RUBRIC_CRITERION']);
const EXPECTED_LEVELS = new Set(['DEVELOPING', 'DEMONSTRATED', 'PROFICIENT', 'ADVANCED']);

function asArray(value) {
  if (Array.isArray(value)) return value;
  return [];
}

function toNumber(value, fallback = null) {
  if (value == null || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function mapSkill(row) {
  if (!row) return null;
  return {
    id: row.id,
    code: row.code,
    name: row.name,
    name_ar: row.name_ar,
    name_en: row.name_en,
    category: row.category,
    description: row.description,
    description_ar: row.description_ar,
    description_en: row.description_en,
    related_specialization_ids: asArray(row.related_specialization_ids),
    competency_levels: asArray(row.competency_levels),
    related_skill_ids: asArray(row.related_skill_ids),
    status: row.status,
    university_id: row.university_id,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function mapRule(row) {
  if (!row) return { ...engine.DEFAULT_RULES, skill_id: null, is_active: true };
  return {
    id: row.id,
    skill_id: row.skill_id,
    calculation_version: row.calculation_version,
    formula_documented: row.formula_documented,
    demonstrated_min: toNumber(row.demonstrated_min, 60),
    proficient_min: toNumber(row.proficient_min, 75),
    advanced_min: toNumber(row.advanced_min, 90),
    demonstrated_independent: row.demonstrated_independent,
    proficient_independent: row.proficient_independent,
    advanced_independent: row.advanced_independent,
    is_active: row.is_active,
  };
}

function mapMapping(row) {
  return {
    id: row.id,
    task_id: row.task_id,
    skill_id: row.skill_id,
    rubric_criterion_id: row.rubric_criterion_id,
    relationship: row.relationship,
    evidence_weight: toNumber(row.evidence_weight, 1),
    expected_level: row.expected_level,
    minimum_result: toNumber(row.minimum_result, 60),
    evidence_type: row.evidence_type,
    required_independent_assessments: row.required_independent_assessments,
    status: row.status,
    mapping_version: row.mapping_version,
    approved_at: row.approved_at,
    skill: row.field_training_skills ? mapSkill(row.field_training_skills) : undefined,
    task_title: row.field_training_tasks?.title,
    is_required_task: row.field_training_tasks?.is_required !== false,
  };
}

function assertCatalogAdmin(user) {
  if (isSystemWideAdmin(user) || isFieldTrainingAdmin(user)) return;
  throw new ApiError(403, 'غير مصرح بإدارة كتالوج المهارات', null, 'FIELD_TRAINING_FORBIDDEN');
}

function catalogWhere(user, { includeArchived = false } = {}) {
  const where = includeArchived ? {} : { status: 'active' };
  if (isSystemWideAdmin(user)) return where;
  if (user?.universityId) {
    where.OR = [{ university_id: null }, { university_id: user.universityId }];
  } else if (!isFieldTrainingAdmin(user)) {
    where.university_id = null;
  }
  return where;
}

async function listSkills(user, query = {}) {
  const includeArchived = String(query.include_archived || '') === 'true' && (isSystemWideAdmin(user) || isFieldTrainingAdmin(user));
  const where = catalogWhere(user, { includeArchived });
  if (query.category) where.category = String(query.category);
  if (query.status && includeArchived) where.status = String(query.status);
  const rows = await prisma.field_training_skills.findMany({
    where,
    orderBy: [{ category: 'asc' }, { name_en: 'asc' }],
  });
  return { skills: rows.map(mapSkill) };
}

async function listCatalogOptions(user) {
  assertCatalogAdmin(user);
  const [specialties, skills] = await Promise.all([
    prisma.specialties.findMany({
      where: { status: 'active' },
      select: { id: true, name_ar: true, name_en: true, code: true },
      orderBy: { name_ar: 'asc' },
    }),
    prisma.field_training_skills.findMany({
      where: catalogWhere(user, { includeArchived: true }),
      select: { id: true, code: true, name_ar: true, name_en: true, category: true, status: true },
      orderBy: { name_en: 'asc' },
    }),
  ]);
  return { specialties, skills };
}

function validateSkillBody(body, { partial = false } = {}) {
  const nameEn = String(body.name_en || body.name || '').trim();
  const nameAr = String(body.name_ar || nameEn).trim();
  const code = String(body.code || '').trim().toUpperCase();
  const category = String(body.category || '').trim();
  if (!partial) {
    if (!code) throw new ApiError(400, 'Skill code is required', null, 'SKILL_CODE_REQUIRED');
    if (!nameEn) throw new ApiError(400, 'English skill name is required', null, 'SKILL_NAME_REQUIRED');
    if (!category) throw new ApiError(400, 'Skill category is required', null, 'SKILL_CATEGORY_REQUIRED');
  }
  if (body.status && !SKILL_STATUSES.has(body.status)) {
    throw new ApiError(400, 'Invalid skill status', null, 'SKILL_STATUS_INVALID');
  }
  return {
    code: code || undefined,
    name: nameEn || undefined,
    name_ar: nameAr || undefined,
    name_en: nameEn || undefined,
    category: category || undefined,
    description: body.description ?? body.description_en ?? body.description_ar ?? undefined,
    description_ar: body.description_ar ?? undefined,
    description_en: body.description_en ?? undefined,
    related_specialization_ids: body.related_specialization_ids != null ? asArray(body.related_specialization_ids) : undefined,
    competency_levels: body.competency_levels != null ? asArray(body.competency_levels) : undefined,
    related_skill_ids: body.related_skill_ids != null ? asArray(body.related_skill_ids) : undefined,
    status: body.status,
  };
}

async function createSkill(body, user) {
  assertCatalogAdmin(user);
  const data = validateSkillBody(body);
  const existing = await prisma.field_training_skills.findUnique({ where: { code: data.code } });
  if (existing) throw new ApiError(409, 'Skill code already exists', null, 'SKILL_CODE_EXISTS');
  const universityId = isSystemWideAdmin(user) ? body.university_id || null : user.universityId || null;
  const row = await prisma.field_training_skills.create({
    data: {
      code: data.code,
      name: data.name,
      name_ar: data.name_ar,
      name_en: data.name_en,
      category: data.category,
      description: data.description || null,
      description_ar: data.description_ar || data.description || null,
      description_en: data.description_en || data.description || null,
      related_specialization_ids: data.related_specialization_ids || [],
      competency_levels: data.competency_levels?.length
        ? data.competency_levels
        : ['NOT_ASSESSED', 'DEVELOPING', 'DEMONSTRATED', 'PROFICIENT', 'ADVANCED'],
      related_skill_ids: data.related_skill_ids || [],
      status: data.status || 'active',
      university_id: universityId,
      created_by_id: user.userId,
    },
  });
  await recordAudit({
    userId: user.userId,
    actionType: 'FIELD_TRAINING_SKILL_CREATED',
    entityType: 'field_training_skill',
    entityId: row.id,
    newValues: { code: row.code, category: row.category },
  });
  return { skill: mapSkill(row) };
}

async function updateSkill(skillId, body, user) {
  assertCatalogAdmin(user);
  const existing = await prisma.field_training_skills.findUnique({ where: { id: skillId } });
  if (!existing) throw new ApiError(404, 'Skill not found');
  if (!isSystemWideAdmin(user) && existing.university_id && String(existing.university_id) !== String(user.universityId)) {
    throw new ApiError(403, 'غير مصرح', null, 'FIELD_TRAINING_UNIVERSITY_FORBIDDEN');
  }
  const data = validateSkillBody(body, { partial: true });
  if (data.code && data.code !== existing.code) {
    const clash = await prisma.field_training_skills.findUnique({ where: { code: data.code } });
    if (clash) throw new ApiError(409, 'Skill code already exists', null, 'SKILL_CODE_EXISTS');
  }
  const row = await prisma.field_training_skills.update({
    where: { id: skillId },
    data: {
      ...(data.code ? { code: data.code } : {}),
      ...(data.name ? { name: data.name, name_en: data.name_en, name_ar: data.name_ar } : {}),
      ...(data.category ? { category: data.category } : {}),
      ...(data.description !== undefined ? { description: data.description } : {}),
      ...(data.description_ar !== undefined ? { description_ar: data.description_ar } : {}),
      ...(data.description_en !== undefined ? { description_en: data.description_en } : {}),
      ...(data.related_specialization_ids ? { related_specialization_ids: data.related_specialization_ids } : {}),
      ...(data.competency_levels ? { competency_levels: data.competency_levels } : {}),
      ...(data.related_skill_ids ? { related_skill_ids: data.related_skill_ids } : {}),
      ...(data.status ? { status: data.status } : {}),
      updated_at: new Date(),
    },
  });
  await recordAudit({
    userId: user.userId,
    actionType: 'FIELD_TRAINING_SKILL_UPDATED',
    entityType: 'field_training_skill',
    entityId: row.id,
    newValues: { status: row.status, code: row.code },
  });
  await recalculateForSkill(skillId, 'SKILL_UPDATED');
  return { skill: mapSkill(row) };
}

async function archiveSkill(skillId, user) {
  return updateSkill(skillId, { status: 'archived' }, user);
}

async function getRules(skillId) {
  if (skillId) {
    const specific = await prisma.field_training_competency_rules.findFirst({
      where: { skill_id: skillId, is_active: true },
      orderBy: { updated_at: 'desc' },
    });
    if (specific) return mapRule(specific);
  }
  const global = await prisma.field_training_competency_rules.findFirst({
    where: { skill_id: null, is_active: true },
    orderBy: { updated_at: 'desc' },
  });
  return mapRule(global);
}

async function saveRules(body, user) {
  assertCatalogAdmin(user);
  const skillId = body.skill_id || null;
  const documented = String(body.formula_documented || engine.DEFAULT_RULES.formula_documented).trim();
  const data = {
    skill_id: skillId,
    calculation_version: engine.CALCULATION_VERSION,
    formula_documented: documented,
    demonstrated_min: toNumber(body.demonstrated_min, 60),
    proficient_min: toNumber(body.proficient_min, 75),
    advanced_min: toNumber(body.advanced_min, 90),
    demonstrated_independent: Math.max(1, Math.round(toNumber(body.demonstrated_independent, 1))),
    proficient_independent: Math.max(1, Math.round(toNumber(body.proficient_independent, 2))),
    advanced_independent: Math.max(1, Math.round(toNumber(body.advanced_independent, 3))),
    is_active: true,
    updated_at: new Date(),
  };
  await prisma.field_training_competency_rules.updateMany({
    where: { skill_id: skillId, is_active: true },
    data: { is_active: false, updated_at: new Date() },
  });
  const row = await prisma.field_training_competency_rules.create({ data });
  await recordAudit({
    userId: user.userId,
    actionType: 'FIELD_TRAINING_COMPETENCY_RULES_SAVED',
    entityType: 'field_training_competency_rule',
    entityId: row.id,
    newValues: { skill_id: skillId, calculation_version: row.calculation_version },
  });
  if (skillId) await recalculateForSkill(skillId, 'RULES_UPDATED');
  return { rules: mapRule(row) };
}

async function loadTaskForManage(taskId, user) {
  const task = await prisma.field_training_tasks.findUnique({
    where: { id: taskId },
    include: { field_training_opportunities: true, rubric: { include: { rubric_criteria: true } } },
  });
  if (!task) throw new ApiError(404, 'Task not found');
  await assertManageOpportunityAccess(user, task.field_training_opportunities);
  return task;
}

async function getTaskMappings(taskId, user) {
  const task = await loadTaskForManage(taskId, user);
  const mappings = await prisma.field_training_task_skill_mappings.findMany({
    where: { task_id: taskId },
    include: { field_training_skills: true, field_training_tasks: true },
    orderBy: { created_at: 'asc' },
  });
  const skills = await listSkills(user, { include_archived: 'false' });
  return {
    task: { id: task.id, title: task.title, is_required: task.is_required !== false, rubric_id: task.rubric_id },
    criteria: (task.rubric?.rubric_criteria || []).map((row) => ({
      id: row.id,
      criterion_name: row.criterion_name,
    })),
    mappings: mappings.map(mapMapping),
    skills: skills.skills,
  };
}

function validateMappingBody(body) {
  if (!body.skill_id) throw new ApiError(400, 'Skill is required', null, 'SKILL_REQUIRED');
  const relationship = String(body.relationship || 'PRIMARY').toUpperCase();
  const evidenceType = String(body.evidence_type || 'TASK_SCORE').toUpperCase();
  const expectedLevel = String(body.expected_level || 'DEMONSTRATED').toUpperCase();
  const status = String(body.status || 'approved').toLowerCase();
  if (!RELATIONSHIPS.has(relationship)) throw new ApiError(400, 'Invalid skill relationship');
  if (!EVIDENCE_TYPES.has(evidenceType)) throw new ApiError(400, 'Invalid evidence type');
  if (!EXPECTED_LEVELS.has(expectedLevel)) throw new ApiError(400, 'Invalid expected competency level');
  if (!MAPPING_STATUSES.has(status)) throw new ApiError(400, 'Invalid mapping status');
  if (evidenceType === 'RUBRIC_CRITERION' && !body.rubric_criterion_id) {
    throw new ApiError(400, 'Rubric criterion is required for criterion evidence', null, 'CRITERION_REQUIRED');
  }
  const weight = toNumber(body.evidence_weight, 1);
  const minimum = toNumber(body.minimum_result, 60);
  if (!(weight > 0)) throw new ApiError(400, 'Evidence weight must be positive');
  if (minimum < 0 || minimum > 100) throw new ApiError(400, 'Minimum required result must be between 0 and 100');
  return {
    skill_id: body.skill_id,
    rubric_criterion_id: evidenceType === 'RUBRIC_CRITERION' ? body.rubric_criterion_id : null,
    relationship,
    evidence_weight: weight,
    expected_level: expectedLevel,
    minimum_result: minimum,
    evidence_type: evidenceType,
    required_independent_assessments: Math.max(1, Math.round(toNumber(body.required_independent_assessments, 1))),
    status,
  };
}

async function saveTaskMapping(taskId, body, user) {
  await loadTaskForManage(taskId, user);
  const skill = await prisma.field_training_skills.findUnique({ where: { id: body.skill_id } });
  if (!skill || skill.status !== 'active') throw new ApiError(400, 'Active skill is required', null, 'SKILL_INACTIVE');
  const data = validateMappingBody(body);
  const existing = await prisma.field_training_task_skill_mappings.findFirst({
    where: {
      task_id: taskId,
      skill_id: data.skill_id,
      rubric_criterion_id: data.rubric_criterion_id,
    },
  });
  const payload = {
    ...data,
    mapping_version: existing ? existing.mapping_version + 1 : 1,
    approved_by_id: data.status === 'approved' ? user.userId : existing?.approved_by_id || null,
    approved_at: data.status === 'approved' ? new Date() : existing?.approved_at || null,
    updated_at: new Date(),
  };
  const row = existing
    ? await prisma.field_training_task_skill_mappings.update({ where: { id: existing.id }, data: payload })
    : await prisma.field_training_task_skill_mappings.create({ data: { task_id: taskId, ...payload } });
  await recordAudit({
    userId: user.userId,
    actionType: 'FIELD_TRAINING_SKILL_MAPPING_SAVED',
    entityType: 'field_training_task_skill_mapping',
    entityId: row.id,
    newValues: { task_id: taskId, skill_id: data.skill_id, status: data.status, mapping_version: row.mapping_version },
  });
  await recalculateForTask(taskId, 'MAPPING_SAVED');
  return { mapping: mapMapping(row) };
}

async function revokeTaskMapping(taskId, mappingId, user) {
  await loadTaskForManage(taskId, user);
  const existing = await prisma.field_training_task_skill_mappings.findFirst({
    where: { id: mappingId, task_id: taskId },
  });
  if (!existing) throw new ApiError(404, 'Mapping not found');
  const row = await prisma.field_training_task_skill_mappings.update({
    where: { id: mappingId },
    data: { status: 'revoked', mapping_version: existing.mapping_version + 1, updated_at: new Date() },
  });
  await recordAudit({
    userId: user.userId,
    actionType: 'FIELD_TRAINING_SKILL_MAPPING_REVOKED',
    entityType: 'field_training_task_skill_mapping',
    entityId: row.id,
    newValues: { status: 'revoked' },
  });
  await recalculateForTask(taskId, 'MAPPING_REVOKED');
  return { mapping: mapMapping(row) };
}

function criterionPercent(scoresJson, criterionId, maxMarks) {
  const scores = scoresJson && typeof scoresJson === 'object' ? scoresJson : {};
  const entry = scores[criterionId] || scores[String(criterionId)];
  const raw = entry && typeof entry === 'object' ? entry.score : entry;
  const score = toNumber(raw, null);
  const max = toNumber(maxMarks, null);
  if (score == null || !(max > 0)) return null;
  return Math.max(0, Math.min(100, (score / max) * 100));
}

async function collectStudentEvidence(studentId, { opportunityId } = {}) {
  const mappings = await prisma.field_training_task_skill_mappings.findMany({
    where: {
      status: 'approved',
      field_training_tasks: {
        is_published: true,
        ...(opportunityId ? { opportunity_id: opportunityId } : {}),
      },
      field_training_skills: { status: 'active' },
    },
    include: {
      field_training_skills: true,
      field_training_tasks: true,
    },
  });
  if (!mappings.length) return [];

  const taskIds = [...new Set(mappings.map((row) => row.task_id))];
  const submissions = await prisma.field_training_task_submissions.findMany({
    where: { student_id: studentId, task_id: { in: taskIds }, is_draft: false },
    include: { field_training_submission_rubric_grades: true },
  });
  const byTask = new Map(submissions.map((row) => [row.task_id, row]));

  const criterionIds = mappings.map((row) => row.rubric_criterion_id).filter(Boolean);
  const criteria = criterionIds.length
    ? await prisma.rubric_criteria.findMany({ where: { id: { in: criterionIds } } })
    : [];
  const criterionById = new Map(criteria.map((row) => [row.id, row]));

  const evidence = [];
  for (const mapping of mappings) {
    const submission = byTask.get(mapping.task_id);
    if (!submission) continue;
    const reviewStatus = submission.review_status;
    const publishedReview = ['approved', 'graded'].includes(reviewStatus);
    let resultPercent = null;
    let rubricGradeId = null;
    let publishedAt = submission.reviewed_at;
    if (mapping.evidence_type === 'RUBRIC_CRITERION') {
      const grade = submission.field_training_submission_rubric_grades;
      if (!grade || grade.status !== 'published') continue;
      const criterion = criterionById.get(mapping.rubric_criterion_id);
      resultPercent = criterionPercent(grade.scores_json, mapping.rubric_criterion_id, criterion?.max_marks || 10);
      rubricGradeId = grade.id;
      publishedAt = grade.published_at || publishedAt;
    } else if (publishedReview && submission.manual_score != null) {
      const max = toNumber(submission.max_score, 100) || 100;
      resultPercent = Math.max(0, Math.min(100, (Number(submission.manual_score) / max) * 100));
    } else {
      continue;
    }
    if (resultPercent == null) continue;
    evidence.push({
      mapping_id: mapping.id,
      skill_id: mapping.skill_id,
      task_id: mapping.task_id,
      task_title: mapping.field_training_tasks?.title,
      rubric_criterion_id: mapping.rubric_criterion_id,
      submission_id: submission.id,
      rubric_grade_id: rubricGradeId,
      evidence_type: mapping.evidence_type,
      evidence_weight: toNumber(mapping.evidence_weight, 1),
      expected_level: mapping.expected_level,
      minimum_result: toNumber(mapping.minimum_result, 60),
      required_independent_assessments: mapping.required_independent_assessments,
      result_percent: resultPercent,
      meets_minimum: resultPercent + 1e-9 >= toNumber(mapping.minimum_result, 60),
      review_status: reviewStatus,
      published: publishedReview,
      validated_submission: submission.is_draft === false,
      revoked: !publishedReview,
      is_required_task: mapping.field_training_tasks?.is_required !== false,
      published_at: publishedAt,
      reviewed_at: submission.reviewed_at,
      opportunity_id: mapping.field_training_tasks?.opportunity_id,
    });
  }
  return evidence;
}

async function persistSnapshots(studentId, skillResults, { opportunityId, reason }) {
  const now = new Date();
  for (const result of skillResults) {
    for (const scope of ['MANDATORY', 'OPTIONAL']) {
      const calc = scope === 'OPTIONAL' ? result.optional : result.mandatory;
      await prisma.field_training_competency_snapshots.updateMany({
        where: {
          student_id: studentId,
          skill_id: result.skill_id,
          evidence_scope: scope,
          opportunity_id: opportunityId || null,
          is_current: true,
        },
        data: { is_current: false },
      });
      await prisma.field_training_competency_snapshots.create({
        data: {
          student_id: studentId,
          skill_id: result.skill_id,
          opportunity_id: opportunityId || null,
          evidence_scope: scope,
          level: calc.level,
          percentage: calc.percentage,
          calculation_json: calc,
          is_current: true,
          trigger_reason: reason || 'RECALCULATE',
          created_at: now,
        },
      });
    }
  }
}

async function buildStudentProfile(studentId, { opportunityId } = {}) {
  const skills = await prisma.field_training_skills.findMany({
    where: { status: 'active' },
    orderBy: [{ category: 'asc' }, { name_en: 'asc' }],
  });
  const evidence = await collectStudentEvidence(studentId, { opportunityId });
  const approvedMappings = await prisma.field_training_task_skill_mappings.findMany({
    where: {
      status: 'approved',
      field_training_skills: { status: 'active' },
      field_training_tasks: {
        is_published: true,
        ...(opportunityId ? { opportunity_id: opportunityId } : {}),
      },
    },
    select: { skill_id: true, required_independent_assessments: true },
  });
  const mappedSkillIds = [...new Set(approvedMappings.map((row) => row.skill_id))];
  const relevantSkills = skills.filter((skill) => mappedSkillIds.includes(skill.id) || evidence.some((row) => row.skill_id === skill.id));
  const results = [];
  for (const skill of relevantSkills) {
    const skillEvidence = evidence.filter((row) => row.skill_id === skill.id);
    const split = engine.splitEvidenceByScope(skillEvidence);
    const rules = await getRules(skill.id);
    const requiredIndependent = Math.max(
      1,
      ...approvedMappings.filter((row) => row.skill_id === skill.id).map((row) => row.required_independent_assessments || 1)
    );
    const mandatory = engine.calculateSkillCompetency({
      skillId: skill.id,
      evidence: split.mandatory,
      rules,
      requiredIndependent,
    });
    const optional = engine.calculateSkillCompetency({
      skillId: skill.id,
      evidence: split.optional,
      rules,
      requiredIndependent,
    });
    results.push({
      skill: mapSkill(skill),
      mandatory,
      optional,
      missing_evidence: mandatory.level === 'NOT_ASSESSED',
      development_area: ['DEVELOPING', 'NOT_ASSESSED'].includes(mandatory.level),
    });
  }

  const completedTasks = [
    ...new Map(
      evidence.map((row) => [
        row.task_id,
        { task_id: row.task_id, title: row.task_title, is_required: row.is_required_task, submission_id: row.submission_id },
      ])
    ).values(),
  ];

  const missingMappings = await prisma.field_training_task_skill_mappings.findMany({
    where: {
      status: 'approved',
      field_training_skills: { status: 'active' },
      field_training_tasks: {
        is_published: true,
        ...(opportunityId ? { opportunity_id: opportunityId } : {}),
      },
      skill_id: { in: results.filter((row) => row.missing_evidence || row.mandatory.level === 'DEVELOPING').map((row) => row.skill.id) },
    },
    include: { field_training_tasks: true, field_training_skills: true },
  });
  const evidencedTaskIds = new Set(evidence.map((row) => row.task_id));
  const recommendations = missingMappings
    .filter((row) => !evidencedTaskIds.has(row.task_id))
    .slice(0, 8)
    .map((row) => ({
      task_id: row.task_id,
      title: row.field_training_tasks.title,
      skill_id: row.skill_id,
      skill_name_en: row.field_training_skills.name_en,
      skill_name_ar: row.field_training_skills.name_ar,
      is_required: row.field_training_tasks.is_required !== false,
      reason: 'MISSING_APPROVED_EVIDENCE',
    }));

  return {
    student_id: studentId,
    opportunity_id: opportunityId || null,
    disclaimer:
      'Competency ratings are calculated only from approved published assessment evidence. They are not employment guarantees or accreditation claims.',
    calculation_version: engine.CALCULATION_VERSION,
    skills: results,
    demonstrated: results.filter((row) => ['DEMONSTRATED', 'PROFICIENT', 'ADVANCED'].includes(row.mandatory.level)),
    missing_evidence: results.filter((row) => row.missing_evidence),
    development_areas: results.filter((row) => row.mandatory.level === 'DEVELOPING'),
    completed_tasks: completedTasks,
    recommended_next: recommendations,
    optional_achievements: results.filter((row) => row.optional.level !== 'NOT_ASSESSED'),
  };
}

async function recalculateStudentCompetencies(studentId, { opportunityId, reason } = {}) {
  if (!studentId) return null;
  const profile = await buildStudentProfile(studentId, { opportunityId });
  await persistSnapshots(
    studentId,
    profile.skills.map((row) => ({
      skill_id: row.skill.id,
      mandatory: row.mandatory,
      optional: row.optional,
    })),
    { opportunityId, reason }
  );
  return profile;
}

async function recalculateForTask(taskId, reason) {
  const submissions = await prisma.field_training_task_submissions.findMany({
    where: { task_id: taskId },
    select: { student_id: true },
  });
  const studentIds = [...new Set(submissions.map((row) => row.student_id))];
  for (const studentId of studentIds) {
    await recalculateStudentCompetencies(studentId, { reason });
  }
}

async function recalculateForSkill(skillId, reason) {
  const mappings = await prisma.field_training_task_skill_mappings.findMany({
    where: { skill_id: skillId },
    select: { task_id: true },
  });
  const taskIds = [...new Set(mappings.map((row) => row.task_id))];
  if (!taskIds.length) return;
  const submissions = await prisma.field_training_task_submissions.findMany({
    where: { task_id: { in: taskIds } },
    select: { student_id: true },
  });
  for (const studentId of [...new Set(submissions.map((row) => row.student_id))]) {
    await recalculateStudentCompetencies(studentId, { reason });
  }
}

async function recalculateAfterReview(submissionId, reason = 'PUBLISHED_RESULT') {
  const submission = await prisma.field_training_task_submissions.findUnique({
    where: { id: submissionId },
    select: { student_id: true, task_id: true },
  });
  if (!submission) return null;
  return recalculateStudentCompetencies(submission.student_id, { reason });
}

async function assertStaffCanViewStudent(user, studentId) {
  const uni = await resolvePrimaryUniversityId({ userId: studentId });
  assertStudentUniversityAccess(user, uni);
  if (isSystemWideAdmin(user) || isFieldTrainingAdmin(user)) return uni;
  const roles = user?.roles || [];
  if (roles.includes('instructor') || roles.includes('reviewer') || roles.includes('admin')) {
    const assigned = await prisma.field_training_applications.findFirst({
      where: {
        student_id: studentId,
        field_training_opportunities: roles.includes('instructor')
          ? { assigned_instructor_id: user.userId }
          : undefined,
      },
    });
    if (roles.includes('instructor') && !assigned) {
      throw new ApiError(403, 'غير مصرح', null, 'FIELD_TRAINING_FORBIDDEN');
    }
    return uni;
  }
  throw new ApiError(403, 'غير مصرح', null, 'FIELD_TRAINING_FORBIDDEN');
}

async function getStudentProfileForStaff(studentId, user, query = {}) {
  await assertStaffCanViewStudent(user, studentId);
  return buildStudentProfile(studentId, { opportunityId: query.opportunity_id || undefined });
}

async function getOwnProfile(user, query = {}) {
  if (!user?.userId) throw new ApiError(401, 'Unauthorized');
  return buildStudentProfile(user.userId, { opportunityId: query.opportunity_id || undefined });
}

async function getSkillEvidence(studentId, skillId, user) {
  await assertStaffCanViewStudent(user, studentId);
  const profile = await buildStudentProfile(studentId);
  const row = profile.skills.find((item) => item.skill.id === skillId);
  if (!row) {
    return {
      skill_id: skillId,
      mandatory: engine.calculateSkillCompetency({ skillId, evidence: [] }),
      optional: engine.calculateSkillCompetency({ skillId, evidence: [] }),
    };
  }
  return row;
}

async function getHistory(studentId, skillId, user) {
  await assertStaffCanViewStudent(user, studentId);
  const rows = await prisma.field_training_competency_snapshots.findMany({
    where: { student_id: studentId, skill_id: skillId },
    orderBy: { created_at: 'desc' },
    take: 50,
  });
  return {
    history: rows.map((row) => ({
      id: row.id,
      evidence_scope: row.evidence_scope,
      level: row.level,
      percentage: row.percentage == null ? null : Number(row.percentage),
      calculation_json: row.calculation_json,
      is_current: row.is_current,
      trigger_reason: row.trigger_reason,
      created_at: row.created_at,
    })),
  };
}

async function reportCompetencies(user, query = {}) {
  const studentWhere = {};
  if (query.student_id) studentWhere.id = query.student_id;
  if (query.university_id) studentWhere.primary_university_id = query.university_id;
  if (!isSystemWideAdmin(user) && user?.universityId) {
    studentWhere.primary_university_id = user.universityId;
  }
  if (query.specialization_id) {
    studentWhere.OR = [{ specialty_id: query.specialization_id }, { university_specialty_id: query.specialization_id }];
  }

  const applications = await prisma.field_training_applications.findMany({
    where: {
      status: 'approved',
      ...(query.opportunity_id || query.cohort_id ? { opportunity_id: query.opportunity_id || query.cohort_id } : {}),
      ...(user?.roles?.includes('instructor') && !isFieldTrainingAdmin(user) && !isSystemWideAdmin(user)
        ? { field_training_opportunities: { assigned_instructor_id: user.userId } }
        : {}),
    },
    select: { student_id: true, opportunity_id: true },
  });
  const studentIds = [...new Set(applications.map((row) => row.student_id))];
  const students = studentIds.length
    ? await prisma.users.findMany({
        where: { id: { in: studentIds }, ...studentWhere },
        select: {
          id: true,
          full_name: true,
          email: true,
          primary_university_id: true,
          specialty_id: true,
          university_specialty_id: true,
        },
      })
    : [];

  const rows = [];
  for (const student of students) {
    const profile = await buildStudentProfile(student.id, {
      opportunityId: query.opportunity_id || query.cohort_id || undefined,
    });
    for (const item of profile.skills) {
      if (query.skill_id && item.skill.id !== query.skill_id) continue;
      if (query.competency && item.mandatory.level !== String(query.competency).toUpperCase()) continue;
      rows.push({
        student_id: student.id,
        student_name: student.full_name,
        university_id: student.primary_university_id,
        specialty_id: student.specialty_id,
        skill_id: item.skill.id,
        skill_name_en: item.skill.name_en,
        skill_name_ar: item.skill.name_ar,
        category: item.skill.category,
        level: item.mandatory.level,
        percentage: item.mandatory.percentage,
        evidence_count: item.mandatory.evidence_count,
        evidence: item.mandatory.evidence,
        optional_level: item.optional.level,
        optional_percentage: item.optional.percentage,
      });
    }
  }
  return {
    disclaimer:
      'Competency ratings are calculated only from approved published assessment evidence. They are not employment guarantees or accreditation claims.',
    filters: query,
    rows,
  };
}

module.exports = {
  listSkills,
  listCatalogOptions,
  createSkill,
  updateSkill,
  archiveSkill,
  getRules,
  saveRules,
  getTaskMappings,
  saveTaskMapping,
  revokeTaskMapping,
  buildStudentProfile,
  recalculateStudentCompetencies,
  recalculateAfterReview,
  getStudentProfileForStaff,
  getOwnProfile,
  getSkillEvidence,
  getHistory,
  reportCompetencies,
};
