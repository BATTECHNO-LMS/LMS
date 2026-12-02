'use strict';

const { success } = require('../../utils/apiResponse');
const homepageCmsService = require('./homepageCms.service');

async function getPublished(_req, res, next) {
  try {
    const data = await homepageCmsService.getPublishedHomepageCms();
    return success(res, data);
  } catch (err) {
    return next(err);
  }
}

async function getAdmin(_req, res, next) {
  try {
    const data = await homepageCmsService.getHomepageCmsAdmin();
    return success(res, data);
  } catch (err) {
    return next(err);
  }
}

async function saveDraft(req, res, next) {
  try {
    const data = await homepageCmsService.saveHomepageCmsDraft(
      req.body || {},
      req.user?.userId || req.user?.id
    );
    return success(res, data);
  } catch (err) {
    return next(err);
  }
}

async function publish(req, res, next) {
  try {
    const data = await homepageCmsService.publishHomepageCms(req.user?.userId || req.user?.id);
    return success(res, data);
  } catch (err) {
    return next(err);
  }
}

module.exports = { getPublished, getAdmin, saveDraft, publish };
