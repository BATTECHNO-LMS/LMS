import { useQuery } from '@tanstack/react-query';
import { fetchNotificationsList } from '../notifications.service.js';
import { notificationsKeys } from './notificationsQueryKeys.js';
import { STALE, keepPreviousListData } from '../../../lib/queryDefaults.js';
import { useAuth } from '../../auth/index.js';

/**
 * @param {Record<string, unknown>} [params]
 * @param {import('@tanstack/react-query').UseQueryOptions} [options]
 */
export function useNotifications(params = {}, options = {}) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  return useQuery({
    queryKey: notificationsKeys.list(params, userId),
    queryFn: () => fetchNotificationsList(params),
    staleTime: STALE.notifications,
    placeholderData: keepPreviousListData,
    enabled: Boolean(userId),
    ...options,
  });
}
