"use client";

import { useSyncExternalStore } from "react";
import { EMPTY, STORAGE_KEY, parseState, reduce, type Action, type GuideState } from "./model";

/** localStorage-backed tour flags (no addresses), shared through useSyncExternalStore. Blocked storage degrades to memory. */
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
}

export function dispatch(a: Action) {
  load();
  const next = reduce(state, a);
  if (next === state) return;
  state = next;
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
  } catch {
    /* blocked: keep it in memory */
  }
  listeners.forEach((l) => l());
}

function subscribe(l: () => void) {
  load();
  listeners.add(l);
  return () => {
    listeners.delete(l);
  };
}

export function useGuideState(): GuideState {
  return useSyncExternalStore(
    subscribe,
    () => {
      load();
      return state;
    },
    () => EMPTY,
  );
}

const noop = () => () => {};
export function useHydrated(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}

export function readEnv(): { webdriver: boolean; search: string } {
  if (typeof window === "undefined") return { webdriver: true, search: "" };
  return { webdriver: navigator.webdriver === true, search: window.location.search };
}
