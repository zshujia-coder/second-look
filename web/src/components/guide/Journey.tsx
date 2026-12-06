"use client";

import { ArrowRight, Check, Compass, CornerDownLeft, RotateCcw } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { scrollToTarget, useNarrow, useReducedMotion } from "./bits";
import { useGuide } from "./GuideProvider";
import { JOURNEY, homeProgress, journeyIndex, nextJourney, stepStatus, type JourneyId } from "./model";
import { dispatch, useGuideState, useHydrated } from "./store";
import { GlossarySheet } from "./Term";

/* ------------------------------ the stepper ------------------------------ */

/**
 * The four-step journey as a horizontal stepper (Stripe / TurboTax anatomy): numbered circle,
 * idle → current (brand) → done (soft brand + check), 1px connectors. Labels collapse to the
 * current step only on phones.
 */
export function JourneySteps({
  current,
  visited,
  onStep,
  layout = "row",
  labels = "all",
  className,
}: {
  current: JourneyId;
  visited: readonly JourneyId[];
  onStep?: (id: JourneyId) => void;
  /** row = compact bar (labels after the circles); grid = four columns, labels under the circles. */
  layout?: "row" | "grid";
  /** row only: "current" shows just the current step's label (the others stay in the accessibility tree). */
  labels?: "all" | "current" | "dots-on-phone";
  className?: string;
}) {
  const grid = layout === "grid";
  return (
    <ol aria-label="Your progress" className={cn(grid ? "grid grid-cols-4 gap-2" : "flex min-w-0 items-center gap-1.5 sm:gap-2", className)}>
      {JOURNEY.map((s, i) => {
        const st = stepStatus(s.id, current, visited);
        const dot = (
          <span
            aria-hidden
            className={cn(
              "grid size-5 shrink-0 place-items-center rounded-full border text-[11px] font-semibold tabular-nums transition-colors duration-(--dur-2)",
              st === "current" && "border-brand bg-brand text-on-brand",
              st === "done" && "border-transparent bg-brand-soft text-brand",
              st === "todo" && "border-line-2 text-ink-2",
            )}
          >
            {st === "done" ? <Check className="size-3" strokeWidth={2.75} /> : i + 1}
          </span>
        );
        const state = <span className="sr-only">{st === "current" ? " (current step)" : st === "done" ? " (done)" : ""}</span>;
        if (grid)
          return (
            <li key={s.id} className="min-w-0" aria-current={st === "current" ? "step" : undefined}>
              <span className="flex items-center gap-2">
                {dot}
                {i < JOURNEY.length - 1 && <span aria-hidden className={cn("h-px flex-1", st === "todo" ? "bg-line-2" : "bg-brand/40")} />}
              </span>
              <span className={cn("mt-1.5 block text-[12.5px] leading-snug", st === "current" ? "font-medium text-ink" : "text-ink-2")}>
                {s.label}
                {state}
              </span>
            </li>
          );
        const inner = (
          <>
            {dot}
            <span
              className={cn(
                "truncate text-[13px]",
                st === "current" ? "font-medium text-ink" : "text-ink-2",
                st !== "current" && (labels === "current" ? "sr-only" : "sr-only lg:not-sr-only"),
                st === "current" && labels === "dots-on-phone" && "sr-only sm:not-sr-only",
              )}
            >
              {s.label}
            </span>
            {state}
          </>
        );
        return (
          <li key={s.id} className={cn("flex items-center gap-1.5 sm:gap-2", st === "current" ? "min-w-0" : "shrink-0")} aria-current={st === "current" ? "step" : undefined}>
            {i > 0 && <span aria-hidden className={cn("h-px w-2.5 shrink-0 sm:w-5", st === "todo" ? "bg-line-2" : "bg-brand/40")} />}
            {onStep ? (
              <button type="button" onClick={() => onStep(s.id)} className="flex min-w-0 items-center gap-1.5 rounded-md px-0.5 py-0.5 transition-colors duration-(--dur-1) hover:bg-fill sm:gap-2">
                {inner}
              </button>
            ) : (
              <span className="flex min-w-0 items-center gap-1.5 sm:gap-2">{inner}</span>
            )}
          </li>
        );
      })}
    </ol>
  );
}

function TourButton({ className, compact }: { className?: string; compact?: boolean }) {
  const { start, here } = useGuide();
  if (!here) return null;
  return (
    <Button variant="ghost" size="sm" onClick={() => start()} className={cn("text-ink-2", className)} data-guide-start="">
      <Compass aria-hidden />
      <span className={cn(compact && "sr-only md:not-sr-only")}>Show me how it works</span>
    </Button>
  );
}

/* ------------------------------ landing ------------------------------ */

/**
 * Under the hero search, one quiet line: where you are (step 1 of 4, the other three as numbered
 * dots), the way into the tour, and "continue" if a home was opened before on this device.
 */
export function LandingGuide({ className }: { className?: string }) {
  const hydrated = useHydrated();
  const s = useGuideState();
  const last = hydrated ? s.last : null;
  return (
    <div data-guide="journey" className={cn("no-print flex flex-wrap items-center gap-x-4 gap-y-1.5", className)}>
      <JourneySteps current="find" visited={[]} labels="current" />
      <TourButton className="-ml-2" />
      {last && (
        <Link href={`/home/${last.zip}/${last.acct}`} className="t-meta inline-flex items-center gap-1 font-medium text-brand hover:underline">
          <RotateCcw aria-hidden className="size-3.5" />
          Continue with your last home
          <ArrowRight aria-hidden className="size-3.5" />
        </Link>
      )}
    </div>
  );
}

