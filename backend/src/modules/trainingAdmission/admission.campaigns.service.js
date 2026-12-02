'use strict';

const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');

async function listCampaigns({ status, publicOnly } = {}) {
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
    where: { id },
    include: { pathways: { orderBy: { display_order: 'asc' } } },
  });
  if (!row) throw new ApiError(404, 'Campaign not found');
  return row;
}

async function upsertCampaign(body, actorUserId) {
  const data = {
    code: String(body.code || '').trim(),
    name_ar: String(body.name_ar || '').trim(),
    name_en: String(body.name_en || '').trim(),
    description_ar: body.description_ar || null,
    description_en: body.description_en || null,
    status: body.status || 'draft',
    opens_at: body.opens_at ? new Date(body.opens_at) : null,
    closes_at: body.closes_at ? new Date(body.closes_at) : null,
    training_starts_on: body.training_starts_on ? new Date(body.training_starts_on) : null,
    training_ends_on: body.training_ends_on ? new Date(body.training_ends_on) : null,
    categories: body.categories || ['UNIVERSITY_FT'],
    delivery_modes: body.delivery_modes || ['FACE_TO_FACE'],
    capacity_limit: body.capacity_limit ?? null,
    public_visible: Boolean(body.public_visible),
    settings_json: body.settings_json || null,
    updated_at: new Date(),
  };
  if (!data.code || !data.name_ar || !data.name_en) {
    throw new ApiError(400, 'Campaign code and names are required');
  }
  if (body.id) {
    return prisma.admission_campaigns.update({ where: { id: body.id }, data });
  }
  return prisma.admission_campaigns.create({
    data: { ...data, created_by_id: actorUserId || null },
  });
}

async function assertCampaignOpen(campaignId) {
  const c = await getCampaign(campaignId);
  if (c.status !== 'published' || !c.public_visible) {
    throw new ApiError(400, 'Campaign is not open for applications', null, 'ADMISSION_CAMPAIGN_CLOSED');
  }
  const now = Date.now();
  if (c.opens_at && now < new Date(c.opens_at).getTime()) {
    throw new ApiError(400, 'Campaign has not opened yet', null, 'ADMISSION_CAMPAIGN_CLOSED');
  }
  if (c.closes_at && now > new Date(c.closes_at).getTime()) {
    throw new ApiError(400, 'Campaign is closed', null, 'ADMISSION_CAMPAIGN_CLOSED');
  }
  return c;
}

module.exports = {
  listCampaigns,
  getCampaign,
  upsertCampaign,
  assertCampaignOpen,
};
