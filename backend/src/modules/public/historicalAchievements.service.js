'use strict';

/**
 * Verified historical training achievements (pre-EPROJECTO / approved imports).
 * Stored in system_settings — no production migration in this pass.
 * Evidence + admin notes never leave admin APIs.
 */

const { randomUUID } = require('crypto');
const { prisma } = require('../../config/db');
const { ApiError } = require('../../utils/apiError');

const SETTING_KEY = 'homepage_historical_achievements_v1';

function emptyStore() {
  return { version: 1, records: [], audit: [] };
}

async function readStore() {
  const row = await prisma.system_settings.findUnique({
    where: { setting_key: SETTING_KEY },
    select: { setting_value: true },
  });
  if (!row?.setting_value || typeof row.setting_value !== 'object') return emptyStore();
  const value = row.setting_value;
  return {
    version: 1,
    records: Array.isArray(value.records) ? value.records : [],
    audit: Array.isArray(value.audit) ? value.audit : [],
  };
}

async function writeStore(store) {
  await prisma.system_settings.upsert({
    where: { setting_key: SETTING_KEY },
    create: { setting_key: SETTING_KEY, setting_value: store },
    update: { setting_value: store, updated_at: new Date() },
  });
}

function appendAudit(store, action, actorUserId, recordId, detail) {
  store.audit = [
    {
      id: randomUUID(),
      at: new Date().toISOString(),
      action,
      actorUserId: actorUserId || null,
      recordId: recordId || null,
      detail: detail || null,
    },
    ...(store.audit || []),
  ].slice(0, 500);
}

function publicizeRecord(rec) {
  return {
    id: rec.id,
    institutionNameAr: rec.institutionNameAr,
    institutionNameEn: rec.institutionNameEn,
    institutionType: rec.institutionType,
    universityId: rec.universityId || null,
    year: rec.year,
    programNameAr: rec.programNameAr,
    programNameEn: rec.programNameEn,
    specializationAr: rec.specializationAr || null,
    specializationEn: rec.specializationEn || null,
    category: rec.category,
    trainees: Number(rec.trainees || 0),
    completedTrainees: Number(rec.completedTrainees || 0),
    lettersIssued: Number(rec.lettersIssued || 0),
    completedHours: Number(rec.completedHours || 0),
    practicalProjects: rec.practicalProjects != null ? Number(rec.practicalProjects) : null,
    excludePlatformOverlap: Boolean(rec.excludePlatformOverlap),
    countingScope: rec.countingScope || 'historical_aggregate',
    sourceLabelAr: rec.sourceLabelAr || null,
    sourceLabelEn: rec.sourceLabelEn || null,
  };
}

async function listPublishedHistorical() {
  const store = await readStore();
  return store.records
    .filter((r) => r.verificationStatus === 'verified' && r.publicationApproved === true)
    .map(publicizeRecord);
}

async function listAdminHistorical() {
  return readStore();
}

function normalizeRecord(input, existing) {
  const category = String(input.category || existing?.category || 'field_training');
  const allowed = new Set([
    'field_training',
    'btec_it',
    'btec_business',
    'professional',
    'other',
  ]);
  if (!allowed.has(category)) {
    throw new ApiError(400, 'Invalid training category');
  }
  return {
    ...(existing || {}),
    institutionNameAr: String(input.institutionNameAr || existing?.institutionNameAr || '').trim(),
    institutionNameEn: String(input.institutionNameEn || existing?.institutionNameEn || '').trim(),
    institutionType: input.institutionType === 'institution' ? 'institution' : 'university',
    universityId: input.universityId || existing?.universityId || null,
    year: Number(input.year || existing?.year),
    programNameAr: String(input.programNameAr || existing?.programNameAr || '').trim(),
    programNameEn: String(input.programNameEn || existing?.programNameEn || '').trim(),
    specializationAr: input.specializationAr ?? existing?.specializationAr ?? null,
    specializationEn: input.specializationEn ?? existing?.specializationEn ?? null,
    category,
    trainees: Math.max(0, Number(input.trainees ?? existing?.trainees ?? 0)),
    completedTrainees: Math.max(0, Number(input.completedTrainees ?? existing?.completedTrainees ?? 0)),
    lettersIssued: Math.max(0, Number(input.lettersIssued ?? existing?.lettersIssued ?? 0)),
    completedHours: Math.max(0, Number(input.completedHours ?? existing?.completedHours ?? 0)),
    practicalProjects:
      input.practicalProjects == null && existing?.practicalProjects == null
        ? null
        : Math.max(0, Number(input.practicalProjects ?? existing?.practicalProjects ?? 0)),
    excludePlatformOverlap: Boolean(
      input.excludePlatformOverlap ?? existing?.excludePlatformOverlap ?? false
    ),
    countingScope: String(input.countingScope || existing?.countingScope || 'historical_aggregate'),
    sourceLabelAr: input.sourceLabelAr ?? existing?.sourceLabelAr ?? null,
    sourceLabelEn: input.sourceLabelEn ?? existing?.sourceLabelEn ?? null,
    evidenceNotePrivate: input.evidenceNotePrivate ?? existing?.evidenceNotePrivate ?? null,
    adminNotesPrivate: input.adminNotesPrivate ?? existing?.adminNotesPrivate ?? null,
    verificationStatus: existing?.verificationStatus || 'pending',
    publicationApproved: Boolean(existing?.publicationApproved),
  };
}

