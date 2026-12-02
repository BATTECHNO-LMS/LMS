'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const { recordAudit } = require('../../utils/auditRecorder');
const { getProvider } = require('../../shared/storage/storageProvider');
const {
  MUTAH_OFFICIAL_TEMPLATE_V11_NOT_AVAILABLE,
  MUTAH_REQUIRED_TEMPLATE_VERSION,
} = require('./fieldTrainingEvaluation.constants');
const {
  resolveEvaluationTemplate,
  assertMutahOfficialTemplateV11,
  isMutahUniversity,
} = require('./fieldTrainingEvaluation.resolve');
const { mapPolicyRow } = require('./fieldTrainingEvaluation.service.helpers');

const mutahUniversityCache = new Map();

async function findUsableTemplate({ opportunity, universityId }) {
  const resolved = await resolveTemplate({ ...opportunity, university_id: universityId });
  const isMutah = await universityIsMutah(universityId);
  return throwIfMutahTemplateNotV11(isMutah, resolved.template);
}

async function getActivePolicy(universityId) {
  if (!universityId) return mapPolicyRow(null);
  const row = await prisma.field_training_evaluation_policies.findFirst({
    where: { university_id: universityId, is_active: true, archived_at: null },
  });
  return mapPolicyRow(row);
}

async function resolveTemplate(opportunity) {
  let assigned = null;
  if (opportunity?.evaluation_template_id) {
    assigned = await prisma.field_training_evaluation_templates.findUnique({
      where: { id: opportunity.evaluation_template_id },
    });
  }
  const universityId = opportunity?.university_id;
  const universityDefault = universityId
    ? await prisma.field_training_evaluation_templates.findFirst({
        where: {
          university_id: universityId,
          is_default: true,
          is_active: true,
          archived_at: null,
        },
      })
    : null;
  const resolved = resolveEvaluationTemplate({
    opportunity,
    assignedTemplate: assigned,
    universityDefault,
  });
  if (resolved.source === 'assigned_template_unavailable' && universityDefault && universityId) {
    const isMutah = await universityIsMutah(universityId);
    if (isMutah && Number(universityDefault.version) === Number(MUTAH_REQUIRED_TEMPLATE_VERSION)) {
      return { template: universityDefault, source: 'university_default' };
    }
  }
  return resolved;
}

async function universityIsMutah(universityId) {
  if (!universityId) return false;
  if (mutahUniversityCache.has(universityId)) return mutahUniversityCache.get(universityId);
  const uni = await prisma.universities.findUnique({
    where: { id: universityId },
    select: {
      name: true,
      name_en: true,
      website: true,
      university_email_domains: { select: { domain: true }, take: 1 },
    },
  });
  const flagged = isMutahUniversity({
    name: uni?.name,
    name_en: uni?.name_en,
    website: uni?.website,
    domain: uni?.university_email_domains?.[0]?.domain,
  });
  mutahUniversityCache.set(universityId, flagged);
  return flagged;
}

function throwIfMutahTemplateNotV11(isMutah, template) {
  const check = assertMutahOfficialTemplateV11({ isMutah, template });
  if (check.ok) return template;
  throw new ApiError(
    409,
    'قالب تقييم مؤتة الرسمي (الإصدار 11) غير متوفر. لا يمكن إصدار التقرير من قالب بديل.',
    { requiredVersion: 11, actualVersion: template?.version || null },
    MUTAH_OFFICIAL_TEMPLATE_V11_NOT_AVAILABLE
  );
}

async function loadFileBuffer(fileId) {
  const file = await prisma.files.findFirst({
    where: { id: fileId, deleted_at: null },
  });
  if (!file) throw new ApiError(404, 'File not found', null, 'FILE_NOT_FOUND');
  const provider = getProvider();
  return { file, buffer: await provider.getObjectBuffer(file.storage_key) };
}

function audit(user, actionType, entityType, entityId, extra = {}) {
  return recordAudit({
    userId: user?.userId || null,
    universityId: extra.universityId || user?.universityId || null,
    actionType,
    entityType,
    entityId: entityId || null,
    newValues: {
      role: user?.role || (Array.isArray(user?.roles) ? user.roles[0] : null),
      opportunityId: extra.opportunityId || null,
      studentId: extra.studentId || null,
      ...extra.meta,
    },
  });
}

module.exports = {
  findUsableTemplate,
  getActivePolicy,
  resolveTemplate,
  universityIsMutah,
  throwIfMutahTemplateNotV11,
  loadFileBuffer,
  audit,
};