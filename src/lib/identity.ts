"use client";

import { useSyncExternalStore } from "react";

/**
 * Who am I in this room? No accounts, no auth — a rep id in localStorage,
 * scoped per room code so two tabs on the same machine can be two people
 * (which is exactly how the concurrency test is run).
 *
 * localStorage is an external store, so it is subscribed to rather than copied
 * into state. That is what lets the server render a room page it knows nothing
 * about without a hydration mismatch.
 */

const key = (code: string) => `ww:rep:${code.toUpperCase()}`;
const hostKey = (code: string) => `ww:host:${code.toUpperCase()}`;

const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((l) => l());
}

function subscribe(onChange: () => void) {
  listeners.add(onChange);
  // Another tab in the same room.
  window.addEventListener("storage", onChange);
  return () => {
    listeners.delete(onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function rememberRep(code: string, repId: string, isHost = false) {
  try {
    localStorage.setItem(key(code), repId);
    if (isHost) localStorage.setItem(hostKey(code), "1");
  } catch {
    /* private browsing */
  }
  emit();
}

export function recallRep(code: string): string | null {
  try {
    return localStorage.getItem(key(code));
  } catch {
    return null;
  }
}

export function isHostClient(code: string): boolean {
  try {
    return localStorage.getItem(hostKey(code)) === "1";
  } catch {
    return false;
  }
}

export function forgetRep(code: string) {
  try {
    localStorage.removeItem(key(code));
    localStorage.removeItem(hostKey(code));
  } catch {
    /* ignore */
  }
  emit();
}

/** The rep id stored for this room, or null on the server and before hydration. */
export function useRepId(code: string) {
  return useSyncExternalStore(
    subscribe,
    () => recallRep(code),
    () => null
  );
}

export function useIsHost(code: string) {
  return useSyncExternalStore(
    subscribe,
    () => isHostClient(code),
    () => false
  );
}

const noop = () => () => {};

/** False during the server render and the first client render, true after. */
export function useHydrated() {
  return useSyncExternalStore(
    noop,
    () => true,
    () => false
  );
}