async function upsertHistorical(input, actorUserId) {
  const store = await readStore();
  const id = input.id || randomUUID();
  const idx = store.records.findIndex((r) => r.id === id);
  const existing = idx >= 0 ? store.records[idx] : null;
  const next = {
    ...normalizeRecord(input, existing),
    id,
    updatedAt: new Date().toISOString(),
    updatedBy: actorUserId || null,
    createdAt: existing?.createdAt || new Date().toISOString(),
    createdBy: existing?.createdBy || actorUserId || null,
  };
  if (!next.institutionNameAr || !next.institutionNameEn || !next.year || !next.programNameAr) {
    throw new ApiError(400, 'Missing required historical achievement fields');
  }
  // Editing resets publication until re-approved (unless already only verifying).
  if (existing && existing.publicationApproved) {
    next.publicationApproved = false;
    next.verificationStatus = next.verificationStatus === 'verified' ? 'verified' : 'pending';
  }
  if (idx >= 0) store.records[idx] = next;
  else store.records.push(next);
  appendAudit(store, existing ? 'update' : 'create', actorUserId, id, null);
  await writeStore(store);
  return next;
}

async function setHistoricalVerification(id, { verificationStatus, publicationApproved }, actorUserId) {
  const store = await readStore();
  const idx = store.records.findIndex((r) => r.id === id);
  if (idx < 0) throw new ApiError(404, 'Historical record not found');
  const rec = store.records[idx];
  if (verificationStatus) {
    if (!['pending', 'verified', 'rejected'].includes(verificationStatus)) {
      throw new ApiError(400, 'Invalid verification status');
    }
    rec.verificationStatus = verificationStatus;
  }
  if (typeof publicationApproved === 'boolean') {
    if (publicationApproved && rec.verificationStatus !== 'verified') {
      throw new ApiError(400, 'Only verified records may be published');
    }
    rec.publicationApproved = publicationApproved;
  }
  rec.updatedAt = new Date().toISOString();
  rec.updatedBy = actorUserId || null;
  store.records[idx] = rec;
  appendAudit(store, 'verify_publish', actorUserId, id, {
    verificationStatus: rec.verificationStatus,
    publicationApproved: rec.publicationApproved,
  });
  await writeStore(store);
  return rec;
}

async function importHistoricalBatch(rows, actorUserId) {
  if (!Array.isArray(rows) || !rows.length) throw new ApiError(400, 'No rows to import');
  if (rows.length > 200) throw new ApiError(400, 'Import limited to 200 rows');
  const created = [];
  for (const row of rows) {
    const rec = await upsertHistorical({ ...row, id: undefined }, actorUserId);
    created.push(rec);
  }
  return created;
}

function summarizeHistorical(published) {
  const byCategory = {};
  for (const rec of published) {
    const key = rec.category || 'other';
    if (!byCategory[key]) {
      byCategory[key] = {
        category: key,
        trainees: 0,
        completedTrainees: 0,
        lettersIssued: 0,
        completedHours: 0,
        practicalProjects: 0,
        records: 0,
      };
    }
    byCategory[key].trainees += rec.trainees;
    byCategory[key].completedTrainees += rec.completedTrainees;
    byCategory[key].lettersIssued += rec.lettersIssued;
    byCategory[key].completedHours += rec.completedHours;
    byCategory[key].practicalProjects += Number(rec.practicalProjects || 0);
    byCategory[key].records += 1;
  }
  return {
    records: published,
    byCategory: Object.values(byCategory),
    totals: Object.values(byCategory).reduce(
      (acc, c) => ({
        trainees: acc.trainees + c.trainees,
        completedTrainees: acc.completedTrainees + c.completedTrainees,
        lettersIssued: acc.lettersIssued + c.lettersIssued,
        completedHours: acc.completedHours + c.completedHours,
      }),
      { trainees: 0, completedTrainees: 0, lettersIssued: 0, completedHours: 0 }
    ),
  };
}

module.exports = {
  SETTING_KEY,
  listPublishedHistorical,
  listAdminHistorical,
  upsertHistorical,
  setHistoricalVerification,
  importHistoricalBatch,
  summarizeHistorical,
  publicizeRecord,
};
