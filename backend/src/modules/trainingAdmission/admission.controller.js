'use strict';

const { success } = require('../../utils/apiResponse');
const publicConfig = require('./admission.publicConfig.service');
const applications = require('./admission.applications.service');
const campaigns = require('./admission.campaigns.service');
const groups = require('./admission.groups.service');
const v = require('./admission.validation');

const handle = (fn, status = 200) => async (req, res, next) => {
  try {
    return success(res, await fn(req), { status });
  } catch (err) {
    return next(err);
  }
};

const actor = (req) => req.user?.userId || req.user?.id;
const body = (req) => req.body || {};

module.exports = {
  getConfig: handle((req) => publicConfig.getPublicConfig(req.query.category || null)),
  submit: handle((req) => applications.submitApplication(body(req)), 201),
  track: handle((req) => applications.trackApplication({ referenceCode: body(req).referenceCode, token: body(req).token })),
  adminOverview: handle(() => applications.overviewMetrics()),
  adminListApplications: handle((req) => applications.listApplicationsAdmin(req.query)),
  adminGetApplication: handle((req) => applications.getApplicationAdmin(req.params.id)),
  adminTransition: handle((req) => {
    const { status, reason } = v.parse(v.transitionSchema, body(req));
    return applications.transitionApplication(req.params.id, status, { actorUserId: actor(req), reason });
  }),
  adminListCampaigns: handle((req) => campaigns.listCampaigns({ status: req.query.status })),
  adminUpsertCampaign: handle((req) => campaigns.upsertCampaign(body(req), actor(req))),
  adminListPathways: handle(() => campaigns.listPathways()),
  adminUpsertPathway: handle((req) => campaigns.upsertPathway(body(req))),
  adminListSchools: handle(() => campaigns.listSchools()),
  adminUpsertSchool: handle((req) => campaigns.upsertSchool(body(req))),
  adminListGroups: handle((req) => groups.listGroups(req.query)),
  adminUpsertGroup: handle((req) => groups.upsertGroup(body(req))),
  adminListRooms: handle(() => groups.listRooms()),
  adminUpsertRoom: handle((req) => groups.upsertRoom(body(req))),
  adminListTrainers: handle(() => groups.listTrainers()),
  adminUpsertTrainer: handle((req) => groups.upsertTrainer(body(req))),
  adminListSessions: handle(() => groups.listSessions()),
  adminCreateSession: handle((req) => groups.createSession(body(req)), 201),
  adminCancelSession: handle((req) => groups.cancelSession(req.params.id)),
  adminSchedulePreview: handle((req) => groups.runSchedulingPreview(body(req))),
  adminScheduleCommit: handle((req) => groups.commitDistribution(body(req), actor(req))),
  adminWaitlist: handle((req) => {
    const reason = typeof body(req).reason === 'string' ? body(req).reason.slice(0, 1000) : null;
    return groups.placeOnWaitlist(req.params.id, reason, actor(req));
  }),
  studentMine: handle((req) => applications.listMineForUser({ userId: actor(req) })),
  studentConfirmSchedule: handle((req) =>
    applications.confirmProposedSchedule(req.params.id, { actorUserId: actor(req), accept: body(req).accept !== false })
  ),
};
