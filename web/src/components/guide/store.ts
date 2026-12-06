"use client";

import { useSyncExternalStore } from "react";
import { EMPTY, STORAGE_KEY, parseState, reduce, type Action, type GuideState, type Session } from "./model";

/** localStorage-backed guide flags (open/dismissed + the step reached; no addresses), shared through useSyncExternalStore. Blocked storage degrades to memory. */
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

/**
 * This visit's own choice (not persisted): the reader hid the guide (beats ?guide=1 until they re-open it), or
 * started it themselves with a button (beats ?guide=0 and automation, since they asked).
 */
let sessionNow: Session = null;
export const guideSession = () => sessionNow;

export function dispatch(a: Action) {
  load();
  const was = sessionNow;
  if (a.type === "open") sessionNow = a.value ? "started" : "hidden";
  if (a.type === "start") sessionNow = "started";
  let next = reduce(state, a);
  // A session-only hide/re-open still needs a new snapshot so subscribers re-render.
  if (next === state && sessionNow !== was) next = { ...state };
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

/**
 * The environment at the page load that started this session. ?guide=1 has to survive client-side
 * navigation (the result page rewrites its own query string), so the first read is kept.
 */
// Read at module load, before any page effect (the result page's replaceState) can drop ?guide= from the URL.
let env0: { webdriver: boolean; search: string } | null = typeof window === "undefined" ? null : readEnv();
export function loadEnv(): { webdriver: boolean; search: string } {
  if (typeof window === "undefined") return { webdriver: true, search: "" };
  const now = readEnv();
  if (!env0) env0 = now;
  // A fresh ?guide= on the current URL wins over the one the session started with.
  return /[?&](guide|tour)=/.test(now.search) ? now : env0;
}
