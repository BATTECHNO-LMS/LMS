import { lazy } from 'react';

function lazyNamed(loader, name) {
  return lazy(() => loader().then((mod) => ({ default: mod[name] })));
}

/** Default tab — keep eager so overview paints without an extra round-trip. */
export { ManageOverviewTab } from './ManageOverviewTab.jsx';

export const ManageCommandCenterTab = lazyNamed(
  () => import('./ManageCommandCenterTab.jsx'),
  'ManageCommandCenterTab'
);
export const ManageApplicationsTab = lazyNamed(
  () => import('./ManageApplicationsTab.jsx'),
  'ManageApplicationsTab'
);
export const ManageAssessmentsTab = lazyNamed(
  () => import('./ManageAssessmentsTab.jsx'),
  'ManageAssessmentsTab'
);
export const ManageSessionsTab = lazyNamed(
  () => import('./ManageSessionsTab.jsx'),
  'ManageSessionsTab'
);
export const ManageRecordedLecturesTab = lazyNamed(
  () => import('./ManageRecordedLecturesTab.jsx'),
  'ManageRecordedLecturesTab'
);
export const ManageAttendanceTab = lazyNamed(
  () => import('./ManageAttendanceTab.jsx'),
  'ManageAttendanceTab'
);
export const ManageLiveQrAttendance = lazyNamed(
  () => import('./ManageLiveQrAttendance.jsx'),
  'ManageLiveQrAttendance'
);
export const ManageInterventionsTab = lazyNamed(
  () => import('./ManageInterventionsTab.jsx'),
  'ManageInterventionsTab'
);
export const ManageExternalSupervisorsTab = lazyNamed(
  () => import('./ManageExternalSupervisorsTab.jsx'),
  'ManageExternalSupervisorsTab'
);
export const ManageTasksTab = lazyNamed(
  () => import('./ManageTasksTab.jsx'),
  'ManageTasksTab'
);
export const ManageSubmissionsTab = lazyNamed(
  () => import('./ManageSubmissionsTab.jsx'),
  'ManageSubmissionsTab'
);
export const ManageEligibilityTab = lazyNamed(
  () => import('./ManageEligibilityTab.jsx'),
  'ManageEligibilityTab'
);
export const ManageEvaluationTemplateTab = lazyNamed(
  () => import('./ManageEvaluationTemplateTab.jsx'),
  'ManageEvaluationTemplateTab'
);
export const ManageCompletionTab = lazyNamed(
  () => import('./ManageLinkTab.jsx'),
  'ManageCompletionTab'
);
export const ManageReportsTab = lazyNamed(
  () => import('./ManageReportsTab.jsx'),
  'ManageReportsTab'
);
