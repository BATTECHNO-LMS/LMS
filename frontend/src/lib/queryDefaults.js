import { keepPreviousData } from '@tanstack/react-query';

/**
 * Shared stale times (ms) — classified by freshness (Phase 6).
 * Do not cache security-sensitive authorization decisions beyond short windows.
 */
export const STALE = {
  auth: 3 * 60 * 1000,
  catalog: 15 * 60 * 1000,
  universities: 15 * 60 * 1000,
  specialties: 15 * 60 * 1000,
  dashboard: 90 * 1000,
  list: 60 * 1000,
  fieldTraining: 90 * 1000,
  notifications: 30 * 1000,
  detail: 60 * 1000,
  /** Time-sensitive attendance / assessment windows */
  timeSensitive: 12 * 1000,
  /** CMS announcements / popups */
  cms: 60 * 1000,
  /** Historical reports */
  reports: 5 * 60 * 1000,
  /** Security-sensitive account restrictions — always short */
  security: 15 * 1000,
};

/** Keep prior page/filter results visible while refetching. */
export const keepPreviousListData = keepPreviousData;
