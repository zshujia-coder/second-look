"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { JOURNEY, STEPS, STEP_ORDER, guideVisible, pageForPath, reopenVisible, stepForPage, stepStatus, type GuideEvent, type StepId } from "./model";
import { dispatch, hiddenThisSession, loadEnv, useGuideState, useHydrated } from "./store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Progress } from "@/components/ui/progress";
import "./guide.css";

/*
 * The LIVE guide. One next action at a time: a pulsing beacon on the target + a compact callout.
 * It advances on the reader's real actions (document-level input/click/submit listeners, the
 * search list appearing, the route changing, sections entering view via IntersectionObserver).
 * It never takes focus and never blocks a click: the beacon and ring are pointer-events:none.
 */

const emit = (event: GuideEvent) => dispatch({ type: "event", event });

function find(selectors: string[]): HTMLElement | null {
  for (const s of selectors) {
    const el = document.querySelector<HTMLElement>(s);
    if (el) return el;
  }
  return null;
}

const matchesAny = (el: Element | null, selectors: string[]) => !!el && selectors.some((s) => el.matches(s));
const closestAny = (el: Element | null, selectors: string[]) => {
  for (const s of selectors) {
    const c = el?.closest(s);
    if (c) return c;
  }
  return null;
};

/** The live step for the current page, or null when the guide has nothing to say here. */
function useLiveStep(): { step: StepId | null; visible: boolean; reopen: boolean } {
  const pathname = usePathname() ?? "/";
  const state = useGuideState();
  const hydrated = useHydrated();
  if (!hydrated) return { step: null, visible: false, reopen: false };
  const env = loadEnv();
  const page = pageForPath(pathname);
  const step = stepForPage(state.step, page);
  return { step, visible: guideVisible(env, state, hiddenThisSession()) && step !== null, reopen: reopenVisible(env) && step !== null };
}

/* ------------------------------ progress (Find → Verdict → Sales → Fix → Appeal) ------------------------------ */

/** The slim progress indicator, live from the step machine. Rendered in-page by the landing and result pages. */
export function Journey() {
  const pathname = usePathname() ?? "/";
  const state = useGuideState();
  const hydrated = useHydrated();
  const page = pageForPath(pathname);
  const step = (hydrated ? stepForPage(state.step, page) : null) ?? (page === "result" ? "verdict" : "type");
  const current = STEPS[step].journey;
  const i = current === "complete" ? JOURNEY.length : JOURNEY.findIndex((s) => s.id === current);
  return (
    <nav className="journey gd-journey" aria-label="Your progress" data-guide="journey">
      <ol>
        {JOURNEY.map((s, n) => {
          const st = stepStatus(s.id, current);
          return (
            <li key={s.id} data-status={st} aria-current={st === "current" ? "step" : undefined}>
              <span>
                <span className="j-num" aria-hidden="true">
                  {st === "done" ? "✓" : n + 1}
                </span>
                <span className="j-lab">{s.label}</span>
                {st === "done" && <span className="sr-only"> (done)</span>}
              </span>
            </li>
          );
        })}
      </ol>
      <Progress className="gd-progress" aria-label="Journey progress" value={(Math.max(0, i) / JOURNEY.length) * 100} />
    </nav>
  );
}

/* ------------------------------ the layer ------------------------------ */

type Box = { top: number; left: number; width: number; height: number };
const toBox = (r: DOMRect): Box => ({ top: r.top, left: r.left, width: r.width, height: r.height });
const same = (a: Box | null, b: Box | null) =>
  a === b || (!!a && !!b && Math.abs(a.top - b.top) < 0.5 && Math.abs(a.left - b.left) < 0.5 && Math.abs(a.width - b.width) < 0.5 && Math.abs(a.height - b.height) < 0.5);

const subscribeMq = (q: string) => (cb: () => void) => {
  const m = window.matchMedia(q);
  m.addEventListener("change", cb);
  return () => m.removeEventListener("change", cb);
};
function useMedia(q: string): boolean {
  return useSyncExternalStore(subscribeMq(q), () => window.matchMedia(q).matches, () => false);
}

