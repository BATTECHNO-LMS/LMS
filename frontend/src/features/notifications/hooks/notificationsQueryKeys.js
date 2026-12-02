import { queryKeys } from '../../../lib/queryKeys.js';

export const notificationsKeys = {
  all: queryKeys.notifications.all,
  list: (params, userId) => queryKeys.notifications.list(userId, params),
  detail: (id) => [...queryKeys.notifications.all, 'detail', id],
  unreadCount: (userId) => queryKeys.notifications.unreadCount(userId),
  preferences: () => [...queryKeys.notifications.all, 'preferences'],
};
