/**
 * Bounded SSE connection helper — one EventSource per logical key, visibility-aware,
 * exponential backoff reconnect without stacking native + custom loops.
 */

/**
 * @param {object} options
 * @param {string} options.url
 * @param {(payload: object) => void} options.onSnapshot
 * @param {(code: string|null) => void} [options.onAuth]
 * @param {(status: 'sse'|'polling'|'auth'|'connecting') => void} [options.onStatus]
 * @param {string} [options.snapshotEvent='snapshot']
 * @param {string} [options.authEvent='auth']
 * @returns {() => void} cleanup
 */
export function connectManagedEventSource({
  url,
  onSnapshot,
  onAuth,
  onStatus,
  snapshotEvent = 'snapshot',
  authEvent = 'auth',
  maxBackoffMs = 30_000,
  initialBackoffMs = 2_000,
}) {
  if (typeof window === 'undefined' || typeof EventSource === 'undefined') {
    onStatus?.('polling');
    return () => {};
  }

  let es;
  let backoff = initialBackoffMs;
  let timer;
  let stopped = false;

  const closeEs = () => {
    try {
      es?.close();
    } catch {
      /* ignore */
    }
    es = undefined;
  };

  const connect = () => {
    if (stopped || document.hidden) return;
    if (es && es.readyState !== EventSource.CLOSED) return;
    closeEs();
    try {
      es = new EventSource(url);
      onStatus?.('connecting');
      es.addEventListener(snapshotEvent, (event) => {
        try {
          const payload = JSON.parse(event.data);
          onSnapshot?.(payload);
          onStatus?.('sse');
          backoff = initialBackoffMs;
        } catch {
          /* ignore malformed */
        }
      });
      es.addEventListener(authEvent, (event) => {
        onStatus?.('auth');
        closeEs();
        let code = null;
        try {
          code = JSON.parse(event.data)?.code || null;
        } catch {
          /* ignore */
        }
        onAuth?.(code);
      });
      // Close before scheduling reconnect so the browser's native EventSource
      // auto-reconnect cannot race our custom backoff timer.
      es.onerror = () => {
        closeEs();
        onStatus?.('polling');
        backoff = Math.min(backoff * 2, maxBackoffMs);
        if (timer) window.clearTimeout(timer);
        if (!stopped && !document.hidden) {
          timer = window.setTimeout(connect, backoff);
        }
      };
    } catch {
      onStatus?.('polling');
    }
  };

  const onVis = () => {
    if (document.hidden) {
      closeEs();
      if (timer) window.clearTimeout(timer);
      timer = undefined;
      return;
    }
    connect();
  };

  connect();
  document.addEventListener('visibilitychange', onVis);

  return () => {
    stopped = true;
    document.removeEventListener('visibilitychange', onVis);
    closeEs();
    if (timer) window.clearTimeout(timer);
  };
}
