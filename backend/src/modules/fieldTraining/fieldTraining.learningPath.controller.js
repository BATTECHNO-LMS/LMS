'use strict';

const { success } = require('../../utils/apiResponse');
const repo = require('./fieldTraining.repository');
const { assertManageOpportunityAccess } = require('./fieldTraining.access');
const learningPath = require('./fieldTraining.learningPath.service');

async function loadManagedOpportunity(req) {
  const opp = await repo.findById(req.validated.params.id);
  if (!opp) {
    const err = new Error('Opportunity not found');
    err.statusCode = 404;
    throw err;
  }
  await assertManageOpportunityAccess(req.user, opp);
  return opp;
}

async function getPath(req, res, next) {
  try {
    await loadManagedOpportunity(req);
    const data = await learningPath.getLearningPath(req.validated.params.id);
    return success(res, data, { message: 'Learning path retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function savePath(req, res, next) {
  try {
    await loadManagedOpportunity(req);
    const data = await learningPath.saveLearningPath(req.validated.params.id, req.body || {}, req.user);
    return success(res, data, { message: 'Learning path saved' });
  } catch (e) {
    return next(e);
  }
}

async function validatePath(req, res, next) {
  try {
    await loadManagedOpportunity(req);
    const current = await learningPath.getLearningPath(req.validated.params.id);
    return success(res, current.validation, { message: 'Learning path validation retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function publishPath(req, res, next) {
  try {
    await loadManagedOpportunity(req);
    const data = await learningPath.publishLearningPath(req.validated.params.id, req.body || {}, req.user);
    return success(res, data, { message: 'Learning path published' });
  } catch (e) {
    return next(e);
  }
}

async function unpublishPath(req, res, next) {
  try {
    await loadManagedOpportunity(req);
    const data = await learningPath.unpublishLearningPath(req.validated.params.id, req.body || {}, req.user);
    return success(res, data, { message: 'Learning path unpublished' });
  } catch (e) {
    return next(e);
  }
}

async function releaseItem(req, res, next) {
  try {
    await loadManagedOpportunity(req);
    const data = await learningPath.releasePathItem(req.validated.params.id, req.body || {}, req.user);
    return success(res, data, { message: 'Learning path item released' });
  } catch (e) {
    return next(e);
  }
}

async function createOverride(req, res, next) {
  try {
    await loadManagedOpportunity(req);
    const data = await learningPath.createOverride(req.validated.params.id, req.body || {}, req.user);
    return success(res, data, { message: 'Learning path override recorded' });
  } catch (e) {
    return next(e);
  }
}

async function report(req, res, next) {
  try {
    await loadManagedOpportunity(req);
    const data = await learningPath.progressionReport(req.validated.params.id);
    return success(res, data, { message: 'Learning path progression report retrieved' });
  } catch (e) {
    return next(e);
  }
}

module.exports = {
  getPath,
  savePath,
  validatePath,
  publishPath,
  unpublishPath,
  releaseItem,
  createOverride,
  report,
};
