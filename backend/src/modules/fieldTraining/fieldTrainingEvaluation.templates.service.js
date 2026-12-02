'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const filesService = require('../files/files.service');
const ftAccess = require('./fieldTraining.access');
const access = require('./fieldTrainingEvaluation.access');
const { validatePlaceholderSet } = require('./fieldTrainingEvaluation.placeholders');
const { assertDocxUpload, extractDocxPlaceholders, detectUniversityLabelFormFromBuffer } = require('./fieldTrainingEvaluation.docx');
const { preflightEvaluationTemplate } = require('./fieldTrainingEvaluation.preflight');
const { STORAGE_FOLDER, TEMPLATE_MISSING_CODE } = require('./fieldTrainingEvaluation.constants');
const {
  resolveOpportunityUniversityId,
  mapTemplateRow,
  remapSchemaMismatch,
} = require('./fieldTrainingEvaluation.service.helpers');
const {
  resolveTemplate,
  loadFileBuffer,
  audit,
} = require('./fieldTrainingEvaluation.internal');

async function listTemplates(user, query = {}) {
  let universityId = query.university_id;
  if (access.isInstructor(user) && !access.isUniversityAdmin(user) && !access.isSuperAdmin(user)) {
    universityId = user.universityId || query.university_id;
    if (!universityId) throw new ApiError(403, access.MSG.universityRequired, null, 'UNIVERSITY_REQUIRED');
  } else {
    const scoped = access.assertCanManageUniversityTemplates(user, query.university_id);
    universityId = scoped.universityId || query.university_id;
    if (!access.isSuperAdmin(user) && !universityId) {
      throw new ApiError(403, access.MSG.universityRequired, null, 'UNIVERSITY_REQUIRED');
    }
  }
  const where = { archived_at: query.include_archived ? undefined : null };
  if (universityId) where.university_id = universityId;
  Object.keys(where).forEach((key) => where[key] === undefined && delete where[key]);

  const [rows, assignments] = await Promise.all([
    prisma.field_training_evaluation_templates.findMany({
      where: universityId ? { university_id: universityId, ...(query.include_archived ? {} : { archived_at: null }) } : (query.include_archived ? {} : { archived_at: null }),
      orderBy: [{ university_id: 'asc' }, { is_default: 'desc' }, { version: 'desc' }],
    }),
    prisma.field_training_opportunities.findMany({
      where: universityId ? { university_id: universityId, evaluation_template_id: { not: null } } : { evaluation_template_id: { not: null } },
      select: { id: true, title: true, evaluation_template_id: true },
    }),
  ]);
  const byTemplate = new Map();
  for (const opp of assignments) {
    const list = byTemplate.get(opp.evaluation_template_id) || [];
    list.push({ id: opp.id, title: opp.title });
    byTemplate.set(opp.evaluation_template_id, list);
  }
  return {
    templates: rows.map((row) => mapTemplateRow(row, { opportunities: byTemplate.get(row.id) || [] })),
  };
}

