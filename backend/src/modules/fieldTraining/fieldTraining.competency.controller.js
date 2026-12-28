'use strict';

const { success } = require('../../utils/apiResponse');
const competency = require('./fieldTraining.competency.service');

function skillId(req) {
  return req.params.skillId || req.validated?.params?.skillId;
}

async function listSkills(req, res, next) {
  try {
    return success(res, await competency.listSkills(req.user, req.query || {}), { message: 'Skills retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function catalogOptions(req, res, next) {
  try {
    return success(res, await competency.listCatalogOptions(req.user), { message: 'Skill catalog options retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function createSkill(req, res, next) {
  try {
    return success(res, await competency.createSkill(req.body || {}, req.user), { message: 'Skill created' });
  } catch (e) {
    return next(e);
  }
}

async function updateSkill(req, res, next) {
  try {
    return success(res, await competency.updateSkill(skillId(req), req.body || {}, req.user), { message: 'Skill updated' });
  } catch (e) {
    return next(e);
  }
}

async function archiveSkill(req, res, next) {
  try {
    return success(res, await competency.archiveSkill(skillId(req), req.user), { message: 'Skill archived' });
  } catch (e) {
    return next(e);
  }
}

async function getRules(req, res, next) {
  try {
    return success(res, { rules: await competency.getRules(req.query?.skill_id || null) }, { message: 'Competency rules retrieved' });
  } catch (e) {
    return next(e);
  }
}

async function saveRules(req, res, next) {
  try {
    return success(res, await competency.saveRules(req.body || {}, req.user), { message: 'Competency rules saved' });
  } catch (e) {
    return next(e);
  }
}

async function getTaskMappings(req, res, next) {
  try {
    return success(res, await competency.getTaskMappings(req.validated.params.taskId, req.user), {
      message: 'Task skill mappings retrieved',
    });
  } catch (e) {
    return next(e);
  }
}

async function saveTaskMapping(req, res, next) {
  try {
    return success(res, await competency.saveTaskMapping(req.validated.params.taskId, req.body || {}, req.user), {
      message: 'Task skill mapping saved',
    });
  } catch (e) {
    return next(e);
  }
}

async function revokeTaskMapping(req, res, next) {
  try {
    return success(
      res,
      await competency.revokeTaskMapping(req.validated.params.taskId, req.params.mappingId, req.user),
      { message: 'Task skill mapping revoked' }
    );
  } catch (e) {
    return next(e);
  }
}

async function report(req, res, next) {
  try {
    return success(res, await competency.reportCompetencies(req.user, req.query || {}), {
      message: 'Competency report retrieved',
    });
  } catch (e) {
    return next(e);
  }
}

async function studentProfile(req, res, next) {
  try {
    return success(res, await competency.getStudentProfileForStaff(req.params.studentId, req.user, req.query || {}), {
      message: 'Student competency profile retrieved',
    });
  } catch (e) {
    return next(e);
  }
}

async function studentEvidence(req, res, next) {
  try {
    return success(res, await competency.getSkillEvidence(req.params.studentId, req.params.skillId, req.user), {
      message: 'Competency evidence retrieved',
    });
  } catch (e) {
    return next(e);
  }
}

async function studentHistory(req, res, next) {
  try {
    return success(res, await competency.getHistory(req.params.studentId, req.params.skillId, req.user), {
      message: 'Competency history retrieved',
    });
  } catch (e) {
    return next(e);
  }
}

async function ownProfile(req, res, next) {
  try {
    return success(res, await competency.getOwnProfile(req.user, req.query || {}), {
      message: 'Competency profile retrieved',
    });
  } catch (e) {
    return next(e);
  }
}

module.exports = {
  listSkills,
  catalogOptions,
  createSkill,
  updateSkill,
  archiveSkill,
  getRules,
  saveRules,
  getTaskMappings,
  saveTaskMapping,
  revokeTaskMapping,
  report,
  studentProfile,
  studentEvidence,
  studentHistory,
  ownProfile,
};
