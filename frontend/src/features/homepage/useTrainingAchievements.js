import { useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient.js';
import { endpoints } from '../../services/endpoints.js';
import { unwrapApiData } from '../../services/apiHelpers.js';

/**
 * Public Training Impact Record (cached server-side).
 * @param {{ year?: string }} [options]
 */
export function useTrainingAchievements(options = {}) {
  const year = options.year && options.year !== 'all' ? String(options.year) : undefined;
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    apiClient
      .get(endpoints.public.trainingAchievements, {
        params: year ? { year } : undefined,
      })
      .then((res) => {
        if (cancelled) return;
        setData(unwrapApiData(res) || null);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err);
        setData(null);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [year]);

  return { data, isLoading, error };
}

export function useUniversityAchievement(universityId) {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(Boolean(universityId));
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!universityId) return undefined;
    let cancelled = false;
    setIsLoading(true);
    apiClient
      .get(endpoints.public.trainingAchievementUniversity(universityId))
      .then((res) => {
        if (cancelled) return;
        setData(unwrapApiData(res) || null);
        setError(null);
      })
      .catch((err) => {
        if (cancelled) return;
        setError(err);
        setData(null);
      })
      .finally(() => {
        if (!cancelled) setIsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [universityId]);

  return { data, isLoading, error };
}
