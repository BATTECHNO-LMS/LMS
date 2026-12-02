import { useQuery } from '@tanstack/react-query';
import { fetchStudentDashboardSummary } from '../studentDashboard.service.js';
import { STALE } from '../../../lib/queryDefaults.js';
import { queryKeys } from '../../../lib/queryKeys.js';
import { useAuth } from '../../auth/index.js';

export const studentDashboardKeys = {
  summary: (userId) => queryKeys.student.dashboardSummary(userId),
};

export function useStudentDashboardSummary(options = {}) {
  const { user } = useAuth();
  const userId = user?.id ?? null;
  return useQuery({
    queryKey: studentDashboardKeys.summary(userId),
    queryFn: fetchStudentDashboardSummary,
    staleTime: STALE.dashboard,
    enabled: Boolean(userId),
    ...options,
  });
}
