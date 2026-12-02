'use strict';

const express = require('express');
const { authenticate } = require('../../middlewares/auth.middleware');
const { authorizeRoles } = require('../../middlewares/authorization.middleware');
const ctrl = require('./trainingAchievements.controller');

const router = express.Router();
const globalOnly = authorizeRoles('super_admin');

router.get('/platform-snapshot', authenticate, globalOnly, ctrl.adminPlatformSnapshot);
router.get('/historical', authenticate, globalOnly, ctrl.adminListHistorical);
router.put('/historical', authenticate, globalOnly, ctrl.adminUpsertHistorical);
router.post('/historical/import', authenticate, globalOnly, ctrl.adminImportHistorical);
router.patch('/historical/:id/verification', authenticate, globalOnly, ctrl.adminVerifyHistorical);

module.exports = router;