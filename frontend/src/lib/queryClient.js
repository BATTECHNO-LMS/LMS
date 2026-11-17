import { QueryClient } from '@tanstack/react-query';
import { STALE } from './queryDefaults.js';

export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: STALE.list,
      gcTime: 10 * 60 * 1000,
      retry: (failureCount, error) => {
        const status = error?.response?.status ?? error?.status;
        // Never retry client errors — 403/401 stay forbidden and only amplify load.
        if (status === 429 || (status >= 400 && status < 500 && status !== 408)) {
          return false;
        }
        // Safe GETs only: at most one retry on 5xx/network (avoids 502 storms).
        return failureCount < 1;
      },
      retryDelay: (attempt) => Math.min(1000 * 2 ** attempt, 4000),
      refetchOnWindowFocus: false,
      refetchOnReconnect: true,
    },
    mutations: {
      retry: 0,
    },
  },
});
