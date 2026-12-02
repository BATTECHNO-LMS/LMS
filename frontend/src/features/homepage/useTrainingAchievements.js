import { useEffect, useState } from 'react';
import { apiClient } from '../../services/apiClient.js';

/**
 * Public Training Impact Record (cached server-side; fetched once per mount).
 */
export function useTrainingAchievements() {
  const [data, setData] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let cancelled = false;
    setIsLoading(true);
    apiClient
      .get('/public/training-achievements')
      .then((res) => {
        if (cancelled) return;
        setData(res.data?.data || null);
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
  }, []);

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
      .get(`/public/training-achievements/universities/${universityId}`)
      .then((res) => {
        if (cancelled) return;
        setData(res.data?.data || null);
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
