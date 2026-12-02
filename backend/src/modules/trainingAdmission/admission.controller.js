'use strict';

const { success } = require('../../utils/apiResponse');
const publicConfig = require('./admission.publicConfig.service');
const applications = require('./admission.applications.service');
const campaigns = require('./admission.campaigns.service');
const groups = require('./admission.groups.service');

async function getConfig(req, res, next) {
  try {
    const data = await publicConfig.getPublicConfig(req.query.category || null);
    return success(res, data);
  } catch (err) {
    return next(err);
  }
}

async function submit(req, res, next) {
  try {
    const data = await applications.submitApplication(req.body || {});
    return success(res, data, { status: 201 });
  } catch (err) {
    return next(err);
  }
}

async function track(req, res, next) {
  try {
    const data = await applications.trackApplication({
      referenceCode: req.body?.referenceCode || req.query.referenceCode,
      token: req.body?.token || req.query.token,
      email: req.body?.email || req.query.email,
    });
    return success(res, data);
  } catch (err) {
    return next(err);
  }
}

async function adminOverview(_req, res, next) {
  try {
    return success(res, await applications.overviewMetrics());
  } catch (err) {
    return next(err);
  }
}

async function adminListApplications(req, res, next) {
  try {
    return success(res, await applications.listApplicationsAdmin(req.query));
  } catch (err) {
    return next(err);
  }
}

async function adminGetApplication(req, res, next) {
  try {
    return success(res, await applications.getApplicationAdmin(req.params.id));
  } catch (err) {
    return next(err);
  }
}

async function adminTransition(req, res, next) {
  try {
    const data = await applications.transitionApplication(req.params.id, req.body?.status, {
      actorUserId: req.user?.userId || req.user?.id,
      reason: req.body?.reason,
    });
    return success(res, data);
  } catch (err) {
    return next(err);
  }
}

async function adminListCampaigns(req, res, next) {
  try {
    return success(res, await campaigns.listCampaigns(req.query));
  } catch (err) {
    return next(err);
  }
}

async function adminUpsertCampaign(req, res, next) {
  try {
    return success(res, await campaigns.upsertCampaign(req.body || {}, req.user?.userId || req.user?.id));
  } catch (err) {
    return next(err);
  }
}

async function adminListGroups(req, res, next) {
  try {
    return success(res, await groups.listGroups(req.query));
  } catch (err) {
    return next(err);
  }
}

async function adminUpsertGroup(req, res, next) {
  try {
    return success(res, await groups.upsertGroup(req.body || {}));
  } catch (err) {
    return next(err);
  }
}

async function adminListRooms(_req, res, next) {
  try {
    return success(res, await groups.listRooms());
  } catch (err) {
    return next(err);
  }
}

async function adminUpsertRoom(req, res, next) {
  try {
    return success(res, await groups.upsertRoom(req.body || {}));
  } catch (err) {
    return next(err);
  }
}

async function adminSchedulePreview(req, res, next) {
  try {
    return success(res, await groups.runSchedulingPreview(req.body || {}));
  } catch (err) {
    return next(err);
  }
}

async function adminScheduleCommit(req, res, next) {
  try {
    return success(
      res,
      await groups.commitDistribution({
        ...(req.body || {}),
        actorUserId: req.user?.userId || req.user?.id,
      })
    );
  } catch (err) {
    return next(err);
  }
}

async function adminWaitlist(req, res, next) {
  try {
    return success(
      res,
      await groups.placeOnWaitlist(req.params.id, req.body?.reason, req.user?.userId || req.user?.id)
    );
  } catch (err) {
    return next(err);
  }
}

async function studentMine(req, res, next) {
  try {
    const data = await applications.listMineForUser({
      userId: req.user?.userId || req.user?.id,
      email: req.user?.email,
    });
    return success(res, data);
  } catch (err) {
    return next(err);
  }
}

async function studentConfirmSchedule(req, res, next) {
  try {
    const data = await applications.confirmProposedSchedule(req.params.id, {
      actorUserId: req.user?.userId || req.user?.id,
      accept: req.body?.accept !== false,
    });
    return success(res, data);
  } catch (err) {
    return next(err);
  }
}

module.exports = {
  getConfig,
  submit,
  track,
  adminOverview,
  adminListApplications,
  adminGetApplication,
  adminTransition,
  adminListCampaigns,
  adminUpsertCampaign,
  adminListGroups,
  adminUpsertGroup,
  adminListRooms,
  adminUpsertRoom,
  adminSchedulePreview,
  adminScheduleCommit,
  adminWaitlist,
  studentMine,
  studentConfirmSchedule,
};