/** Mounted once in the root layout. */
export function GuideLayer() {
  const pathname = usePathname() ?? "/";
  const { step, visible, reopen } = useLiveStep();
  const enteredAt = useRef(0);

  // Route changes drive the page-level transitions.
  useEffect(() => {
    emit({ type: "route", path: pathname });
  }, [pathname]);

  useEffect(() => {
    enteredAt.current = Date.now();
  }, [step]);

  // The reader's real actions, observed without intercepting anything.
  useEffect(() => {
    const onInput = (e: Event) => {
      const t = e.target as HTMLInputElement | null;
      if (matchesAny(t, STEPS.type.target)) emit({ type: "search-input", length: t!.value.trim().length });
      else if (matchesAny(t, STEPS.sqft.target)) emit({ type: "sqft-input" });
    };
    const onClick = (e: MouseEvent) => {
      const t = e.target as Element | null;
      if (closestAny(t, STEPS.rerun.target)) emit({ type: "rerun" });
      else if (closestAny(t, STEPS.brief.target)) emit({ type: "brief-open" });
    };
    const onSubmit = (e: Event) => {
      const f = e.target as HTMLFormElement | null;
      if (f && STEPS.sqft.target.some((s) => f.querySelector(s))) emit({ type: "rerun" });
    };
    document.addEventListener("input", onInput, true);
    document.addEventListener("click", onClick, true);
    document.addEventListener("submit", onSubmit, true);
    return () => {
      document.removeEventListener("input", onInput, true);
      document.removeEventListener("click", onClick, true);
      document.removeEventListener("submit", onSubmit, true);
    };
  }, []);

  // The search list appearing / emptying (landing only).
  useEffect(() => {
    if (step !== "type" && step !== "pick") return;
    let last = -1;
    const t = setInterval(() => {
      const n = document.querySelectorAll(STEPS.pick.target[1]).length;
      if (n !== last) {
        last = n;
        emit({ type: "options", count: n });
      }
    }, 150);
    return () => clearInterval(t);
  }, [step]);

  // Scrolling the next section into view moves the reader on (after a short dwell on the current one).
  useEffect(() => {
    const watch: Partial<Record<StepId, StepId>> = { verdict: "sales", sales: "sqft", next: "brief" };
    const want = step ? watch[step] : undefined;
    if (!want) return;
    let io: IntersectionObserver | null = null;
    let observed: Element | null = null;
    const hook = () => {
      // For "sqft" watch the whole part D section, so the reader sees the input with its context.
      const el = want === "sqft" ? (find(STEPS.sqft.target)?.closest("section") ?? find(STEPS.sqft.target)) : find(STEPS[want].target);
      if (!el || el === observed) return;
      io?.disconnect();
      observed = el;
      io = new IntersectionObserver(
        (entries) => {
          if (entries.some((x) => x.isIntersecting) && Date.now() - enteredAt.current > 1200) emit({ type: "inview", step: want });
        },
        { rootMargin: "0px 0px -35% 0px", threshold: 0 },
      );
      io.observe(el);
    };
    hook();
    const t = setInterval(hook, 500);
    // Re-check after the dwell even if nothing scrolls.
    const d = setTimeout(() => {
      if (observed) {
        const r = observed.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.65 && r.bottom > 0) emit({ type: "inview", step: want });
      }
    }, 1300);
    return () => {
      clearInterval(t);
      clearTimeout(d);
      io?.disconnect();
    };
  }, [step]);

  if (!step) return null;
  if (!visible) {
    return reopen ? (
      <Button variant="outline" className="gd-reopen" onClick={() => dispatch({ type: "open", value: true })}>
        <span className="gd-dot" aria-hidden="true" /> Guide
      </Button>
    ) : null;
  }
  return <Callout step={step} />;
}

/* ------------------------------ beacon + callout ------------------------------ */

