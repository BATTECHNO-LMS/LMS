'use strict';

const { success } = require('../../utils/apiResponse');
const integrity = require('./fieldTraining.integrity.service');

function wrap(fn) {
  return async (req, res, next) => {
    try {
      return success(res, await fn(req), { message: 'Integrity request completed' });
    } catch (e) {
      return next(e);
    }
  };
}

module.exports = {
  savePolicy: wrap((req) => integrity.savePolicy(req.params.taskId, req.body || {}, req.user)),
  getPolicy: wrap((req) => integrity.getPolicy(req.params.taskId).then((policy) => ({ policy }))),
  analyze: wrap((req) => integrity.analyzeSubmission(req.params.submissionId, req.user)),
  openCase: wrap((req) => integrity.openCase(req.body || {}, req.user)),
  listCases: wrap((req) => integrity.listCases(req.user, req.query || {})),
  academicList: wrap((req) => integrity.listCases(req.user, req.query || {}, { academic: true })),
  caseDetail: wrap((req) => integrity.caseDetail(req.params.caseId, req.user)),
  academicCase: wrap((req) => integrity.caseDetail(req.params.caseId, req.user, { academic: true })),
  transition: wrap((req) => integrity.transitionCase(req.params.caseId, req.body || {}, req.user)),
  clarify: wrap((req) => integrity.requestClarification(req.params.caseId, req.body || {}, req.user)),
  addQuestion: wrap((req) => integrity.addQuestion(req.params.caseId, req.body || {}, req.user)),
  generateQuestions: wrap((req) => integrity.generateQuestions(req.params.caseId, req.user)),
  reviewQuestion: wrap((req) => integrity.reviewQuestion(req.params.questionId, req.user)),
  recordOral: wrap((req) => integrity.recordOral(req.params.caseId, req.body || {}, req.user)),
  staffBundle: wrap((req) => integrity.staffSubmissionBundle(req.params.submissionId, req.user)),
  studentWorkspace: wrap((req) => integrity.listStudentWorkspace(req.user.userId)),
  studentPolicy: wrap((req) => integrity.studentPolicy(req.params.taskId, req.user.userId)),
  studentDeclaration: wrap((req) => integrity.saveDeclaration(req.params.submissionId, req.body || {}, req.user.userId)),
  studentEvidence: wrap((req) => integrity.saveEvidence(req.params.submissionId, req.body || {}, req.user.userId)),
  studentCase: wrap((req) => integrity.caseDetail(req.params.caseId, req.user, { studentId: req.user.userId })),
  studentClarification: wrap((req) => integrity.submitClarification(req.params.caseId, req.body || {}, req.user.userId)),
};
