'use strict';

const { success, created } = require('../../utils/apiResponse');
const assignment = require('./fieldTraining.taskAssignment.service');
const library = require('./fieldTraining.taskLibrary.service');
const repo = require('./fieldTraining.repository');
const { assertManageOpportunityAccess } = require('./fieldTraining.access');

async function directory(req, res, next) {
  try {
    const opp = await repo.findById(req.validated.params.id);
    if (!opp) return next(Object.assign(new Error('Opportunity not found'), { statusCode: 404 }));
    await assertManageOpportunityAccess(req.user, opp);
    const data = await assignment.assignmentDirectory(req.validated.params.id);
    return success(res, data, { message: 'Assignment directory retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function preview(req, res, next) {
  try {
    const opp = await repo.findById(req.validated.params.id);
    if (!opp) return next(Object.assign(new Error('Opportunity not found'), { statusCode: 404 }));
    await assertManageOpportunityAccess(req.user, opp);
    const body = req.body || {};
    const data = body.task_id
      ? await assignment.previewAssignmentChange(req.validated.params.id, body.task_id, body)
      : await assignment.previewAssignment(req.validated.params.id, body);
    return success(res, data, { message: 'Assignment preview retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function assertOpportunity(req) {
  const opp = await repo.findById(req.validated.params.id);
  if (!opp) {
    const err = new Error('Opportunity not found');
    err.statusCode = 404;
    throw err;
  }
  await assertManageOpportunityAccess(req.user, opp);
  return opp;
}

async function listTemplates(req, res, next) {
  try {
    return success(res, await library.listTemplates(req.query || {}), { message: 'Task templates retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function createTemplate(req, res, next) {
  try {
    return created(res, await library.createTemplate(req.body || {}, req.user), { message: 'Template created' });
  } catch (e) {
    return next(e);
  }
}

async function updateTemplate(req, res, next) {
  try {
    return success(res, await library.updateTemplate(req.params.templateId, req.body || {}, req.user), {
      message: 'Template updated',
    });
  } catch (e) {
    return next(e);
  }
}

async function applyTemplate(req, res, next) {
  try {
    await assertOpportunity(req);
    return created(
      res,
      await library.applyTemplateToOpportunity(req.validated.params.id, req.params.templateId, req.body || {}, req.user),
      { message: 'Template applied' }
    );
  } catch (e) {
    return next(e);
  }
}

async function listPathways(req, res, next) {
  try {
    return success(res, await library.listPathways(), { message: 'Pathways retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function createPathway(req, res, next) {
  try {
    return created(res, await library.createPathway(req.body || {}, req.user), { message: 'Pathway created' });
  } catch (e) {
    return next(e);
  }
}

async function previewPathway(req, res, next) {
  try {
    await assertOpportunity(req);
    const data = await library.previewPathway(req.validated.params.id, req.params.pathwayId);
    return success(res, data, { message: 'Pathway preview retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function applyPathway(req, res, next) {
  try {
    await assertOpportunity(req);
    return created(
      res,
      await library.applyPathway(req.validated.params.id, req.params.pathwayId, req.body || {}, req.user),
      { message: 'Pathway applied' }
    );
  } catch (e) {
    return next(e);
  }
}

async function listGroups(req, res, next) {
  try {
    return success(res, await library.listGroups(), { message: 'Specialization groups retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function saveGroup(req, res, next) {
  try {
    return success(res, await library.upsertGroup(req.body || {}, req.user), { message: 'Group saved' });
  } catch (e) {
    return next(e);
  }
}

async function mapMember(req, res, next) {
  try {
    return created(res, await library.mapMember(req.body || {}, req.user), { message: 'Mapping saved' });
  } catch (e) {
    return next(e);
  }
}

async function getTemplate(req, res, next) {
  try {
    return success(res, await library.getTemplate(req.params.templateId), { message: 'Template retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function duplicateTemplate(req, res, next) {
  try {
    return created(res, await library.duplicateTemplate(req.params.templateId, req.user), { message: 'Template duplicated' });
  } catch (e) {
    return next(e);
  }
}

async function listCategories(req, res, next) {
  try {
    return success(res, await library.listCategories(), { message: 'Categories retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function saveCategory(req, res, next) {
  try {
    return success(res, await library.saveCategory(req.body || {}), { message: 'Category saved' });
  } catch (e) {
    return next(e);
  }
}

async function updatePathway(req, res, next) {
  try {
    return success(res, await library.updatePathway(req.params.pathwayId, req.body || {}), { message: 'Pathway updated' });
  } catch (e) {
    return next(e);
  }
}

async function previewBulk(req, res, next) {
  try {
    await assertOpportunity(req);
    return success(res, await library.previewBulkApply(req.validated.params.id, req.body || {}), {
      message: 'Bulk assignment preview retrieved',
    });
  } catch (e) {
    return next(e);
  }
}

async function applyBulk(req, res, next) {
  try {
    await assertOpportunity(req);
    return created(res, await library.applyBulk(req.validated.params.id, req.body || {}, req.user), {
      message: 'Bulk assignment applied',
    });
  } catch (e) {
    return next(e);
  }
}

async function publishDrafts(req, res, next) {
  try {
    await assertOpportunity(req);
    return success(res, await library.publishDraftTasks(req.validated.params.id, req.body || {}, req.user), {
      message: 'Draft tasks published',
    });
  } catch (e) {
    return next(e);
  }
}

async function previewAdopt(req, res, next) {
  try {
    await assertOpportunity(req);
    return success(res, await library.previewAdoptVersion(req.validated.params.id, req.params.taskId), {
      message: 'Template version preview retrieved',
    });
  } catch (e) {
    return next(e);
  }
}

async function adoptVersion(req, res, next) {
  try {
    await assertOpportunity(req);
    return success(
      res,
      await library.adoptTemplateVersion(req.validated.params.id, req.params.taskId, req.body || {}, req.user),
      { message: 'Template version adopted' }
    );
  } catch (e) {
    return next(e);
  }
}

module.exports = {
  directory,
  preview,
  listTemplates,
  createTemplate,
  updateTemplate,
  getTemplate,
  duplicateTemplate,
  applyTemplate,
  listCategories,
  saveCategory,
  listPathways,
  createPathway,
  updatePathway,
  previewPathway,
  applyPathway,
  previewBulk,
  applyBulk,
  publishDrafts,
  previewAdopt,
  adoptVersion,
  listGroups,
  saveGroup,
  mapMember,
};
