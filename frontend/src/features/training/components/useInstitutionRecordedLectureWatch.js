import { useCallback, useEffect, useRef, useState } from 'react';
import { getStorageItem, storageKeys } from '../../../utils/storage.js';
import { apiClient } from '../../../services/apiClient.js';
import {
  recordedLectureHeartbeatUrl,
  sendRecordedLectureHeartbeat,
  startRecordedLectureWatchSession,
} from '../training.service.js';
import {
  MAX_HEARTBEAT_RETRIES,
  createWatchTracker,
} from '../../fieldTraining/recordedLectureWatchTracker.js';

function authHeaders() {
  const token = getStorageItem(storageKeys.authToken);
  const headers = { 'Content-Type': 'application/json', Accept: 'application/json' };
  if (token && typeof token === 'string') headers.Authorization = `Bearer ${token}`;
  return headers;
}

function resolveUrl(path) {
  const apiBase = apiClient.defaults.baseURL || '';
  if (!apiBase) return path;
  return `${String(apiBase).replace(/\/$/, '')}${path}`;
}

export function useInstitutionRecordedLectureWatch({ programId, lectureId, enabled = true }) {
  const [progress, setProgress] = useState(null);
  const [saveWarning, setSaveWarning] = useState(false);
  const [accessError, setAccessError] = useState('');
  const [playerEnded, setPlayerEnded] = useState(false);
  const [playerUnavailable, setPlayerUnavailable] = useState(false);
  const sessionIdRef = useRef(null);
  const failuresRef = useRef(0);
  const pendingRef = useRef(null);
  const trackerRef = useRef(null);

  const persist = useCallback(
    async (payload, { beacon = false } = {}) => {
      if (!enabled || !programId || !lectureId || !payload?.watchSessionId) return null;
      pendingRef.current = payload;
      try {
        if (beacon && typeof fetch === 'function') {
          await fetch(resolveUrl(recordedLectureHeartbeatUrl(programId, lectureId)), {
            method: 'POST',
            body: JSON.stringify(payload),
            headers: authHeaders(),
            keepalive: true,
            credentials: 'include',
          });
          pendingRef.current = null;
          failuresRef.current = 0;
          setSaveWarning(false);
          return payload;
        }
        const data = await sendRecordedLectureHeartbeat(programId, lectureId, payload);
        pendingRef.current = null;
        failuresRef.current = 0;
        setSaveWarning(false);
        if (data?.progress) setProgress(data.progress);
        return data;
      } catch (err) {
        const status = err?.response?.status;
        if (status === 404) setAccessError('unavailable');
        else if (status === 401 || status === 403) setAccessError('auth');
        failuresRef.current += 1;
        if (failuresRef.current >= MAX_HEARTBEAT_RETRIES) setSaveWarning(true);
        return null;
      }
    },
    [enabled, lectureId, programId]
  );

  useEffect(() => {
    if (!enabled || !programId || !lectureId) return undefined;
    let cancelled = false;
    setPlayerEnded(false);
    setPlayerUnavailable(false);
    setAccessError('');
    trackerRef.current = createWatchTracker({
      onFlush: (payload) => persist(payload),
    });
    startRecordedLectureWatchSession(programId, lectureId)
      .then((data) => {
        if (cancelled) return;
        sessionIdRef.current = data.watchSessionId;
        trackerRef.current?.setSessionId(data.watchSessionId);
        if (data.progress) setProgress(data.progress);
      })
      .catch((err) => {
        if (cancelled) return;
        const status = err?.response?.status;
        if (status === 404) setAccessError('unavailable');
        else if (status === 401 || status === 403) setAccessError('auth');
        else setSaveWarning(true);
      });

    function flushExit() {
      const lastTime = trackerRef.current?.getLastTime?.();
      const current = trackerRef.current?.flush('PAUSED', lastTime ?? 0);
      const payload = current || pendingRef.current;
      if (!payload) return;
      persist(
        { ...payload, watchSessionId: sessionIdRef.current || payload.watchSessionId },
        { beacon: true }
      );
    }
    function onHidden() {
      if (document.visibilityState === 'hidden') flushExit();
    }
    window.addEventListener('pagehide', flushExit);
    window.addEventListener('beforeunload', flushExit);
    document.addEventListener('visibilitychange', onHidden);
    return () => {
      cancelled = true;
      flushExit();
      trackerRef.current = null;
      window.removeEventListener('pagehide', flushExit);
      window.removeEventListener('beforeunload', flushExit);
      document.removeEventListener('visibilitychange', onHidden);
    };
  }, [enabled, lectureId, persist, programId]);

  const handlePlaybackEvent = useCallback((event) => {
    const tracker = trackerRef.current;
    const state = event?.playerState || event?.type;
    if (event?.type === 'ERROR' || state === 'ERROR') {
      setPlayerUnavailable(true);
      return;
    }
    if (state === 'ENDED') setPlayerEnded(true);
    if (state === 'PLAYING') setPlayerEnded(false);
    if (!tracker) return;
    const currentTime = event?.currentTime;
    if (state === 'PLAYING' || event?.type === 'TIME') {
      tracker.handleTick(currentTime, state === 'TIME' ? 'PLAYING' : state);
      return;
    }
    if (state === 'BUFFERING') {
      tracker.flush('BUFFERING', currentTime);
      return;
    }
    if (state === 'PAUSED' || state === 'ENDED' || state === 'SEEKING') {
      tracker.flush(state, currentTime);
    }
  }, []);

  return {
    progress,
    saveWarning,
    accessError,
    playerEnded,
    playerUnavailable,
    handlePlaybackEvent,
  };
}
