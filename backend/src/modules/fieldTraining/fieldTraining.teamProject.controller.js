'use strict';

const { success } = require('../../utils/apiResponse');
const teams = require('./fieldTraining.teamProject.service');

function wrap(fn) {
  return async (req, res, next) => {
    try {
      return success(res, await fn(req), { message: 'Team project request completed' });
    } catch (e) {
      return next(e);
    }
  };
}

module.exports = {
  listRoles: wrap(() => teams.listRoles().then((roles) => ({ roles }))),
  saveRole: wrap((req) => teams.saveRole(req.body || {}).then((role) => ({ role }))),
  listProjects: wrap((req) => teams.listProjects(req.user, req.query || {})),
  createProject: wrap((req) => teams.createProject(req.body || {}, req.user)),
  publishProject: wrap((req) => teams.publishProject(req.params.projectId, req.user)),
  createTeam: wrap((req) => teams.createTeam(req.params.projectId, req.body || {}, req.user)),
  addMember: wrap((req) => teams.addMember(req.params.teamId, req.body || {}, req.user)),
  moveMember: wrap((req) => teams.moveMember(req.params.projectId, req.body || {}, req.user)),
  addMilestone: wrap((req) => teams.addMilestone(req.params.projectId, req.body || {}, req.user)),
  addTask: wrap((req) => teams.addTask(req.params.projectId, req.body || {}, req.user)),
  updateKanban: wrap((req) => teams.updateKanban(req.params.taskId, req.body?.kanban_status, req.user)),
  workspace: wrap((req) => teams.workspaceForStaff(req.params.projectId, req.user, req.query.team_id)),
  saveEvaluation: wrap((req) => teams.saveEvaluation(req.params.projectId, req.body || {}, req.user)),
  publishEvaluation: wrap((req) => teams.publishEvaluation(req.params.evaluationId, req.user)),
  academicReport: wrap((req) => teams.academicReport(req.user, req.query || {})),
  academicWorkspace: wrap((req) => teams.workspaceForAcademic(req.params.projectId, req.user, req.query.team_id)),
  studentList: wrap((req) => teams.listStudentProjects(req.user.userId)),
  studentWorkspace: wrap((req) => teams.workspaceForStudent(req.params.projectId, req.user.userId)),
  studentSubmit: wrap((req) => teams.submitShared(req.params.projectId, req.body || {}, req.user.userId)),
  studentKanban: wrap((req) =>
    teams.updateKanban(req.params.taskId, req.body?.kanban_status, req.user, req.user.userId)
  ),
};
