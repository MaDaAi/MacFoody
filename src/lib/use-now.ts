"use client";

import { useSyncExternalStore } from "react";

/**
 * The visitor's current time, refreshed every minute. Null during the server render and
 * hydration, so callers fall back to the time the page was rendered.
 */
export function useNow(): Date | null {
  const tick = useSyncExternalStore(
    (cb) => {
      const t = setInterval(cb, 60_000);
      return () => clearInterval(t);
    },
    () => Math.floor(Date.now() / 60_000),
    () => -1,
  );
  return tick < 0 ? null : new Date(tick * 60_000);
}
