import { apiClient } from '../../../services/apiClient.js';
import { unwrapApiData } from '../../../services/apiHelpers.js';
import { endpoints } from '../../../services/endpoints.js';

const base = endpoints.training;

export async function getCourseOverview(programId) {
  const res = await apiClient.get(`${base}/programs/${programId}/management-overview`);
  return unwrapApiData(res);
}

export async function searchCourse(programId, q) {
  const res = await apiClient.get(`${base}/programs/${programId}/search`, { params: { q } });
  return unwrapApiData(res);
}

export async function listCourseActivity(programId, params = {}) {
  const res = await apiClient.get(`${base}/programs/${programId}/activity`, { params: compactParams(params) });
  return unwrapApiData(res);
}

function compactParams(params = {}) {
  return Object.fromEntries(Object.entries(params).filter(([, value]) => value !== '' && value != null));
}

export async function listProgramRoster(programId, params = {}) {
  const res = await apiClient.get(`${base}/programs/${programId}/roster`, { params: compactParams(params) });
  return unwrapApiData(res);
}

export async function getTraineeProfile(programId, enrollmentId) {
  const res = await apiClient.get(`${base}/programs/${programId}/trainees/${enrollmentId}`);
  return unwrapApiData(res);
}

export async function listProgramSessions(programId, params = {}) {
  const res = await apiClient.get(`${base}/programs/${programId}/sessions`, { params });
  const data = unwrapApiData(res);
  return Array.isArray(data) ? data : [];
}

export async function updateCohort(cohortId, body) {
  const res = await apiClient.patch(`${base}/cohorts/${cohortId}`, body);
  return unwrapApiData(res);
}

export async function bulkEnroll(cohortId, body) {
  const res = await apiClient.post(`${base}/cohorts/${cohortId}/enrollments/bulk`, body);
  return unwrapApiData(res);
}

export async function transferEnrollment(enrollmentId, body) {
  const res = await apiClient.post(`${base}/enrollments/${enrollmentId}/transfer`, body);
  return unwrapApiData(res);
}

export async function cancelEnrollment(enrollmentId, body) {
  const res = await apiClient.post(`${base}/enrollments/${enrollmentId}/cancel`, body);
  return unwrapApiData(res);
}

export async function listFullProgramRoster(programId, params = {}) {
  const items = [];
  for (let page = 1; page <= 100; page += 1) {
    const data = await listProgramRoster(programId, { ...params, page, limit: 50 });
    const rows = data?.items || [];
    items.push(...rows);
    if (rows.length < 50 || items.length >= (data?.total || 0)) break;
  }
  return items;
}

export async function restoreEnrollment(enrollmentId, body) {
  const res = await apiClient.post(`${base}/enrollments/${enrollmentId}/restore`, body);
  return unwrapApiData(res);
}

export async function listEvaluationTemplates(programId) {
  const res = await apiClient.get(`${base}/programs/${programId}/evaluation/templates`);
  const data = unwrapApiData(res);
  return Array.isArray(data) ? data : [];
}

export async function configureProgramEvaluation(programId, body) {
  const res = await apiClient.put(`${base}/programs/${programId}/evaluation`, body);
  return unwrapApiData(res);
}

export async function reopenEvaluation(assignmentId, reason) {
  const res = await apiClient.post(`${base}/evaluation-assignments/${assignmentId}/reopen`, { reason });
  return unwrapApiData(res);
}
