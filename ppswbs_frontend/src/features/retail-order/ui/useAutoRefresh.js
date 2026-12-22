import { useEffect, useRef } from 'react';

export const AUTO_REFRESH_MS = 30000;

/**
 * Session 2026-12-19: GHTK reports through its webhook and the sync job, so an open orders page reads its list again
 * every AUTO_REFRESH_MS while the tab is visible, and right away when the tab is shown or the window regains focus.
 * Paused while `enabled` is false (an action is being saved); one read at a time. The shown list stays while it reads.
 */
export function useAutoRefresh(onRefresh, enabled = true, intervalMs = AUTO_REFRESH_MS) {
  const refreshRef = useRef(onRefresh);
  refreshRef.current = onRefresh;
  const running = useRef(false);

  useEffect(() => {
    if (!enabled) return undefined;
    const poll = async () => {
      if (document.visibilityState === 'hidden' || running.current) return;
      running.current = true;
      try { await refreshRef.current?.(); } finally { running.current = false; }
    };
    const timer = setInterval(poll, intervalMs);
    document.addEventListener('visibilitychange', poll);
    window.addEventListener('focus', poll);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', poll);
      window.removeEventListener('focus', poll);
    };
  }, [enabled, intervalMs]);
}
