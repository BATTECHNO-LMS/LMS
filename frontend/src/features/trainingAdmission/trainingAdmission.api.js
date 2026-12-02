import { apiClient } from '../../services/apiClient.js';

export async function fetchAdmissionConfig(category) {
  const res = await apiClient.get('/public/training-admission/config', {
    params: category ? { category } : undefined,
  });
  return res.data?.data;
}

export async function submitTrainingApplication(payload) {
  const res = await apiClient.post('/public/training-admission/applications', payload);
  return res.data?.data;
}

export async function trackTrainingApplication(body) {
  const res = await apiClient.post('/public/training-admission/applications/track', body);
  return res.data?.data;
}

export async function fetchAdmissionOverview() {
  const res = await apiClient.get('/admin/training-admission/overview');
  return res.data?.data;
}

export async function fetchAdmissionApplications(params = {}) {
  const res = await apiClient.get('/admin/training-admission/applications', { params });
  return res.data?.data;
}

export async function fetchAdmissionApplication(id) {
  const res = await apiClient.get(`/admin/training-admission/applications/${id}`);
  return res.data?.data;
}

export async function transitionAdmissionApplication(id, body) {
  const res = await apiClient.post(`/admin/training-admission/applications/${id}/transition`, body);
  return res.data?.data;
}

export async function waitlistAdmissionApplication(id, body = {}) {
  const res = await apiClient.post(`/admin/training-admission/applications/${id}/waitlist`, body);
  return res.data?.data;
}

export async function fetchAdmissionCampaigns(params = {}) {
  const res = await apiClient.get('/admin/training-admission/campaigns', { params });
  return res.data?.data;
}

export async function upsertAdmissionCampaign(body) {
  const res = await apiClient.put('/admin/training-admission/campaigns', body);
  return res.data?.data;
}

export async function fetchAdmissionGroups(params = {}) {
  const res = await apiClient.get('/admin/training-admission/groups', { params });
  return res.data?.data;
}

export async function upsertAdmissionGroup(body) {
  const res = await apiClient.put('/admin/training-admission/groups', body);
  return res.data?.data;
}

export async function fetchAdmissionRooms() {
  const res = await apiClient.get('/admin/training-admission/rooms');
  return res.data?.data;
}

export async function upsertAdmissionRoom(body) {
  const res = await apiClient.put('/admin/training-admission/rooms', body);
  return res.data?.data;
}

export async function previewAdmissionSchedule(body) {
  const res = await apiClient.post('/admin/training-admission/scheduling/preview', body);
  return res.data?.data;
}

export async function commitAdmissionSchedule(body) {
  const res = await apiClient.post('/admin/training-admission/scheduling/commit', body);
  return res.data?.data;
}

export async function fetchMyTrainingAdmission() {
  const res = await apiClient.get('/student/training-admission/mine');
  return res.data?.data;
}

export async function confirmMyTrainingSchedule(applicationId, accept = true) {
  const res = await apiClient.post(`/student/training-admission/applications/${applicationId}/confirm-schedule`, {
    accept,
  });
  return res.data?.data;
}
