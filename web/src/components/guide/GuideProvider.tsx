"use client";

import { usePathname } from "next/navigation";
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { shouldContinue, tourForPath, tourParam, type TourName } from "./model";
import { dispatch, readEnv, useGuideState } from "./store";
import { TourLayer } from "./Tour";
import { TourOffer } from "./TourOffer";

type Ctx = {
  tour: TourName | null;
  index: number;
  start: (t?: TourName) => void;
  stop: (how: "done" | "closed") => void;
  go: (i: number) => void;
  /** The tour that belongs on this route, if any. */
  here: TourName | null;
};

const GuideCtx = createContext<Ctx | null>(null);

export function useGuide(): Ctx {
  const c = useContext(GuideCtx);
  if (!c) throw new Error("useGuide outside <GuideProvider>");
  return c;
}

/** Optional variant for components that may render outside the provider (packet page). */
export function useGuideMaybe(): Ctx | null {
  return useContext(GuideCtx);
}

/**
 * Mounted once in the root layout. Owns which tour is running and which step it is on; the
 * persistent bits (offer answered, tours seen, per-home progress) live in store.ts.
 */
export function GuideProvider({ children }: { children: React.ReactNode }) {
  const pathname = usePathname() ?? "/";
  const here = tourForPath(pathname);
  const state = useGuideState();
  const [run, setRun] = useState<{ tour: TourName; index: number } | null>(null);

  // A route change ends whatever tour was on the old page.
  const [lastPath, setLastPath] = useState(pathname);
  if (lastPath !== pathname) {
    setLastPath(pathname);
    if (run) setRun(null);
  }

  // Continue a tour handed over from the previous page, or start one asked for with ?tour=1.
  useEffect(() => {
    if (!here || run) return;
    const env = readEnv();
    if (shouldContinue(env, state, here) || tourParam(env.search) === "on") {
      const t = setTimeout(() => setRun({ tour: here, index: 0 }), 400);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [here, pathname, state.pending]);

  const start = useCallback((t?: TourName) => {
    const tour = t ?? here;
    if (!tour) return;
    dispatch({ type: "offer", value: "accepted" });
    setRun({ tour, index: 0 });
  }, [here]);

  const stop = useCallback(
    (how: "done" | "closed") => {
      if (run) dispatch({ type: "seen", tour: run.tour });
      if (how === "closed") dispatch({ type: "pending", tour: null });
      setRun(null);
    },
    [run],
  );

  const go = useCallback((i: number) => setRun((r) => (r ? { ...r, index: i } : r)), []);

  const value = useMemo<Ctx>(() => ({ tour: run?.tour ?? null, index: run?.index ?? 0, start, stop, go, here }), [run, start, stop, go, here]);

  return (
    <GuideCtx.Provider value={value}>
      {children}
      {run && <TourLayer key={`${run.tour}:${pathname}`} />}
      {!run && here && <TourOffer />}
    </GuideCtx.Provider>
  );
}
