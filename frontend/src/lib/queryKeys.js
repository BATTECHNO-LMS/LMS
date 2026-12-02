/**
 * Canonical TanStack Query key factory (Phase 6).
 * Private/user-scoped keys MUST include userId (never tokens).
 * Logout / org switch still call queryClient.clear() as the primary isolation barrier.
 */

export const queryKeys = {
  auth: {
    all: ['auth'],
    me: (userId) => ['auth', 'me', userId ?? 'anonymous'],
  },
  cms: {
    all: ['cms'],
    announcementsActive: (userId) => ['cms', 'announcements', 'active', userId ?? 'anonymous'],
    popupsActive: (userId) => ['cms', 'popups', 'active', userId ?? 'anonymous'],
  },
  onboarding: {
    all: ['onboarding'],
    active: (userId, guideKey, role) => [
      'onboarding',
      userId ?? 'anonymous',
      guideKey || 'none',
      role || 'none',
    ],
    studentFieldTraining: (userId) => ['student', 'onboarding', 'field-training', userId ?? 'anonymous'],
  },
  student: {
    dashboardSummary: (userId) => ['student', 'dashboard', 'summary', userId ?? 'anonymous'],
  },
  notifications: {
    all: ['notifications'],
    unreadCount: (userId) => ['notifications', 'unread-count', userId ?? 'anonymous'],
    list: (userId, params) => ['notifications', 'list', userId ?? 'anonymous', params],
  },
  analytics: {
    commandCenter: (filters) => ['analytics', 'command-center', filters],
    commandCenterFilters: (organizationType, organizationId) => [
      'analytics',
      'command-center-filters',
      organizationType,
      organizationId,
    ],
    commandCenterLive: (filters) => ['analytics', 'command-center-live', filters],
  },
  public: {
    landingStats: ['public', 'landing-stats'],
  },
};

/** Domains cleared on logout (documentation + regression helpers). */
export const PRIVATE_QUERY_ROOTS = Object.freeze([
  'auth',
  'cms',
  'onboarding',
  'student',
  'notifications',
  'fieldTraining',
  'analytics',
  'users',
  'universities',
]);
