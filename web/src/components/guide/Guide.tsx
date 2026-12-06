"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  AUTOPILOT,
  EXAMPLE_ADDRESS,
  JOURNEY,
  STEPS,
  STEP_ORDER,
  explainText,
  guideVisible,
  pageForPath,
  reopenVisible,
  stepBody,
  stepForPage,
  stepStatus,
  typeSequence,
  type GuideEvent,
  type PageCtx,
  type StepId,
} from "./model";
import { dispatch, guideSession, loadEnv, useGuideState, useHydrated } from "./store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Kbd } from "@/components/ui/kbd";
import { Progress } from "@/components/ui/progress";
import "./guide.css";

/*
 * The LIVE guide. One next action at a time: a pulsing beacon on the target + a compact callout.
 * It advances on the reader's real actions (document-level input/click/submit listeners, the
 * search list appearing, the route changing, sections entering view via IntersectionObserver).
 * Each step also has a "do it for me" button (the autopilot) that types, clicks and scrolls the way a
 * person would, visibly, and only ever after a click on that button. The beacon and ring never block a click.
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
  return { step, visible: guideVisible(env, state, guideSession()) && step !== null, reopen: reopenVisible(env) && step !== null };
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

/* ------------------------------ the autopilot ------------------------------ */

/** While the autopilot acts, the passive listeners stay quiet: the autopilot emits the events it means. */
let piloting = false;
/** The step whose explanation is on screen: scrolling must not move the reader on until they press Next. */
let explaining: StepId | null = null;

const sleep = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
async function waitFor<T>(fn: () => T | null | undefined | false, ms = 4000): Promise<T | null> {
  const t0 = Date.now();
  while (Date.now() - t0 < ms) {
    const v = fn();
    if (v) return v;
    await sleep(100);
  }
  return null;
}

/** Set an input's value the way typing does, so React's onChange (and the search) runs. */
function setValue(el: HTMLInputElement, v: string) {
  const set = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set;
  set?.call(el, v);
  el.dispatchEvent(new Event("input", { bubbles: true }));
}

/** Scroll so the element's top sits just under the sticky masthead (or centred). */
function scrollToEl(el: Element, reduce: boolean, block: "top" | "center" = "top") {
  const mast = document.querySelector(".masthead")?.getBoundingClientRect().height ?? 64;
  const r = el.getBoundingClientRect();
  const y = block === "center" ? r.top + window.scrollY - Math.max(mast + 16, (window.innerHeight - r.height) / 2) : r.top + window.scrollY - mast - 16;
  window.scrollTo({ top: Math.max(0, y), behavior: reduce ? "auto" : "smooth" });
  return settle(reduce);
}

/** Resolve once the page has stopped scrolling (a long smooth scroll can take over a second). */
async function settle(reduce: boolean) {
  await sleep(reduce ? 60 : 200);
  let last = -1;
  for (let i = 0; i < 25 && window.scrollY !== last; i++) {
    last = window.scrollY;
    await sleep(120);
  }
}

function flash(el: Element | null) {
  if (!el) return;
  el.classList.remove("gd-flash");
  void (el as HTMLElement).offsetWidth;
  el.classList.add("gd-flash");
  setTimeout(() => el.classList.remove("gd-flash"), 2600);
}

const ENABLED_OPTION = '[role="listbox"] [role="option"]:not([aria-disabled="true"])';

/** The result page describes itself in data attributes, so the guide's words match the screen. */
function readCtx(): PageCtx | null {
  const root = document.querySelector<HTMLElement>("[data-guide-ctx]");
  if (!root) return null;
  const d = root.dataset;
  const scen = document.querySelector<HTMLElement>('[data-guide="scenario-result"]');
  const median = document.querySelector('[data-guide="median"]')?.textContent?.trim();
  return {
    modeled: d.modeled === "1",
    verdict: d.verdict,
    state: d.state,
    estimate: d.estimate,
    range: d.range,
    comps: d.comps ? Number(d.comps) : 0,
    median: median || undefined,
    sqft: d.sqft || undefined,
    route: d.route || undefined,
    deadline: d.deadline || undefined,
    needsDate: d.needsDate || undefined,
    scenSqft: scen?.dataset.sqft,
    scenValue: scen?.dataset.value,
    scenChange: scen?.dataset.change,
  };
}

