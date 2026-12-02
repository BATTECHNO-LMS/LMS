import { lazy } from 'react';

function lazyNamed(loader, name) {
  return lazy(() => loader().then((mod) => ({ default: mod[name] })));
}

/** Default tab — keep eager. */
export { StudentOverviewTab } from './StudentOverviewTab.jsx';

export const StudentSessionsTab = lazyNamed(
  () => import('./StudentSessionsTab.jsx'),
  'StudentSessionsTab'
);
export const StudentAttendanceTab = lazyNamed(
  () => import('./StudentAttendanceTab.jsx'),
  'StudentAttendanceTab'
);
export const StudentTasksTab = lazyNamed(
  () => import('./StudentTasksTab.jsx'),
  'StudentTasksTab'
);
export const StudentAssessmentsTab = lazyNamed(
  () => import('./StudentAssessmentsTab.jsx'),
  'StudentAssessmentsTab'
);
export const StudentCompletionTab = lazyNamed(
  () => import('./StudentCompletionTab.jsx'),
  'StudentCompletionTab'
);
export const StudentEligibilityTab = lazyNamed(
  () => import('./StudentEligibilityTab.jsx'),
  'StudentEligibilityTab'
);
export const StudentRecordedLecturesTab = lazyNamed(
  () => import('./StudentRecordedLecturesTab.jsx'),
  'StudentRecordedLecturesTab'
);
export const StudentLogbookTab = lazyNamed(
  () => import('./StudentLogbookTab.jsx'),
  'StudentLogbookTab'
);
export const StudentPortfolioTab = lazyNamed(
  () => import('./StudentPortfolioTab.jsx'),
  'StudentPortfolioTab'
);
