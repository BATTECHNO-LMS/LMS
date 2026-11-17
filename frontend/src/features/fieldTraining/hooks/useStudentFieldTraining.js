import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import {
  applyToFieldTraining,
  cancelFieldTrainingApplication,
  fetchMyFieldTrainingApplications,
  fetchStudentFieldTraining,
  fetchStudentFieldTrainingList,
  fetchOpportunityTasks,
  submitFieldTrainingTask,
  fetchStudentTrainingProgress,
  fetchOpportunitySessions,
  fetchStudentAssessments,
  fetchStudentAssessment,
  submitStudentAssessment,
  downloadCompletionLetter,
  fetchStudentRecordedLectures,
  fetchStudentRecordedLecture,
} from '../fieldTraining.service.js';
import { fieldTrainingKeys } from './fieldTrainingQueryKeys.js';
import { STALE } from '../../../lib/queryDefaults.js';

export function useStudentFieldTrainingList(params = {}, options = {}) {
  return useQuery({
    queryKey: fieldTrainingKeys.studentList(params),
    queryFn: () => fetchStudentFieldTrainingList(params),
    staleTime: STALE.fieldTraining,
    // Do not keep previous university-scoped lists as placeholder (avoids stale cross-scope flash).
    placeholderData: undefined,
    ...options,
  });
}

export function useStudentFieldTraining(id, options = {}) {
  return useQuery({
    queryKey: fieldTrainingKeys.studentDetail(id),
    queryFn: () => fetchStudentFieldTraining(id),
    enabled: Boolean(id),
    staleTime: 30_000,
    ...options,
  });
}

export function useMyFieldTrainingApplications(options = {}) {
  return useQuery({
    queryKey: fieldTrainingKeys.myApplications(),
    queryFn: () => fetchMyFieldTrainingApplications(),
    staleTime: 30_000,
    ...options,
  });
}

export function useApplyFieldTraining() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, body }) => applyToFieldTraining(id, body),
    onSuccess: (_d, { id }) => {
      qc.invalidateQueries({ queryKey: fieldTrainingKeys.studentList() });
      qc.invalidateQueries({ queryKey: fieldTrainingKeys.studentDetail(id) });
      qc.invalidateQueries({ queryKey: fieldTrainingKeys.myApplications() });
    },
  });
}

export function useCancelFieldTrainingApplication() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: cancelFieldTrainingApplication,
    onSuccess: (_d, id) => {
      qc.invalidateQueries({ queryKey: fieldTrainingKeys.studentList() });
      qc.invalidateQueries({ queryKey: fieldTrainingKeys.myApplications() });
      if (id) qc.invalidateQueries({ queryKey: fieldTrainingKeys.studentDetail(id) });
    },
  });
}

export function useStudentOpportunityTasks(opportunityId, options = {}) {
  return useQuery({
    queryKey: fieldTrainingKeys.tasks(opportunityId, 'student'),
    queryFn: () => fetchOpportunityTasks(opportunityId, { asAdmin: false }),
    enabled: Boolean(opportunityId),
    ...options,
  });
}

export function useSubmitFieldTrainingTask(opportunityId) {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ taskId, file }) => submitFieldTrainingTask(taskId, file),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: fieldTrainingKeys.tasks(opportunityId, 'student') });
      qc.invalidateQueries({ queryKey: fieldTrainingKeys.studentDetail(opportunityId) });
      qc.invalidateQueries({ queryKey: fieldTrainingKeys.studentProgress(opportunityId) });
    },
  });
}

export function useStudentTrainingProgress(opportunityId, options = {}) {
  return useQuery({
    queryKey: fieldTrainingKeys.studentProgress(opportunityId),
    queryFn: () => fetchStudentTrainingProgress(opportunityId),
    enabled: Boolean(opportunityId),
    staleTime: 60_000,
    // Progress is heavy (~10s). Avoid overlapping 30s polls that amplify upstream load.
    refetchInterval: 120_000,
    refetchOnMount: true,
    ...options,
  });
}

export function useStudentFieldTrainingSessions(opportunityId, options = {}) {
  return useQuery({
    queryKey: fieldTrainingKeys.studentSessions(opportunityId),
    queryFn: () => fetchOpportunitySessions(opportunityId, { asAdmin: false }),
    enabled: Boolean(opportunityId),
    staleTime: 30_000,
    ...options,
  });
}

export function useStudentFieldTrainingAssessments(opportunityId, options = {}) {
  return useQuery({
    queryKey: fieldTrainingKeys.studentAssessments(opportunityId),
    queryFn: () => fetchStudentAssessments(opportunityId),
    enabled: Boolean(opportunityId),
    staleTime: 30_000,
    ...options,
  });
}

export function useStudentRecordedLectures(opportunityId, options = {}) {
  return useQuery({
    queryKey: fieldTrainingKeys.recordedLectures(opportunityId, 'student'),
    queryFn: () => fetchStudentRecordedLectures(opportunityId),
    enabled: Boolean(opportunityId),
    staleTime: STALE.fieldTraining,
    ...options,
  });
}

export function useStudentRecordedLecture(opportunityId, lectureId, options = {}) {
  return useQuery({
    queryKey: fieldTrainingKeys.studentRecordedLecture(opportunityId, lectureId),
    queryFn: () => fetchStudentRecordedLecture(opportunityId, lectureId),
    enabled: Boolean(opportunityId && lectureId),
    staleTime: STALE.fieldTraining,
    ...options,
  });
}