function Callout({ step }: { step: StepId }) {
  const def = STEPS[step];
  const [box, setBox] = useState<Box | null>(null);
  const [anchor, setAnchor] = useState<Box | null>(null);
  const narrow = useMedia("(max-width: 640px)");
  const reduce = useMedia("(prefers-reduced-motion: reduce)");

  useEffect(() => {
    if (!def.target.length) return;
    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = find(def.target);
        const b = el ? toBox(el.getBoundingClientRect()) : null;
        setBox((p) => (same(p, b) ? p : b));
        // For "pick", the callout sits beside the whole list so it never covers another match.
        // For "type", it sits under the whole search block so the hint line stays readable.
        const a = (step === "pick" ? el?.closest('[role="listbox"]') : step === "type" ? el?.closest('[data-guide="search"]') : null) as HTMLElement | null;
        const ab = a ? toBox(a.getBoundingClientRect()) : b;
        setAnchor((p) => (same(p, ab) ? p : ab));
      });
    };
    measure();
    const t = setInterval(measure, 200);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, { passive: true, capture: true });
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(t);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure, true);
    };
  }, [def, step]);

  const vw = typeof window === "undefined" ? 1440 : window.innerWidth;
  const vh = typeof window === "undefined" ? 900 : window.innerHeight;
  const onScreen = !!box && box.top < vh - 40 && box.top + box.height > 40;
  const below = !!box && box.top + box.height < 0;

  // Placement: docked at the bottom on phones or when the target is off screen; otherwise beside the anchor.
  const W = Math.min(360, vw - 32);
  let pos: React.CSSProperties | undefined;
  let side: "below" | "above" | "right" | "dock" = "dock";
  if (!narrow && onScreen && anchor) {
    const a = anchor;
    if (step === "pick" && a.left + a.width + 20 + W < vw - 16) {
      side = "right";
      pos = { top: Math.max(16, Math.min(a.top, vh - 260)), left: a.left + a.width + 20 };
    } else {
      const roomBelow = vh - (a.top + Math.min(a.height, vh)) - 20;
      const tall = a.height > vh * 0.5;
      side = tall ? "dock" : roomBelow > 220 && step !== "pick" ? "below" : a.top > 240 ? "above" : "dock";
      const left = Math.max(16, Math.min((box ?? a).left, vw - W - 16));
      if (side === "below") pos = { top: a.top + a.height + 16, left };
      if (side === "above") pos = { bottom: vh - a.top + 16, left };
    }
  }

  const idx = STEP_ORDER.indexOf(step);
  const total = STEP_ORDER.length - 1;
  const showMe = () => find(def.target)?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
  const big = !!box && (box.height > 140 || box.width > 520);

  return (
    <>
      {box && onScreen && (
        <>
          <div
            className="gd-ring"
            data-big={big ? "1" : undefined}
            aria-hidden="true"
            style={{ top: box.top - 6, left: box.left - 6, width: box.width + 12, height: Math.min(box.height + 12, vh * 2) }}
          />
          <span
            className="gd-beacon"
            aria-hidden="true"
            style={{
              top: big ? box.top + 22 : box.top + box.height / 2,
              left: big ? box.left + box.width - 22 : Math.min(box.left + box.width - 18, vw - 18),
            }}
          />
        </>
      )}
      <aside className="gd-callout" data-side={side} style={pos ? { ...pos, width: W } : undefined} aria-label="Guide">
        <div className="gd-top">
          <Badge variant="outline" className="gd-badge">
            {def.journey === "complete" ? "Done" : `${JOURNEY.find((j) => j.id === def.journey)?.label} · ${idx + 1} of ${total}`}
          </Badge>
          <Button variant="ghost" size="icon-sm" className="gd-x" aria-label="Hide the guide" onClick={() => dispatch({ type: "open", value: false })}>
            {"×"}
          </Button>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <p className="gd-title">{def.title}</p>
          <p className="gd-body">{def.body}</p>
        </div>
        {def.doThis && (
          <p className="gd-do">
            <span aria-hidden="true">{below ? "↑" : !onScreen && box ? "↓" : "→"}</span> {def.doThis}
            {step === "pick" && (
              <span className="gd-keys">
                or <Kbd>↓</Kbd> <Kbd>Enter</Kbd>
              </span>
            )}
          </p>
        )}
        <div className="gd-actions">
          {box && !onScreen && (
            <Button size="sm" className="gd-btn" onClick={showMe}>
              Show me
            </Button>
          )}
          {step === "done" ? (
            <Button size="sm" variant="outline" className="gd-btn" onClick={() => dispatch({ type: "reset" })}>
              Start over
            </Button>
          ) : (
            <>
              <Button size="sm" variant="ghost" className="gd-btn" onClick={() => emit({ type: "back" })} disabled={def.page === "landing" || step === "verdict"}>
                Back
              </Button>
              <Button size="sm" variant="outline" className="gd-btn" onClick={() => emit({ type: "skip" })} disabled={def.page === "landing"}>
                Skip
              </Button>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