/* ------------------------------ result page ------------------------------ */

const SECTION: Record<Exclude<JourneyId, "find">, string> = {
  verdict: '[data-journey="verdict"]',
  evidence: '[data-journey="evidence"]',
  appeal: '[data-journey="appeal"]',
};

/** Which journey section is under the reading line (40% down the viewport). */
function useSpy(): JourneyId {
  const [cur, setCur] = useState<JourneyId>("verdict");
  useEffect(() => {
    let raf = 0;
    const read = () => {
      const line = window.innerHeight * 0.4;
      let c: JourneyId = "verdict";
      for (const id of ["verdict", "evidence", "appeal"] as const) {
        const el = document.querySelector(SECTION[id]);
        if (el && el.getBoundingClientRect().top < line) c = id;
      }
      // At the very bottom the last section wins even if it never reaches the line.
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 4 && document.querySelector(SECTION.appeal)) c = "appeal";
      setCur(c);
    };
    const on = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(read);
    };
    read();
    window.addEventListener("scroll", on, { passive: true });
    window.addEventListener("resize", on);
    const t = setInterval(read, 1500); // sections mount after the data loads
    return () => {
      cancelAnimationFrame(raf);
      clearInterval(t);
      window.removeEventListener("scroll", on);
      window.removeEventListener("resize", on);
    };
  }, []);
  return cur;
}

/**
 * Sticky strip under the nav on the result page: the four steps (click to jump), the one next
 * action, the tour and the glossary. Records progress per home on this device.
 */
export function JourneyBar({ zip, acct }: { zip: string; acct: string }) {
  const router = useRouter();
  const cur = useSpy();
  const s = useGuideState();
  const hydrated = useHydrated();
  const narrow = useNarrow();
  const reduce = useReducedMotion();
  const visited = hydrated ? homeProgress(s, zip, acct).visited : [];

  useEffect(() => dispatch({ type: "open-home", zip, acct }), [zip, acct]);
  useEffect(() => dispatch({ type: "visit", zip, acct, step: cur }), [zip, acct, cur]);

  const jump = useCallback(
    (id: JourneyId) => {
      if (id === "find") {
        router.push("/#check");
        return;
      }
      let el = document.querySelector(SECTION[id]);
      if (!el && id === "evidence") el = document.querySelector(SECTION.appeal);
      if (el) scrollToTarget(el, { narrow, reduce, bottomPad: 40 });
    },
    [narrow, reduce, router],
  );

  const next = nextJourney(cur);
  const toChecklist = () => {
    const el = document.querySelector('[data-guide="checklist"]');
    if (el) scrollToTarget(el, { narrow, reduce, bottomPad: 40 });
  };

  return (
    <div
      data-guide-bar=""
      className="no-print sticky top-[calc(var(--nav-h,0px)+8px)] z-30 -mx-1 rounded-xl border border-line bg-raised/85 px-2.5 py-2 shadow-card backdrop-blur-md supports-[backdrop-filter]:bg-raised/75 sm:mx-0 sm:px-3"
    >
      <div className="flex items-center justify-between gap-2">
        <JourneySteps current={cur} visited={visited} onStep={jump} labels="dots-on-phone" />
        <div className="flex shrink-0 items-center gap-1">
          <TourButton compact />
          <GlossarySheet triggerClassName="inline-flex h-7 items-center gap-1.5 rounded-md px-2 text-[0.8rem] font-medium text-ink-2 transition-colors duration-(--dur-1) hover:bg-fill hover:text-ink" />
          {next ? (
            <Button size="sm" onClick={() => jump(next.id)} className="ml-1">
              <span className="sr-only sm:not-sr-only">Next:</span> {next.short}
              <ArrowRight aria-hidden />
            </Button>
          ) : (
            <Button size="sm" onClick={toChecklist} className="ml-1">
              Checklist <CornerDownLeft aria-hidden className="rotate-[-90deg]" />
            </Button>
          )}
        </div>
      </div>
      <p aria-hidden className="t-meta mt-1 px-0.5 sm:hidden">
        Step {journeyIndex(cur) + 1} of 4 · <span className="font-medium text-ink-2">{JOURNEY[journeyIndex(cur)].label}</span>
      </p>
    </div>
  );
}

/* ------------------------------ packet page ------------------------------ */

/** On the (white, print-first) packet page: step 3 of 4, and the one next action. Hidden in print. */
export function PacketGuide({ zip, acct, deadline }: { zip: string; acct: string; deadline?: string | null }) {
  const s = useGuideState();
  const hydrated = useHydrated();
  const visited = hydrated ? homeProgress(s, zip, acct).visited : [];
  useEffect(() => dispatch({ type: "visit", zip, acct, step: "evidence" }), [zip, acct]);
  return (
    <div className="no-print mx-auto mb-5 flex max-w-[820px] flex-wrap items-center justify-between gap-3 rounded-xl border border-line bg-raised px-3 py-2.5 shadow-card">
      <JourneySteps current="evidence" visited={visited} />
      <Link href={`/home/${zip}/${acct}#checklist`} className="inline-flex h-7 items-center gap-1 rounded-md px-2 text-[0.8rem] font-medium text-brand hover:bg-brand-soft">
        Next: file the appeal{deadline ? ` by ${deadline}` : ""} <ArrowRight aria-hidden className="size-3.5" />
      </Link>
    </div>
  );
}

export { journeyIndex };
