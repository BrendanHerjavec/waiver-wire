"use client";

/**
 * A single shared 10Hz clock, living outside React.
 *
 * Components read a cached timestamp instead of calling Date.now() while
 * rendering, which keeps render pure and means one interval drives every
 * clock on screen rather than one per component.
 */

let nowSnapshot = 0;
let timer: ReturnType<typeof setInterval> | null = null;
const listeners = new Set<() => void>();

export function subscribeClock(onChange: () => void) {
  listeners.add(onChange);

  if (!timer) {
    nowSnapshot = Date.now();
    timer = setInterval(() => {
      nowSnapshot = Date.now();
      listeners.forEach((l) => l());
    }, 100);
  }

  return () => {
    listeners.delete(onChange);
    if (listeners.size === 0 && timer) {
      clearInterval(timer);
      timer = null;
    }
  };
}

export const getClock = () => nowSnapshot;

/** No wall clock on the server — callers fall back to a static value. */
export const getServerClock = () => 0;
