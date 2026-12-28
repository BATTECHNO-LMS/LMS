'use strict';

const { success } = require('../../utils/apiResponse');
const evaluation = require('./fieldTraining.aiEvaluation.service');

async function getAdminEvaluation(req, res, next) {
  try {
    return success(res, await evaluation.getAdminEvaluation(req.validated.params.submissionId, req.user), {
      message: 'Assisted evaluation retrieved',
    });
  } catch (e) {
    return next(e);
  }
}

async function requestEvaluation(req, res, next) {
  try {
    return success(
      res,
      await evaluation.requestAssistedEvaluation(req.validated.params.submissionId, req.user, req.body || {}),
      { message: 'Assisted evaluation requested' }
    );
  } catch (e) {
    return next(e);
  }
}

async function retryJob(req, res, next) {
  try {
    return success(res, await evaluation.retryJob(req.params.jobId, req.user), {
      message: 'Evaluation job retried',
    });
  } catch (e) {
    return next(e);
  }
}

async function cancelJob(req, res, next) {
  try {
    return success(res, await evaluation.cancelJob(req.params.jobId, req.user), {
      message: 'Evaluation job cancelled',
    });
  } catch (e) {
    return next(e);
  }
}

async function saveAutomatedResults(req, res, next) {
  try {
    return success(
      res,
      await evaluation.saveAutomatedResults(req.validated.params.submissionId, req.body || {}, req.user),
      { message: 'Automated results recorded for review' }
    );
  } catch (e) {
    return next(e);
  }
}

function getGradingAvailability(req, res) {
  const { gradingModeAvailability } = require('./fieldTraining.gradingAvailability');
  return success(res, { modes: gradingModeAvailability() }, { message: 'Grading mode availability retrieved' });
}

async function getUsageSummary(req, res, next) {
  try {
    return success(res, await evaluation.getUsageSummary(req.query.days), { message: 'AI evaluation usage retrieved' });
  } catch (e) {
    return next(e);
  }
}

module.exports = {
  getUsageSummary,
  getGradingAvailability,
  getAdminEvaluation,
  requestEvaluation,
  retryJob,
  cancelJob,
  saveAutomatedResults,
};
