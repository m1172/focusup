import { useEffect, useRef, useState } from 'react';
import { AppState } from 'react-native';

/** Minutes in one sitting before the clean browser closes the app (Pro). */
export const SESSION_LIMIT_OPTIONS = [5, 10, 15, 20, 30] as const;
/** Minutes until YouTube stops by itself (Pro). */
export const SLEEP_TIMER_OPTIONS = [15, 30, 45, 60] as const;

const TICK_MS = 1_000;
/** The most one tick may add: timers stop while the phone sleeps, and that time is not spent in the app. */
const MAX_TICK_MS = 5_000;

/** Time spent in this sitting after one more tick. */
export function addSessionTime(elapsedMs: number, lastTickAt: number, now: number, onScreen: boolean): number {
  return onScreen ? elapsedMs + Math.min(MAX_TICK_MS, Math.max(0, now - lastTickAt)) : elapsedMs;
}

/** Whether this sitting used up its minutes. `sessionKey` changes each time the browser is opened. */
export function useSessionLimitReached(limitMinutes: number | null, counting: boolean, sessionKey: number): boolean {
  const session = useRef({ key: sessionKey, elapsedMs: 0 });
  const [reached, setReached] = useState<{ key: number; limit: number } | null>(null);
  useEffect(() => {
    if (session.current.key !== sessionKey) session.current = { key: sessionKey, elapsedMs: 0 };
    if (!counting) return undefined;
    let lastTickAt = Date.now();
    const timer = setInterval(() => {
      const now = Date.now();
      session.current.elapsedMs = addSessionTime(session.current.elapsedMs, lastTickAt, now, AppState.currentState === 'active');
      lastTickAt = now;
      if (limitMinutes && session.current.elapsedMs >= limitMinutes * 60_000) setReached((old) => old?.key === sessionKey && old.limit === limitMinutes ? old : { key: sessionKey, limit: limitMinutes });
    }, TICK_MS);
    return () => clearInterval(timer);
  }, [counting, limitMinutes, sessionKey]);
  return Boolean(limitMinutes) && reached?.key === sessionKey && reached.limit === limitMinutes;
}
