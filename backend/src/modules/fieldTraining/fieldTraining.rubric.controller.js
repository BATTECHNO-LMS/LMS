'use strict';

const { success } = require('../../utils/apiResponse');
const rubric = require('./fieldTraining.rubric.service');

async function listRubrics(req, res, next) {
  try {
    return success(res, await rubric.listReusableRubrics(), { message: 'Rubrics retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function saveRubric(req, res, next) {
  try {
    return success(res, await rubric.saveReusableRubric(req.body || {}, req.user), { message: 'Rubric saved' });
  } catch (e) {
    return next(e);
  }
}

async function getTaskEvaluation(req, res, next) {
  try {
    return success(res, await rubric.getTaskEvaluationAdmin(req.validated.params.taskId, req.user), {
      message: 'Task evaluation retrieved',
    });
  } catch (e) {
    return next(e);
  }
}

async function attachRubric(req, res, next) {
  try {
    return success(res, await rubric.attachRubricToTask(req.validated.params.taskId, req.body || {}, req.user), {
      message: 'Rubric attached',
    });
  } catch (e) {
    return next(e);
  }
}

async function saveReference(req, res, next) {
  try {
    return success(res, await rubric.saveReferenceMaterial(req.validated.params.taskId, req.body || {}, req.user), {
      message: 'Reference material saved',
    });
  } catch (e) {
    return next(e);
  }
}

async function deleteReference(req, res, next) {
  try {
    return success(
      res,
      await rubric.deleteReferenceMaterial(req.validated.params.taskId, req.params.materialId, req.user),
      { message: 'Reference material deleted' }
    );
  } catch (e) {
    return next(e);
  }
}

async function gradingWorkspace(req, res, next) {
  try {
    return success(res, await rubric.getGradingWorkspace(req.validated.params.submissionId, req.user), {
      message: 'Grading workspace retrieved',
    });
  } catch (e) {
    return next(e);
  }
}

async function saveDraft(req, res, next) {
  try {
    return success(res, await rubric.saveGradingDraft(req.validated.params.submissionId, req.body || {}, req.user), {
      message: 'Grading draft saved',
    });
  } catch (e) {
    return next(e);
  }
}

async function publishGrade(req, res, next) {
  try {
    return success(res, await rubric.publishRubricGrade(req.validated.params.submissionId, req.body || {}, req.user), {
      message: 'Rubric grade published',
    });
  } catch (e) {
    return next(e);
  }
}

module.exports = {
  listRubrics,
  saveRubric,
  getTaskEvaluation,
  attachRubric,
  saveReference,
  deleteReference,
  gradingWorkspace,
  saveDraft,
  publishGrade,
};