type Outcome = { explain?: string; ring?: string } | void;

/** Perform one step for the reader. Resolves when the step's action is complete. */
async function runAutopilot(step: StepId, reduce: boolean): Promise<Outcome> {
  const def = STEPS[step];
  switch (step) {
    case "type": {
      const el = find(def.target) as HTMLInputElement | null;
      if (!el) return;
      const r = el.getBoundingClientRect();
      if (r.top < 60 || r.bottom > window.innerHeight - 40) await scrollToEl(el, reduce, "center");
      el.focus();
      for (const v of typeSequence(EXAMPLE_ADDRESS, reduce)) {
        setValue(el, v);
        if (!reduce) await sleep(70);
      }
      await waitFor(() => document.querySelector(ENABLED_OPTION), 6000);
      return;
    }
    case "pick": {
      const input = find(STEPS.type.target) as HTMLInputElement | null;
      for (let round = 0; round < 3; round++) {
        input?.focus();
        const opt = await waitFor(() => {
          const all = [...document.querySelectorAll<HTMLElement>(ENABLED_OPTION)];
          const q = (input?.value ?? "").trim().toLowerCase();
          return all.find((o) => o.dataset.kind === "home" && q && o.textContent?.toLowerCase().startsWith(q)) ?? all[0];
        }, 5000);
        if (!opt) return;
        opt.scrollIntoView({ block: "nearest" });
        opt.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
        await sleep(reduce ? 0 : 500);
        const street = opt.dataset.kind === "street";
        opt.click();
        if (!street) return;
        // a street opens its list of homes; wait for it, then pick the home
        await sleep(400);
      }
      return;
    }
    case "verdict":
    case "sales": {
      const el = find(def.target);
      if (!el) return;
      await scrollToEl(el, reduce);
      flash(step === "verdict" ? (el.querySelector(".verdict") ?? el) : el);
      return { explain: explainText(step, readCtx()) };
    }
    case "next": {
      const ctx = readCtx();
      const sec = find(def.target);
      if (!sec) return;
      const ask = ctx?.needsDate ? sec.querySelector<HTMLElement>(".ask") : null;
      const focus = ask ?? sec.querySelector(".deadline") ?? sec;
      await scrollToEl(ask ? focus : sec, reduce);
      flash(focus);
      return { explain: explainText("next", ctx), ring: ask ? '[data-guide="next-step"] .ask' : '[data-guide="next-step"] .deadline' };
    }
    case "sqft": {
      const el = find(def.target) as HTMLInputElement | null;
      if (!el) return;
      const alt = el.dataset.alt;
      await scrollToEl(el, reduce, "center");
      if (!alt) {
        el.focus();
        return { explain: "This home has no size on record to start from. Type your own figure in the box." };
      }
      el.focus();
      for (const v of typeSequence(alt, reduce)) {
        setValue(el, v);
        if (!reduce) await sleep(90);
      }
      emit({ type: "sqft-input" });
      return;
    }
    case "rerun": {
      const btn = find(def.target) as HTMLButtonElement | null;
      const input = find(STEPS.sqft.target) as HTMLInputElement | null;
      if (!btn) return;
      await scrollToEl(btn, reduce, "center");
      const want = (input?.value ?? "").replace(/[^0-9]/g, "");
      btn.click();
      const t0 = Date.now();
      await waitFor(
        () =>
          document.querySelector(`[data-guide="scenario-result"][data-sqft-raw="${want}"]`) ||
          document.getElementById("sqft-err") ||
          (!btn.disabled && Date.now() - t0 > 2500 ? btn : null),
        12000,
      );
      const res = document.querySelector('[data-guide="scenario-result"]');
      if (res) {
        await scrollToEl(res, reduce);
        flash(res);
      }
      return { explain: explainText("rerun", readCtx()), ring: '[data-guide="scenario-result"]' };
    }
    case "brief": {
      const a = find(def.target) as HTMLAnchorElement | null;
      if (!a) return;
      await scrollToEl(a, reduce, "center");
      await sleep(reduce ? 0 : 300);
      emit({ type: "brief-open" });
      a.click();
      return;
    }
    default:
      return;
  }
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
      if (piloting) return;
      const t = e.target as HTMLInputElement | null;
      if (matchesAny(t, STEPS.type.target)) emit({ type: "search-input", length: t!.value.trim().length });
      else if (matchesAny(t, STEPS.sqft.target)) emit({ type: "sqft-input" });
    };
    const onClick = (e: MouseEvent) => {
      if (piloting) return;
      const t = e.target as Element | null;
      if (closestAny(t, STEPS.rerun.target)) emit({ type: "rerun" });
      else if (closestAny(t, STEPS.brief.target)) emit({ type: "brief-open" });
    };
    const onSubmit = (e: Event) => {
      if (piloting) return;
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
      if (piloting) return;
      const n = document.querySelectorAll(STEPS.pick.target[1]).length;
      if (n !== last) {
        last = n;
        emit({ type: "options", count: n });
      }
    }, 150);
    return () => clearInterval(t);
  }, [step]);

  // A result-page step whose section this property doesn't have (no sales, no living-area test): move past it.
  useEffect(() => {
    if (!step || STEPS[step].page !== "result" || !STEPS[step].target.length) return;
    const t = setTimeout(() => {
      if (!find(STEPS[step].target) && pageForPath(window.location.pathname) === "result") emit({ type: "skip" });
    }, 900);
    return () => clearTimeout(t);
  }, [step]);

  // Scrolling the next section into view moves the reader on (after a short dwell on the current one).
  useEffect(() => {
    const watch: Partial<Record<StepId, StepId>> = { verdict: "sales", sales: "sqft", next: "brief" };
    const want = step ? watch[step] : undefined;
    if (!want) return;
    const go = () => !piloting && explaining !== step && Date.now() - enteredAt.current > 1200 && emit({ type: "inview", step: want });
    let io: IntersectionObserver | null = null;
    let observed: Element | null = null;
    const hook = () => {
      // For "sqft" watch the whole part D section, so the reader sees the input with its context.
      const el = want === "sqft" ? (find(STEPS.sqft.target)?.closest("section") ?? find(STEPS.sqft.target)) : find(STEPS[want].target);
      if (!el || el === observed) return;
      io?.disconnect();
      observed = el;
      io = new IntersectionObserver((entries) => entries.some((x) => x.isIntersecting) && go(), { rootMargin: "0px 0px -35% 0px", threshold: 0 });
      io.observe(el);
    };
    hook();
    const t = setInterval(hook, 500);
    // Re-check after the dwell even if nothing scrolls.
    const d = setTimeout(() => {
      if (observed) {
        const r = observed.getBoundingClientRect();
        if (r.top < window.innerHeight * 0.65 && r.bottom > 0) go();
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
        <span className="gd-dot" aria-hidden="true" /> Show the guide
      </Button>
    ) : null;
  }
  return <Callout step={step} />;
}

/** On a result page reached without the guide (a shared link, a hidden guide): one friendly way to start it at the verdict. */
export function GuideStart() {
  const pathname = usePathname() ?? "/";
  const state = useGuideState();
  const hydrated = useHydrated();
  if (!hydrated) return null;
  const page = pageForPath(pathname);
  if (page !== "result") return null;
  const step = stepForPage(state.step, page);
  if (guideVisible(loadEnv(), state, guideSession()) && step !== null) return null;
  return (
    <Button variant="outline" className="gd-start" data-guide="start" onClick={() => dispatch({ type: "start", step: "verdict" })}>
      <span className="gd-dot" aria-hidden="true" /> New here? Let me walk you through it
    </Button>
  );
}

/* ------------------------------ beacon + callout ------------------------------ */

function Callout({ step }: { step: StepId }) {
  const def = STEPS[step];
  const auto = step === "done" ? null : AUTOPILOT[step];
  const [box, setBox] = useState<Box | null>(null);
  const [anchor, setAnchor] = useState<Box | null>(null);
  const [h, setH] = useState(220);
  const [busy, setBusy] = useState<StepId | null>(null);
  const [said, setSaid] = useState<{ step: StepId; text: string; ring?: string } | null>(null);
  const [self, setSelf] = useState(false);
  const [ctx, setCtx] = useState<PageCtx | null>(null);
  const ref = useRef<HTMLElement>(null);
  const narrow = useMedia("(max-width: 640px)");
  const reduce = useMedia("(prefers-reduced-motion: reduce)");
  const shown = said && said.step === step ? said : null;
  useEffect(() => {
    explaining = shown ? step : null;
    return () => {
      explaining = null;
    };
  }, [shown, step]);
  const ringSel = shown?.ring ? [shown.ring, ...def.target] : def.target;

  useEffect(() => {
    if (!ringSel.length) return;
    let raf = 0;
    const measure = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const el = find(ringSel);
        const b = el ? toBox(el.getBoundingClientRect()) : null;
        setBox((p) => (same(p, b) ? p : b));
        // For "pick", the callout sits beside the whole list so it never covers another match.
        // For "type", it sits under the whole search block so the hint line stays readable.
        const a = (step === "pick" ? el?.closest('[role="listbox"]') : step === "type" ? el?.closest('[data-guide="search"]') : null) as HTMLElement | null;
        const ab = a ? toBox(a.getBoundingClientRect()) : b;
        setAnchor((p) => (same(p, ab) ? p : ab));
        const ch = ref.current?.getBoundingClientRect().height;
        if (ch) setH((p) => (Math.abs(p - ch) < 1 ? p : ch));
        const c = readCtx();
        setCtx((p) => (JSON.stringify(p) === JSON.stringify(c) ? p : c));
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
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [def, step, shown?.ring]);

  const vw = typeof window === "undefined" ? 1440 : window.innerWidth;
  const vh = typeof window === "undefined" ? 900 : window.innerHeight;
  const onScreen = !!box && box.top < vh - 40 && box.top + box.height > 40;
  const below = !!box && box.top + box.height < 0;

  // Placement: docked on phones or when the target is off screen; otherwise beside the anchor.
  const W = Math.min(360, vw - 32);
  let pos: React.CSSProperties | undefined;
  let side: "below" | "above" | "right" | "dock" | "dock-top" | "corner" = "dock";
  // The band the reader must see: the top of the target (its heading), never covered by the callout.
  const band = box && onScreen ? { top: box.top, bottom: Math.min(box.top + box.height, box.top + 140), left: box.left, right: box.left + box.width } : null;
  const hits = (r: { top: number; bottom: number; left: number; right: number }) =>
    !!band && Math.min(r.bottom, band.bottom) > Math.max(r.top, band.top) && Math.min(r.right, band.right) > Math.max(r.left, band.left);
  const mastH = 72;
  if (narrow) {
    // Phones: dock at the bottom, unless that would cover the top of what the guide points at.
    if (hits({ top: vh - h - 12, bottom: vh, left: 0, right: vw })) side = "dock-top";
  } else if (onScreen && anchor) {
    const a = anchor;
    if (step === "pick" && a.left + a.width + 20 + W < vw - 16) {
      side = "right";
      pos = { top: Math.max(16, Math.min(a.top, vh - 260)), left: a.left + a.width + 20 };
    } else {
      const roomBelow = vh - (a.top + Math.min(a.height, vh)) - 20;
      const tall = a.height > vh * 0.5;
      side = tall ? "dock" : roomBelow > h + 20 && step !== "pick" ? "below" : a.top > h + 40 ? "above" : "dock";
      const left = Math.max(16, Math.min((box ?? a).left, vw - W - 16));
      if (side === "below") pos = { top: a.top + a.height + 16, left };
      if (side === "above") pos = { bottom: vh - a.top + 16, left };
    }
  }

  if (!narrow && side === "dock" && hits({ top: vh - h - 24, bottom: vh - 24, left: vw - W - 24, right: vw - 24 })) {
    // Wide screens, docked: move to whichever corner leaves the target's heading clear.
    const corners: [React.CSSProperties, { top: number; bottom: number; left: number; right: number }][] = [
      [{ bottom: 24, left: 24 }, { top: vh - h - 24, bottom: vh - 24, left: 24, right: 24 + W }],
      [{ top: mastH + 12, right: 24 }, { top: mastH + 12, bottom: mastH + 12 + h, left: vw - W - 24, right: vw - 24 }],
      [{ top: mastH + 12, left: 24 }, { top: mastH + 12, bottom: mastH + 12 + h, left: 24, right: 24 + W }],
    ];
    const free = corners.find(([, r]) => !hits(r));
    if (free) {
      side = "corner";
      pos = free[0];
    }
  }
  const idx = STEP_ORDER.indexOf(step);
  const total = STEP_ORDER.length - 1;
  const showMe = () => {
    const el = find(ringSel);
    if (el) void scrollToEl(el, reduce, "center");
  };
  const big = !!box && (box.height > 140 || box.width > 520);

  const doIt = async () => {
    if (!auto || busy) return;
    setBusy(step);
    setSelf(false);
    piloting = true;
    let out: Outcome;
    try {
      out = await runAutopilot(step, reduce);
    } finally {
      piloting = false;
      setBusy(null);
    }
    if (out?.explain) setSaid({ step, text: out.explain, ring: out.ring });
  };
  const myself = () => {
    setSelf(true);
    const el = find(def.target);
    if (el instanceof HTMLInputElement) el.focus();
    else if (el && !onScreen) void scrollToEl(el, reduce, "center");
  };
  const keepFocus = (e: React.MouseEvent) => e.preventDefault();
  const working = busy === step;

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
      <aside ref={ref} className="gd-callout" data-side={side} data-step={step} style={pos ? { ...pos, width: W } : undefined} aria-label="Guide">
        <div className="gd-top">
          <Badge variant="outline" className="gd-badge">
            {def.journey === "complete" ? "Done" : `Step ${idx + 1} of ${total}`}
          </Badge>
          <Button variant="ghost" size="icon-sm" className="gd-x" aria-label="Hide the guide" title="Hide the guide" onClick={() => dispatch({ type: "open", value: false })}>
            {"×"}
          </Button>
        </div>
        <div aria-live="polite" aria-atomic="true">
          <p className="gd-title">{def.title}</p>
          <p className="gd-body">{shown ? shown.text : stepBody(step, ctx)}</p>
        </div>
        {def.doThis && !shown && (
          <p className="gd-do">
            <span aria-hidden="true">{below ? "↑" : !onScreen && box ? "↓" : "→"}</span> {working ? "Doing it for you…" : self ? `Your turn: ${def.doThis.charAt(0).toLowerCase()}${def.doThis.slice(1)}` : def.doThis}
            {step === "pick" && !working && (
              <span className="gd-keys">
                or <Kbd>↓</Kbd> <Kbd>Enter</Kbd>
              </span>
            )}
          </p>
        )}
        {auto && (
          <div className="gd-auto">
            {shown ? (
              <Button className="gd-primary" data-guide-auto="next" onMouseDown={keepFocus} onClick={() => emit({ type: "skip" })}>
                Next step →
              </Button>
            ) : (
              <>
                <Button className="gd-primary" data-guide-auto={step} onMouseDown={keepFocus} onClick={doIt} disabled={working} aria-busy={working || undefined}>
                  {working ? "Working…" : auto.label}
                </Button>
                {!self && (
                  <button type="button" className="gd-self" onClick={myself} disabled={working}>
                    I&rsquo;ll do it myself
                  </button>
                )}
              </>
            )}
          </div>
        )}
        <div className="gd-actions">
          {box && !onScreen && !working && (
            <Button size="sm" variant="outline" className="gd-btn" onClick={showMe}>
              Show me where
            </Button>
          )}
          {step === "done" ? (
            <Button size="sm" variant="outline" className="gd-btn" onClick={() => dispatch({ type: "reset" })}>
              Start over
            </Button>
          ) : (
            <>
              <Button size="sm" variant="ghost" className="gd-btn" onClick={() => emit({ type: "back" })} disabled={working || def.page === "landing" || step === "verdict"}>
                Back
              </Button>
              <Button size="sm" variant="ghost" className="gd-btn" onClick={() => emit({ type: "skip" })} disabled={working || def.page === "landing"}>
                Skip
              </Button>
              <Button size="sm" variant="ghost" className="gd-btn" onClick={() => dispatch({ type: "open", value: false })}>
                Hide
              </Button>
            </>
          )}
        </div>
      </aside>
    </>
  );
}
