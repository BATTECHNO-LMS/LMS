import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { keepPreviousData, useQuery } from '@tanstack/react-query';
import {
  fetchCommandCenterOverview,
  fetchCommandCenterFilters,
  fetchCommandCenterLive,
  commandCenterLiveUrl,
} from './commandCenter.service.js';
import { triggerUnauthorized } from '../../services/authSessionBridge.js';
import { isSessionEndCode } from '../auth/session/sessionPolicy.js';
import { connectManagedEventSource } from '../../lib/sseManager.js';
import { queryKeys } from '../../lib/queryKeys.js';

const FILTER_KEYS = [
  'period',
  'organizationType',
  'organizationId',
  'universityId',
  'opportunityId',
  'role',
  'dateFrom',
  'dateTo',
  'orgMetric',
];

function readFilters(searchParams) {
  const period = searchParams.get('period') || '30d';
  return {
    period,
    organizationType: searchParams.get('organizationType') || '',
    organizationId: searchParams.get('organizationId') || '',
    universityId: searchParams.get('universityId') || '',
    opportunityId: searchParams.get('opportunityId') || '',
    role: searchParams.get('role') || '',
    dateFrom: searchParams.get('dateFrom') || '',
    dateTo: searchParams.get('dateTo') || '',
    orgMetric: searchParams.get('orgMetric') || 'activeUsers',
  };
}

export function useCommandCenter() {
  const [searchParams, setSearchParams] = useSearchParams();
  const filters = useMemo(() => readFilters(searchParams), [searchParams]);
  const [live, setLive] = useState(null);
  const [liveStatus, setLiveStatus] = useState('connecting');
  const [lastUpdated, setLastUpdated] = useState(null);

  const setFilter = useCallback(
    (key, value) => {
      const next = new URLSearchParams(searchParams);
      if (!value) next.delete(key);
      else next.set(key, value);
      if (key === 'period' && value !== 'custom') {
        next.delete('dateFrom');
        next.delete('dateTo');
      }
      if (key === 'organizationId') next.delete('universityId');
      setSearchParams(next, { replace: true });
    },
    [searchParams, setSearchParams]
  );

  const clearOrganization = useCallback(() => {
    const next = new URLSearchParams(searchParams);
    next.delete('organizationId');
    next.delete('universityId');
    setSearchParams(next, { replace: true });
  }, [searchParams, setSearchParams]);

  const overviewQuery = useQuery({
    queryKey: queryKeys.analytics.commandCenter(filters),
    queryFn: () => fetchCommandCenterOverview(filters),
    staleTime: 20_000,
    placeholderData: keepPreviousData,
    // Historical overview keeps its own refresh only while the live stream is down.
    refetchInterval: liveStatus === 'sse' ? false : 30_000,
    refetchIntervalInBackground: false,
  });

  const filtersQuery = useQuery({
    queryKey: queryKeys.analytics.commandCenterFilters(
      filters.organizationType,
      filters.organizationId
    ),
    queryFn: () => fetchCommandCenterFilters(filters),
    staleTime: 60_000,
  });

  const liveQuery = useQuery({
    queryKey: queryKeys.analytics.commandCenterLive(filters),
    queryFn: () => fetchCommandCenterLive(filters),
    staleTime: 8_000,
    refetchInterval: liveStatus === 'sse' ? false : 30_000,
    refetchIntervalInBackground: false,
  });

  useEffect(() => {
    if (overviewQuery.data?.generatedAt) setLastUpdated(overviewQuery.data.generatedAt);
  }, [overviewQuery.data?.generatedAt]);

  useEffect(() => {
    return connectManagedEventSource({
      url: commandCenterLiveUrl(filters),
      onSnapshot: (payload) => {
        setLive(payload);
        setLastUpdated(payload.generatedAt || new Date().toISOString());
      },
      onStatus: setLiveStatus,
      onAuth: (code) => {
        if (isSessionEndCode(code)) triggerUnauthorized(code);
      },
    });
  }, [filters]);

  useEffect(() => {
    if (liveQuery.data && liveStatus !== 'sse') {
      setLive(liveQuery.data);
      if (liveQuery.data.generatedAt) setLastUpdated(liveQuery.data.generatedAt);
    }
  }, [liveQuery.data, liveStatus]);

  const activeFilterCount = FILTER_KEYS.filter((k) => {
    if (k === 'period' && filters.period === '30d') return false;
    if (k === 'orgMetric' && filters.orgMetric === 'activeUsers') return false;
    return Boolean(filters[k]);
  }).length;

  return {
    filters,
    setFilter,
    clearOrganization,
    data: overviewQuery.data,
    loading: overviewQuery.isLoading,
    isFetching: overviewQuery.isFetching,
    isError: overviewQuery.isError,
    error: overviewQuery.error,
    refresh: overviewQuery.refetch,
    filterOptions: filtersQuery.data,
    live,
    liveStatus,
    lastUpdated,
    activeFilterCount,
  };
}
