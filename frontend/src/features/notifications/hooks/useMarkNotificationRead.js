import { useMutation, useQueryClient } from '@tanstack/react-query';
import { markNotificationRead } from '../notifications.service.js';
import { notificationsKeys } from './notificationsQueryKeys.js';
import { useAuth } from '../../auth/index.js';

/**
 * Mark notification read with optimistic unread-count update + rollback.
 * Does not optimistically mutate assessment/attendance/eligibility data.
 */
export function useMarkNotificationRead() {
  const qc = useQueryClient();
  const { user } = useAuth();
  const userId = user?.id ?? null;

  return useMutation({
    mutationFn: (id) => markNotificationRead(id),
    onMutate: async (id) => {
      const unreadKey = notificationsKeys.unreadCount(userId);
      await qc.cancelQueries({ queryKey: unreadKey });
      const previous = qc.getQueryData(unreadKey);
      if (previous && typeof previous.unread_count === 'number') {
        qc.setQueryData(unreadKey, {
          ...previous,
          unread_count: Math.max(0, previous.unread_count - 1),
        });
      }
      return { previous, unreadKey, id };
    },
    onError: (_err, _id, ctx) => {
      if (ctx?.previous != null && ctx.unreadKey) {
        qc.setQueryData(ctx.unreadKey, ctx.previous);
      }
    },
    onSettled: (_data, _err, id) => {
      qc.invalidateQueries({ queryKey: notificationsKeys.all });
      if (id) qc.invalidateQueries({ queryKey: notificationsKeys.detail(id) });
    },
  });
}