async function uploadTemplate(user, body, file) {
  let universityId = body.university_id;
  if (body.opportunity_id) {
    const opportunity = await prisma.field_training_opportunities.findUnique({
      where: { id: body.opportunity_id },
      include: {
        field_training_opportunity_eligibility: {
          where: { is_active: true },
          select: { university_id: true },
          take: 1,
        },
      },
    });
    if (!opportunity) throw new ApiError(404, 'Opportunity not found');
    access.assertCanAssignOpportunityTemplate(user, opportunity);
    await ftAccess.assertManageOpportunityAccess(user, opportunity);
    universityId =
      opportunity.university_id ||
      opportunity.field_training_opportunity_eligibility?.[0]?.university_id ||
      user.universityId;
    if (!access.isSuperAdmin(user) && !access.isUniversityAdmin(user)) {
      body.is_default = false;
    }
  } else {
    universityId = access.assertCanManageUniversityTemplates(user, body.university_id).universityId || body.university_id;
  }
  if (!universityId) throw new ApiError(400, 'يرجى تحديد الجامعة', null, 'UNIVERSITY_REQUIRED');
  if (!file?.buffer) throw new ApiError(400, 'يرجى رفع ملف DOCX', null, 'FILE_REQUIRED');
  const uploadCheck = assertDocxUpload({
    originalName: file.originalname,
    mimeType: file.mimetype,
    size: file.size,
    buffer: file.buffer,
  });
  if (!uploadCheck.ok) {
    throw new ApiError(400, 'صيغة القالب غير صالحة. يُقبل DOCX فقط.', { errors: uploadCheck.errors }, 'INVALID_TEMPLATE_FILE');
  }
  const found = await extractDocxPlaceholders(file.buffer);
  let validation = validatePlaceholderSet(found);
  const labelForm = await detectUniversityLabelFormFromBuffer(file.buffer);
  if (labelForm && !validation.valid) {
    validation = { ...validation, valid: true, fillMode: 'label_form' };
  }
  const templatePreflight = labelForm
    ? await preflightEvaluationTemplate(file.buffer, {
        requireStamp: true,
        requireSignature: true,
      })
    : null;
  if (templatePreflight) {
    validation = {
      ...validation,
      valid: Boolean(validation.valid && templatePreflight.ok),
      fillMode: 'label_form',
      preflight: templatePreflight.inspection,
      issues: [
        ...(validation.issues || validation.errors || []),
        ...(templatePreflight.issues || []),
      ],
    };
  }
  const usable = Boolean(validation.valid);
  const stored = await filesService.storePrivateBuffer({
    buffer: file.buffer,
    originalName: file.originalname || 'evaluation-template.docx',
    mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    folder: STORAGE_FOLDER,
    user,
    relatedEntityType: 'field_training_evaluation_template',
    relatedEntityId: universityId,
  });

  const previousDefault = body.is_default
    ? await prisma.field_training_evaluation_templates.findFirst({
        where: { university_id: universityId, is_default: true, is_active: true, archived_at: null },
      })
    : null;
  const latest = await prisma.field_training_evaluation_templates.findFirst({
    where: { university_id: universityId },
    orderBy: { version: 'desc' },
    select: { version: true },
  });
  const version = body.replace_of ? undefined : (latest?.version || 0) + 1;

  const created = await prisma.$transaction(async (tx) => {
    if (body.is_default && previousDefault) {
      await tx.field_training_evaluation_templates.update({
        where: { id: previousDefault.id },
        data: { is_default: false, is_active: false, archived_at: new Date(), updated_at: new Date() },
      });
    }
    if (body.replace_of) {
      const prev = await tx.field_training_evaluation_templates.findUnique({ where: { id: body.replace_of } });
      if (!prev || String(prev.university_id) !== String(universityId)) {
        throw new ApiError(404, 'Template not found');
      }
      await tx.field_training_evaluation_templates.update({
        where: { id: prev.id },
        data: { is_active: false, is_default: false, archived_at: new Date(), updated_at: new Date() },
      });
    }
    return tx.field_training_evaluation_templates.create({
      data: {
        university_id: universityId,
        name: body.name || file.originalname || 'Evaluation template',
        description: body.description || null,
        original_file_id: stored.id,
        version: body.replace_of
          ? ((await tx.field_training_evaluation_templates.findUnique({ where: { id: body.replace_of } }))?.version || 0) + 1
          : version,
        is_active: usable,
        is_default: Boolean(body.is_default) && usable,
        validation_status: usable ? 'valid' : 'invalid',
        validation_json: validation,
        created_by_id: user.userId,
      },
    });
  });

  await audit(user, body.replace_of ? 'FT_EVAL_TEMPLATE_REPLACED' : 'FT_EVAL_TEMPLATE_UPLOADED', 'field_training_evaluation_template', created.id, {
    universityId,
    meta: { version: created.version, isDefault: created.is_default },
  });
  if (body.opportunity_id && created.id) {
    await prisma.field_training_opportunities.update({
      where: { id: body.opportunity_id },
      data: { evaluation_template_id: created.id, updated_at: new Date() },
    });
  }
  return { template: mapTemplateRow(created), validation };
}

async function setDefaultTemplate(user, templateId) {
  const row = await prisma.field_training_evaluation_templates.findUnique({ where: { id: templateId } });
  if (!row || row.archived_at) throw new ApiError(404, 'Template not found');
  access.assertCanManageUniversityTemplates(user, row.university_id);
  if (row.validation_status !== 'valid') {
    throw new ApiError(400, 'لا يمكن تعيين قالب غير صالح كافتراضي', null, 'TEMPLATE_VALIDATION_FAILED');
  }
  await prisma.$transaction([
    prisma.field_training_evaluation_templates.updateMany({
      where: { university_id: row.university_id, is_default: true, archived_at: null },
      data: { is_default: false, updated_at: new Date() },
    }),
    prisma.field_training_evaluation_templates.update({
      where: { id: templateId },
      data: { is_default: true, is_active: true, updated_at: new Date() },
    }),
  ]);
  await audit(user, 'FT_EVAL_TEMPLATE_DEFAULT_CHANGED', 'field_training_evaluation_template', templateId, {
    universityId: row.university_id,
  });
  return listTemplates(user, { university_id: row.university_id });
}

async function getOpportunityTemplateState(user, opportunityId) {
  try {
    const opportunity = await prisma.field_training_opportunities.findUnique({
      where: { id: opportunityId },
      include: {
        field_training_opportunity_eligibility: {
          where: { is_active: true },
          select: { university_id: true },
          take: 1,
        },
      },
    });
    if (!opportunity) throw new ApiError(404, 'Opportunity not found');
    await ftAccess.assertAdminOpportunityAccess(user, opportunity);
    const universityId = resolveOpportunityUniversityId(opportunity, user);
    const resolved = await resolveTemplate({ ...opportunity, university_id: universityId });
    const universityDefault = universityId
      ? await prisma.field_training_evaluation_templates.findFirst({
          where: { university_id: universityId, is_default: true, is_active: true, archived_at: null },
        })
      : null;
    return {
      opportunityId,
      universityDefault: mapTemplateRow(universityDefault),
      opportunityTemplate: mapTemplateRow(
        opportunity.evaluation_template_id
          ? await prisma.field_training_evaluation_templates.findUnique({ where: { id: opportunity.evaluation_template_id } })
          : null
      ),
      resolvedSource: resolved.source,
      resolvedTemplate: mapTemplateRow(resolved.template),
      resolvedUniversityId: universityId,
      missing: !resolved.template,
      code: !resolved.template ? TEMPLATE_MISSING_CODE : null,
    };
  } catch (err) {
    remapSchemaMismatch(err);
  }
}

