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
        // apiClient already handled one reliability retry — do not amplify.
        if (status === 502 || status === 503 || status === 504) {
          return false;
        }
        // Connection refused / offline: apiClient already retried the safe GET once.
        if (
          !error?.response &&
          (error?.code === 'ERR_NETWORK' ||
            error?.code === 'ECONNABORTED' ||
            error?.code === 'ECONNREFUSED' ||
            /Network Error/i.test(String(error?.message || '')))
        ) {
          return false;
        }
        // Other 5xx: at most one QueryClient retry.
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
