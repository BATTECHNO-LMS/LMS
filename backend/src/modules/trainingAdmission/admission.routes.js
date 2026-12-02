'use strict';

const express = require('express');
const rateLimit = require('express-rate-limit');
const { authenticate } = require('../../middlewares/auth.middleware');
const { authorizeRoles } = require('../../middlewares/authorization.middleware');
const ctrl = require('./admission.controller');

const publicRouter = express.Router();
const adminRouter = express.Router();
const studentRouter = express.Router();

const submitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
});

const trackLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 60,
  standardHeaders: true,
  legacyHeaders: false,
});

publicRouter.get('/config', ctrl.getConfig);
publicRouter.post('/applications', submitLimiter, ctrl.submit);
publicRouter.post('/applications/track', trackLimiter, ctrl.track);

const staff = authorizeRoles('super_admin', 'admin');

adminRouter.use(authenticate, staff);
adminRouter.get('/overview', ctrl.adminOverview);
adminRouter.get('/applications', ctrl.adminListApplications);
adminRouter.get('/applications/:id', ctrl.adminGetApplication);
adminRouter.post('/applications/:id/transition', ctrl.adminTransition);
adminRouter.post('/applications/:id/waitlist', ctrl.adminWaitlist);
adminRouter.get('/campaigns', ctrl.adminListCampaigns);
adminRouter.put('/campaigns', ctrl.adminUpsertCampaign);
adminRouter.get('/groups', ctrl.adminListGroups);
adminRouter.put('/groups', ctrl.adminUpsertGroup);
adminRouter.get('/rooms', ctrl.adminListRooms);
adminRouter.put('/rooms', ctrl.adminUpsertRoom);
adminRouter.post('/scheduling/preview', ctrl.adminSchedulePreview);
adminRouter.post('/scheduling/commit', ctrl.adminScheduleCommit);

studentRouter.use(authenticate);
studentRouter.get('/mine', ctrl.studentMine);
studentRouter.post('/applications/:id/confirm-schedule', ctrl.studentConfirmSchedule);

module.exports = {
  publicAdmissionRouter: publicRouter,
  adminAdmissionRouter: adminRouter,
  studentAdmissionRouter: studentRouter,
};