async function assignOpportunityTemplate(user, opportunityId, templateId) {
  const opportunity = await prisma.field_training_opportunities.findUnique({
    where: { id: opportunityId },
    include: {
      field_training_opportunity_eligibility: {
        where: { is_active: true },
        select: { university_id: true },
        take: 1,
      },
    },
  });
  if (!opportunity) throw new ApiError(404, 'Opportunity not found');
  access.assertCanAssignOpportunityTemplate(user, opportunity);
  await ftAccess.assertManageOpportunityAccess(user, opportunity);
  const universityId = resolveOpportunityUniversityId(opportunity, user);
  if (!templateId) {
    await prisma.field_training_opportunities.update({
      where: { id: opportunityId },
      data: { evaluation_template_id: null, updated_at: new Date() },
    });
    await audit(user, 'FT_EVAL_OPPORTUNITY_OVERRIDE_CHANGED', 'field_training_opportunity', opportunityId, {
      universityId,
      opportunityId,
      meta: { templateId: null },
    });
    return getOpportunityTemplateState(user, opportunityId);
  }
  const template = await prisma.field_training_evaluation_templates.findUnique({ where: { id: templateId } });
  if (!template || template.archived_at) throw new ApiError(404, 'Template not found');
  if (
    universityId &&
    String(template.university_id) !== String(universityId) &&
    !access.isSuperAdmin(user)
  ) {
    throw new ApiError(403, access.MSG.crossUniversity, null, 'FIELD_TRAINING_UNIVERSITY_FORBIDDEN');
  }
  if (template.validation_status !== 'valid') {
    throw new ApiError(400, 'لا يمكن إسناد قالب غير صالح', null, 'TEMPLATE_VALIDATION_FAILED');
  }
  await prisma.field_training_opportunities.update({
    where: { id: opportunityId },
    data: { evaluation_template_id: templateId, updated_at: new Date() },
  });
  await audit(user, 'FT_EVAL_OPPORTUNITY_OVERRIDE_CHANGED', 'field_training_opportunity', opportunityId, {
    universityId,
    opportunityId,
    meta: { templateId },
  });
  return getOpportunityTemplateState(user, opportunityId);
}

async function previewTemplate(user, templateId) {
  const row = await prisma.field_training_evaluation_templates.findUnique({ where: { id: templateId } });
  if (!row) throw new ApiError(404, 'Template not found');
  access.assertCanManageUniversityTemplates(user, row.university_id);
  const { buffer } = await loadFileBuffer(row.original_file_id);
  const preflight = await preflightEvaluationTemplate(buffer, { requireStamp: true, requireSignature: true });
  if (!preflight.ok) {
    return {
      template: mapTemplateRow(row),
      previewMode: 'blocked',
      code: preflight.issues[0]?.code || 'TEMPLATE_VALIDATION_FAILED',
      preflight,
      pdfBase64: null,
      html: '',
    };
  }
  return {
    template: mapTemplateRow(row),
    previewMode: 'docx',
    preflight,
    pdfBase64: null,
    downloadAvailable: true,
    officialOutputFormat: 'docx',
    sourceTemplateFileId: row.original_file_id,
    pageCount: preflight.inspection.expectedPageCount || 2,
    html: '',
    messageAr: 'التقرير الرسمي هو ملف Word. استخدم تنزيل ملف Word.',
  };
}

async function downloadTemplateFile(user, templateId) {
  const row = await prisma.field_training_evaluation_templates.findUnique({ where: { id: templateId } });
  if (!row) throw new ApiError(404, 'Template not found');
  if (access.isInstructor(user) && !access.isUniversityAdmin(user) && !access.isSuperAdmin(user)) {
    const assigned = await prisma.field_training_opportunities.findFirst({
      where: { assigned_instructor_id: user.userId, evaluation_template_id: templateId },
      select: { id: true },
    });
    const uniDefault = row.is_default && user.universityId && String(row.university_id) === String(user.universityId);
    if (!assigned && !uniDefault) throw new ApiError(403, access.MSG.forbidden, null, 'FIELD_TRAINING_FORBIDDEN');
  } else {
    access.assertCanManageUniversityTemplates(user, row.university_id);
  }
  const { file, buffer } = await loadFileBuffer(row.original_file_id);
  return { buffer, filename: file.original_name || `${row.name}.docx`, mimeType: file.mime_type };
}

module.exports = {
  listTemplates,
  uploadTemplate,
  setDefaultTemplate,
  getOpportunityTemplateState,
  assignOpportunityTemplate,
  previewTemplate,
  downloadTemplateFile,
};