'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');
const v = require('./admission.validation');

async function listCampaigns({ status, publicOnly } = {}) {
  if (status && !v.CAMPAIGN_STATUS.includes(status)) throw new ApiError(400, 'Invalid campaign status');
  return prisma.admission_campaigns.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(publicOnly ? { status: 'published', public_visible: true } : {}),
    },
    include: {
      pathways: { where: { is_active: true }, orderBy: { display_order: 'asc' } },
    },
    orderBy: { created_at: 'desc' },
  });
}

async function getCampaign(id) {
  const row = await prisma.admission_campaigns.findUnique({
    where: { id: v.parseId(id) },
    include: { pathways: { orderBy: { display_order: 'asc' } } },
  });
  if (!row) throw new ApiError(404, 'Campaign not found');
  return row;
}

async function upsertCampaign(body, actorUserId) {
  const { id, settings_json: settings, ...input } = v.parse(v.campaignSchema, body);
  if (input.opens_at && input.closes_at && input.closes_at <= input.opens_at) {
    throw new ApiError(400, 'Closing date must be after the opening date');
  }
  if (input.training_starts_on && input.training_ends_on && input.training_ends_on < input.training_starts_on) {
    throw new ApiError(400, 'Training end date must be after the start date');
  }
  const data = { ...input, ...(settings ? { settings_json: settings } : {}), updated_at: new Date() };
  if (id) return prisma.admission_campaigns.update({ where: { id }, data });
  return prisma.admission_campaigns.create({ data: { ...data, created_by_id: actorUserId || null } });
}

function isCampaignOpen(c, now = Date.now()) {
  if (c.status !== 'published' || !c.public_visible) return false;
  if (c.opens_at && now < new Date(c.opens_at).getTime()) return false;
  if (c.closes_at && now > new Date(c.closes_at).getTime()) return false;
  return true;
}

async function assertCampaignOpen(campaignId) {
  const c = await getCampaign(campaignId);
  if (!isCampaignOpen(c)) {
    throw new ApiError(400, 'Campaign is not open for applications', null, 'ADMISSION_CAMPAIGN_CLOSED');
  }
  return c;
}

async function listPathways() {
  return prisma.admission_pathways.findMany({ orderBy: [{ display_order: 'asc' }, { name_ar: 'asc' }] });
}

async function upsertPathway(body) {
  const input = v.parse(v.pathwaySchema, body);
  const data = {
    campaign_id: input.campaignId,
    code: input.code,
    name_ar: input.nameAr,
    name_en: input.nameEn,
    categories: input.categories,
    delivery_modes: input.deliveryModes,
    is_active: input.isActive,
    updated_at: new Date(),
  };
  if (input.id) return prisma.admission_pathways.update({ where: { id: input.id }, data });
  return prisma.admission_pathways.create({ data: { ...data, required_trainer_tags: [] } });
}

async function listSchools() {
  return prisma.admission_schools.findMany({ orderBy: { name_ar: 'asc' } });
}

async function upsertSchool(body) {
  const input = v.parse(v.schoolSchema, body);
  const data = {
    name_ar: input.nameAr,
    name_en: input.nameEn,
    governorate: input.governorate,
    supports_btec_it: input.supportsBtecIt,
    supports_btec_biz: input.supportsBtecBiz,
    is_verified: input.isVerified,
    is_active: input.isActive,
    updated_at: new Date(),
  };
  if (input.id) return prisma.admission_schools.update({ where: { id: input.id }, data });
  return prisma.admission_schools.create({ data });
}

module.exports = {
  listCampaigns,
  getCampaign,
  upsertCampaign,
  isCampaignOpen,
  assertCampaignOpen,
  listPathways,
  upsertPathway,
  listSchools,
  upsertSchool,
};
