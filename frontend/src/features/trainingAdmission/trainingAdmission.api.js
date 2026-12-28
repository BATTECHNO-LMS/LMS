import { apiClient } from '../../services/apiClient.js';
import { endpoints } from '../../services/endpoints.js';
import { unwrapApiData } from '../../services/apiHelpers.js';

export async function fetchAdmissionConfig(category) {
  const res = await apiClient.get(endpoints.public.trainingAdmissionConfig, {
    params: category ? { category } : undefined,
  });
  return unwrapApiData(res);
}

export async function submitTrainingApplication(payload) {
  const res = await apiClient.post(endpoints.public.trainingAdmissionSubmit, payload);
  return unwrapApiData(res);
}

export async function trackTrainingApplication(body) {
  const res = await apiClient.post(endpoints.public.trainingAdmissionTrack, body);
  return unwrapApiData(res);
}

export async function fetchAdmissionOverview() {
  const res = await apiClient.get(endpoints.adminTrainingAdmission.overview);
  return unwrapApiData(res);
}

export async function fetchAdmissionApplications(params = {}) {
  const res = await apiClient.get(endpoints.adminTrainingAdmission.applications, { params });
  return unwrapApiData(res);
}

export async function fetchAdmissionApplication(id) {
  const res = await apiClient.get(endpoints.adminTrainingAdmission.application(id));
  return unwrapApiData(res);
}

export async function transitionAdmissionApplication(id, body) {
  const res = await apiClient.post(endpoints.adminTrainingAdmission.transition(id), body);
  return unwrapApiData(res);
}

export async function waitlistAdmissionApplication(id, body = {}) {
  const res = await apiClient.post(endpoints.adminTrainingAdmission.waitlist(id), body);
  return unwrapApiData(res);
}

export async function fetchAdmissionCampaigns(params = {}) {
  const res = await apiClient.get(endpoints.adminTrainingAdmission.campaigns, { params });
  return unwrapApiData(res);
}

export async function upsertAdmissionCampaign(body) {
  const res = await apiClient.put(endpoints.adminTrainingAdmission.campaigns, body);
  return unwrapApiData(res);
}

export async function fetchAdmissionGroups(params = {}) {
  const res = await apiClient.get(endpoints.adminTrainingAdmission.groups, { params });
  return unwrapApiData(res);
}

export async function upsertAdmissionGroup(body) {
  const res = await apiClient.put(endpoints.adminTrainingAdmission.groups, body);
  return unwrapApiData(res);
}

export async function fetchAdmissionRooms() {
  const res = await apiClient.get(endpoints.adminTrainingAdmission.rooms);
  return unwrapApiData(res);
}

export async function upsertAdmissionRoom(body) {
  const res = await apiClient.put(endpoints.adminTrainingAdmission.rooms, body);
  return unwrapApiData(res);
}

export async function previewAdmissionSchedule(body) {
  const res = await apiClient.post(endpoints.adminTrainingAdmission.schedulePreview, body);
  return unwrapApiData(res);
}

export async function commitAdmissionSchedule(body) {
  const res = await apiClient.post(endpoints.adminTrainingAdmission.scheduleCommit, body);
  return unwrapApiData(res);
}

export async function fetchAdmissionResource(resource) {
  const res = await apiClient.get(`${endpoints.adminTrainingAdmission.base}/${resource}`);
  return unwrapApiData(res);
}

export async function saveAdmissionResource(resource, body, method = 'put') {
  const res = await apiClient[method](`${endpoints.adminTrainingAdmission.base}/${resource}`, body);
  return unwrapApiData(res);
}

export async function fetchMyTrainingAdmission() {
  const res = await apiClient.get(endpoints.studentTrainingAdmission.mine);
  return unwrapApiData(res);
}

export async function confirmMyTrainingSchedule(applicationId, accept = true) {
  const res = await apiClient.post(endpoints.studentTrainingAdmission.confirmSchedule(applicationId), {
    accept,
  });
  return unwrapApiData(res);
}
