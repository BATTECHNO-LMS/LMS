import { useQuery } from '@tanstack/react-query';
import { fetchUnreadNotificationCount } from '../notifications.service.js';
import { notificationsKeys } from './notificationsQueryKeys.js';
import { STALE } from '../../../lib/queryDefaults.js';
import { useAuth } from '../../auth/index.js';

/**
 * @param {import('@tanstack/react-query').UseQueryOptions} [options]
 */
export function useUnreadNotificationCount(options = {}) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  return useQuery({
    queryKey: notificationsKeys.unreadCount(userId),
    queryFn: fetchUnreadNotificationCount,
    staleTime: STALE.notifications,
    enabled: Boolean(userId),
    refetchIntervalInBackground: false,
    ...options,
  });
}
