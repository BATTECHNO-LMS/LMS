'use strict';

const { success } = require('../../utils/apiResponse');
const { ApiError } = require('../../utils/apiError');
const trainingAchievementsService = require('./trainingAchievements.service');
const historicalAchievementsService = require('./historicalAchievements.service');
const { _resetTrainingAchievementsCache } = require('./trainingAchievements.service');

async function getPublic(req, res, next) {
  try {
    const year = req.query?.year;
    const data = await trainingAchievementsService.getTrainingAchievementsPublic({ year });
    return success(res, data);
  } catch (err) {
    return next(err);
  }
}

async function getUniversityPublic(req, res, next) {
  try {
    const data = await trainingAchievementsService.getUniversityAchievementPublic(req.params.universityId);
    if (!data) throw new ApiError(404, 'University achievement record not found');
    return success(res, data);
  } catch (err) {
    return next(err);
  }
}

async function adminListHistorical(_req, res, next) {
  try {
    const data = await historicalAchievementsService.listAdminHistorical();
    return success(res, data);
  } catch (err) {
    return next(err);
  }
}

async function adminUpsertHistorical(req, res, next) {
  try {
    const data = await historicalAchievementsService.upsertHistorical(
      req.body || {},
      req.user?.userId || req.user?.id
    );
    _resetTrainingAchievementsCache();
    return success(res, data);
  } catch (err) {
    return next(err);
  }
}

async function adminVerifyHistorical(req, res, next) {
  try {
    const data = await historicalAchievementsService.setHistoricalVerification(
      req.params.id,
      req.body || {},
      req.user?.userId || req.user?.id
    );
    _resetTrainingAchievementsCache();
    return success(res, data);
  } catch (err) {
    return next(err);
  }
}

async function adminImportHistorical(req, res, next) {
  try {
    const rows = req.body?.rows || req.body;
    const data = await historicalAchievementsService.importHistoricalBatch(
      rows,
      req.user?.userId || req.user?.id
    );
    _resetTrainingAchievementsCache();
    return success(res, { imported: data.length, records: data });
  } catch (err) {
    return next(err);
  }
}

async function adminPlatformSnapshot(_req, res, next) {
  try {
    const data = await trainingAchievementsService.getTrainingAchievementsPublic();
    return success(res, {
      platform: data.platform,
      universities: data.universities,
      btec: data.btec,
      note: 'Platform statistics are calculated automatically and are not editable.',
    });
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getPublic,
  getUniversityPublic,
  adminListHistorical,
  adminUpsertHistorical,
  adminVerifyHistorical,
  adminImportHistorical,
  adminPlatformSnapshot,
};
