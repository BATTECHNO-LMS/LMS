'use strict';

const { success } = require('../../utils/apiResponse');
const service = require('./fieldTraining.careerPortfolio.service');

function wrap(fn) {
  return async (req, res, next) => {
    try {
      return success(res, await fn(req), { message: 'Career portfolio request completed' });
    } catch (e) {
      return next(e);
    }
  };
}

async function downloadPdf(req, res, next) {
  try {
    const { buffer, filename } = await service.downloadOwnPdf(req.user.userId, req.query || {});
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Disposition', `attachment; filename*=UTF-8''${encodeURIComponent(filename)}`);
    return res.send(buffer);
  } catch (e) {
    return next(e);
  }
}

async function publicShare(req, res, next) {
  try {
    const data = await service.getPublicShare(req.params.token);
    res.setHeader('X-Robots-Tag', data.robots);
    res.setHeader('Cache-Control', 'no-store');
    return success(res, data, { message: 'Shared portfolio loaded' });
  } catch (e) {
    return next(e);
  }
}

module.exports = {
  own: wrap((req) => service.getOwnPortfolio(req.user.userId)),
  saveOwn: wrap((req) => service.saveOwnClaims(req.user.userId, req.body || {})),
  saveProject: wrap((req) => service.saveProject(req.user.userId, req.body || {}, req.params.projectId || null)),
  deleteProject: wrap((req) => service.deleteProject(req.user.userId, req.params.projectId)),
  configureShare: wrap((req) => service.configureShare(req.user.userId, req.body || {})),
  revokeShare: wrap((req) => service.revokeShare(req.user.userId)),
  previewShare: wrap((req) => service.previewShare(req.user.userId)),
  downloadPdf,
  publicShare,
  staffList: wrap((req) => service.listStaffPortfolios(req.user)),
  academicList: wrap((req) => service.listStaffPortfolios(req.user, { academic: true })),
  staffDetail: wrap((req) => service.getStaffPortfolio(req.params.studentId, req.user)),
  academicDetail: wrap((req) => service.getStaffPortfolio(req.params.studentId, req.user, { academic: true })),
  listRules: wrap(() => service.listReadinessRules()),
  saveRule: wrap((req) => service.saveReadinessRule(req.body || {}, req.user)),
};
