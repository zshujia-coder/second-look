"use client";

import { useSyncExternalStore } from "react";
import { EMPTY, STORAGE_KEY, parseState, reduce, type Action, type GuideState } from "./model";

/**
 * localStorage-backed guide state, shared by every guide component through useSyncExternalStore.
 * Private browsing / blocked storage degrades to in-memory for the tab. Other tabs stay in sync
 * through the `storage` event.
 */
let state: GuideState = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    state = parseState(window.localStorage.getItem(STORAGE_KEY));
  } catch {
    state = EMPTY;
  }
  window.addEventListener("storage", (e) => {
    if (e.key !== STORAGE_KEY) return;
    state = parseState(e.newValue);
    listeners.forEach((l) => l());
  });
}

export function dispatch(a: Action) {
  load();
  const next = reduce(state, a);
  if (next === state) return;
  state = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: keep it in memory */
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => listeners.delete(l);
}

const getSnapshot = () => {
  load();
  return state;
};
const getServerSnapshot = () => EMPTY;

export function useGuideState(): GuideState {
  return useSyncExternalStore(subscribe, getSnapshot, getServerSnapshot);
}

/** True once mounted on the client: guide UI that depends on stored state renders only then (no hydration mismatch). */
const noop = () => () => {};
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}

export function readEnv(): { webdriver: boolean; search: string } {
  if (typeof window === "undefined") return { webdriver: true, search: "" };
  return { webdriver: navigator.webdriver === true, search: window.location.search };
}
