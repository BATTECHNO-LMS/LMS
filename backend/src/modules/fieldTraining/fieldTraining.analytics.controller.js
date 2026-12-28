'use strict';

const { success } = require('../../utils/apiResponse');
const analytics = require('./fieldTraining.analytics.service');

async function getAnalytics(req, res, next) {
  try {
    return success(res, await analytics.getAnalytics(req.user, req.query || {}), { message: 'Task analytics retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function evaluateWarnings(req, res, next) {
  try {
    return success(res, await analytics.evaluateWarnings(req.user, req.query || req.body || {}), {
      message: 'Task warnings evaluated',
    });
  } catch (e) {
    return next(e);
  }
}

async function listWarnings(req, res, next) {
  try {
    return success(res, await analytics.listWarnings(req.user, req.query || {}), { message: 'Task warnings retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function acknowledge(req, res, next) {
  try {
    return success(res, await analytics.acknowledgeWarning(req.params.warningId, req.user, req.body?.note), {
      message: 'Warning acknowledged',
    });
  } catch (e) {
    return next(e);
  }
}

async function addNote(req, res, next) {
  try {
    return success(res, await analytics.addSupportNote(req.params.warningId, req.user, req.body?.note), {
      message: 'Support note added',
    });
  } catch (e) {
    return next(e);
  }
}

async function assignFollowUp(req, res, next) {
  try {
    return success(res, await analytics.assignFollowUp(req.params.warningId, req.user, req.body || {}), {
      message: 'Follow-up assigned',
    });
  } catch (e) {
    return next(e);
  }
}

async function contactStudent(req, res, next) {
  try {
    return success(res, await analytics.contactStudent(req.params.warningId, req.user, req.body?.note), {
      message: 'Student contact recorded',
    });
  } catch (e) {
    return next(e);
  }
}

async function resolveWarning(req, res, next) {
  try {
    return success(res, await analytics.resolveWarning(req.params.warningId, req.user, req.body?.note), {
      message: 'Warning resolved',
    });
  } catch (e) {
    return next(e);
  }
}

async function reopenWarning(req, res, next) {
  try {
    return success(res, await analytics.reopenWarning(req.params.warningId, req.user, req.body?.note), {
      message: 'Warning reopened',
    });
  } catch (e) {
    return next(e);
  }
}

async function notifyWarnings(req, res, next) {
  try {
    return success(res, await analytics.notifyWarnings(req.user, req.query || req.body || {}), {
      message: 'Warning notifications processed',
    });
  } catch (e) {
    return next(e);
  }
}

async function getRules(req, res, next) {
  try {
    return success(
      res,
      { warning_rules: await analytics.loadRules(), notification_rules: await analytics.loadNotificationRules() },
      { message: 'Analytics rules retrieved' }
    );
  } catch (e) {
    return next(e);
  }
}

async function saveWarningRules(req, res, next) {
  try {
    return success(res, await analytics.saveWarningRules(req.body || {}, req.user), { message: 'Warning rules saved' });
  } catch (e) {
    return next(e);
  }
}

async function saveNotificationRules(req, res, next) {
  try {
    return success(res, await analytics.saveNotificationRules(req.body || {}, req.user), {
      message: 'Notification rules saved',
    });
  } catch (e) {
    return next(e);
  }
}

module.exports = {
  getAnalytics,
  evaluateWarnings,
  listWarnings,
  acknowledge,
  addNote,
  assignFollowUp,
  contactStudent,
  resolveWarning,
  reopenWarning,
  notifyWarnings,
  getRules,
  saveWarningRules,
  saveNotificationRules,
};
