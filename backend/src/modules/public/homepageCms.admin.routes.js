'use strict';

const express = require('express');
const { authenticate } = require('../../middlewares/auth.middleware');
const { authorizeRoles } = require('../../middlewares/authorization.middleware');
const ctrl = require('./homepageCms.controller');

/** Global public homepage CMS — super_admin only. */
const router = express.Router();
const globalOnly = authorizeRoles('super_admin');

router.get('/', authenticate, globalOnly, ctrl.getAdmin);
router.put('/draft', authenticate, globalOnly, ctrl.saveDraft);
router.post('/publish', authenticate, globalOnly, ctrl.publish);

module.exports = router;