'use strict';

const { success } = require('../../utils/apiResponse');
const assessment = require('./fieldTraining.codeAssessment.service');

async function executionStatus(req, res, next) {
  try {
    return success(res, await assessment.getExecutionStatus(), { message: 'Code execution status retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function getTaskConfig(req, res, next) {
  try {
    return success(res, await assessment.getStaffAssessmentConfig(req.validated.params.taskId, req.user), {
      message: 'Code assessment configuration retrieved',
    });
  } catch (e) {
    return next(e);
  }
}

async function saveTaskConfig(req, res, next) {
  try {
    return success(res, await assessment.saveAssessmentConfig(req.validated.params.taskId, req.body || {}, req.user), {
      message: 'Code assessment configuration saved',
    });
  } catch (e) {
    return next(e);
  }
}

async function getSubmissionAssessment(req, res, next) {
  try {
    return success(
      res,
      await assessment.getStaffSubmissionAssessment(req.validated.params.submissionId, req.user),
      { message: 'Code assessment retrieved' }
    );
  } catch (e) {
    return next(e);
  }
}

async function verifyRevision(req, res, next) {
  try {
    return success(res, await assessment.verifySubmissionRevision(req.validated.params.submissionId, req.user), {
      message: 'Submitted revision rechecked without changing the frozen commit',
    });
  } catch (e) {
    return next(e);
  }
}

async function requestExecution(req, res, next) {
  try {
    return success(res, await assessment.requestExecution(req.validated.params.submissionId, req.user), {
      message: 'Code execution remains disabled until a hardened isolated worker is available',
    });
  } catch (e) {
    return next(e);
  }
}

module.exports = {
  executionStatus,
  getTaskConfig,
  saveTaskConfig,
  getSubmissionAssessment,
  verifyRevision,
  requestExecution,
};
