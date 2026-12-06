"use client";

import { Popover } from "@base-ui/react/popover";
import { ArrowLeft, ArrowRight, X } from "lucide-react";
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { useMeta } from "@/lib/data";
import { longDate } from "@/lib/format";
import { daysUntil } from "@/lib/tax";
import type { Meta } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Kbd, scrollToTarget, useNarrow, useReducedMotion } from "./bits";
import { useGuide } from "./GuideProvider";
import { availableSteps, type TourName, type TourStepDef } from "./model";
import { dispatch } from "./store";

/**
 * The coach-mark tour. A spotlight ring over the current target (pointer-events: none, so the page
 * stays fully usable) and a Base UI Popover anchored to it: non-modal, focus moves into it, ← / →
 * step, Esc ends. On phones the card docks to the bottom edge and the target scrolls above it.
 */
export function TourLayer() {
  const { tour, index, go, stop } = useGuide();
  const meta = useMeta();
  const m = meta.status === "ready" ? meta.data : null;
  const narrow = useNarrow();
  const reduce = useReducedMotion();
  const steps = useSteps(tour);
  const step = steps?.[index] ?? null;
  const [el, setEl] = useState<HTMLElement | null>(null);
  const rect = useRect(el);
  const nextRef = useRef<HTMLButtonElement>(null);

  // Out of steps (none found, or index past the end): finish quietly.
  useEffect(() => {
    if (steps && (!steps.length || index >= steps.length)) stop("done");
  }, [steps, index, stop]);

  useLayoutEffect(() => {
    if (!step) return;
    const target = document.querySelector<HTMLElement>(step.target);
    if (target) scrollToTarget(target, { narrow, reduce });
    const raf = requestAnimationFrame(() => setEl(target));
    return () => cancelAnimationFrame(raf);
  }, [step, narrow, reduce]);

  const last = steps ? index === steps.length - 1 : false;
  const next = useCallback(() => {
    if (!steps) return;
    if (last) {
      if (tour === "landing") dispatch({ type: "pending", tour: "result" });
      stop("done");
    } else go(index + 1);
  }, [steps, last, tour, stop, go, index]);
  const back = useCallback(() => index > 0 && go(index - 1), [go, index]);

  const anchor = useMemo(() => {
    if (!narrow) return el;
    // Docked: a zero-height virtual anchor along the bottom edge of the viewport.
    return {
      getBoundingClientRect: () => DOMRect.fromRect({ x: 12, y: window.innerHeight - 12, width: window.innerWidth - 24, height: 0 }),
    };
  }, [narrow, el]);

  if (!steps || !step || !el) return null;

  return (
    <>
      <Spotlight rect={rect} reduce={reduce} />
      <div aria-live="polite" className="sr-only">
        {`Tour step ${index + 1} of ${steps.length}: ${step.title}`}
      </div>
      <Popover.Root
        open
        modal={false}
        onOpenChange={(open, d) => {
          // Only Esc and the close button end the tour; clicking the page (to try the slider, say) does not.
          if (!open && (d.reason === "escape-key" || d.reason === "close-press")) stop("closed");
        }}
      >
        <Popover.Portal>
          <Popover.Positioner
            anchor={anchor}
            side={narrow ? "top" : "bottom"}
            align={narrow ? "start" : "center"}
            sideOffset={narrow ? 0 : 14}
            collisionPadding={12}
            sticky
            className="z-60"
          >
            <Popover.Popup
              data-guide-coachmark=""
              initialFocus={nextRef}
              onKeyDown={(e) => {
                if (e.key === "ArrowRight") {
                  e.preventDefault();
                  next();
                } else if (e.key === "ArrowLeft") {
                  e.preventDefault();
                  back();
                }
              }}
              className={cn(
                "w-[min(22rem,calc(100vw-24px))] rounded-xl border border-line bg-raised p-4 text-ink shadow-pop outline-none",
                "origin-(--transform-origin) transition-[opacity,transform] duration-(--dur-2) ease-(--ease-out) data-ending-style:scale-[0.98] data-ending-style:opacity-0 data-starting-style:scale-[0.98] data-starting-style:opacity-0 motion-reduce:transition-none",
              )}
            >
              <div className="flex items-center justify-between gap-3">
                <span className="t-meta tabular">
                  {tour === "landing" ? "Getting started" : "Your result"} · {index + 1} of {steps.length}
                </span>
                <Popover.Close aria-label="End the tour" className="-mr-1.5 grid size-7 place-items-center rounded-md text-ink-3 transition-colors duration-(--dur-1) hover:bg-fill hover:text-ink">
                  <X aria-hidden className="size-4" />
                </Popover.Close>
              </div>
              <Popover.Title className="mt-1.5 text-[15px] font-semibold leading-snug tracking-[-0.01em] text-ink">{step.title}</Popover.Title>
              <Popover.Description render={<div />} className="t-small mt-1.5 space-y-2">
                <StepBody id={step.id} m={m} />
              </Popover.Description>
              <div aria-hidden className="mt-4 flex gap-1">
                {steps.map((s, i) => (
                  <span key={s.id} className={cn("h-1 flex-1 rounded-full transition-colors duration-(--dur-2)", i <= index ? "bg-brand" : "bg-line")} />
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between gap-2">
                <Button variant="ghost" size="sm" onClick={back} disabled={index === 0} className={cn(index === 0 && "invisible")}>
                  <ArrowLeft aria-hidden /> Back
                </Button>
                <div className="flex items-center gap-2">
                  {tour === "landing" && last ? (
                    <>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => {
                          dispatch({ type: "pending", tour: "result" });
                          stop("done");
                          document.querySelector<HTMLInputElement>('[data-guide="search"] input')?.focus();
                        }}
                      >
                        I&apos;ll type mine
                      </Button>
                      <Button
                        ref={nextRef}
                        size="sm"
                        onClick={() => {
                          dispatch({ type: "seen", tour: "landing" });
                          dispatch({ type: "pending", tour: "result" });
                          el.click();
                        }}
                      >
                        Open an example <ArrowRight aria-hidden />
                      </Button>
                    </>
                  ) : (
                    <Button ref={nextRef} size="sm" onClick={next}>
                      {last ? "Finish" : "Next"} {!last && <ArrowRight aria-hidden />}
                    </Button>
                  )}
                </div>
              </div>
              <p className="t-meta mt-3 hidden items-center gap-1.5 sm:flex">
                <Kbd>←</Kbd>
                <Kbd>→</Kbd> to move · <Kbd>Esc</Kbd> to close
              </p>
            </Popover.Popup>
          </Popover.Positioner>
        </Popover.Portal>
      </Popover.Root>
    </>
  );
}

/* ------------------------------ step copy ------------------------------ */

function StepBody({ id, m }: { id: string; m: Meta | null }) {
  const nominal = m?.backtest?.interval?.nominal;
  const range = nominal != null ? `${Math.round(nominal * 100)}% range` : "range";
  const deadline = m?.tax?.appeal?.deadline ?? null;
  const days = deadline ? daysUntil(deadline) : null;
  switch (id) {
    case "search":
      return (
        <>
          <p>Type your street name, for example “Baltimore Ave”. Add the zip if the street runs through more than one town.</p>
          <p>Pick the street from the list, then type your house number and press Enter.</p>
        </>
      );
    case "steps":
      return <p>Four steps: find your home, read the verdict, check the evidence, file the appeal. This tracker follows you onto your result and always shows what comes next.</p>;
    case "example":
      return <p>Not ready to type your address? Open a real home from the live data. The tour carries on there.</p>;
    case "verdict":
      return <p>Our one-line read of this home: likely over-assessed, worth a look, or in line. It compares the state&apos;s value with our estimate on the state&apos;s own valuation date.</p>;
    case "gauge":
      return (
        <p>
          The labelled marker is the state&apos;s value; the thin tick is our estimate, and the shaded band its {range}. The dots are the comparable sales. A marker to the right of the band is the strongest sign the value is too high.
        </p>
      );
    case "excess":
      return <p>If the state&apos;s value came down to our estimate, this is about what you would stop paying each year. It is a lower bound, not a bill. Check that the taxing area below is yours.</p>;
    case "whatif":
      return <p>Know something the model can&apos;t, like a dated kitchen or a leaky roof? Drag the slider or type a value; the yearly difference updates as you go.</p>;
    case "comps":
      return <p>The nearest sales of similar homes, with each price moved to the valuation date. Hover or tap a row to find it on the map. These are your evidence.</p>;
    case "packet":
      return <p>One printable summary: the state&apos;s value, our estimate and range, the sales and how they were chosen. Print it or save it as a PDF to bring with you.</p>;
    case "homestead":
      return <p>Separate from an appeal: if you live here, make sure you get the homestead credit. We never show any single home&apos;s status, so look yours up on SDAT with the account number.</p>;
    case "deadline":
      return (
        <p>
          The appeal route that fits this home, the official form and the deadline.
          {deadline && days != null && days >= 0 ? ` For a Petition for Review that is ${longDate(deadline)}, ${days} ${days === 1 ? "day" : "days"} from today.` : ""} Filing is free.
        </p>
      );
    case "checklist":
      return <p>Tick each item as you go: this device remembers where you got to. When every box is ticked, you are ready to file.</p>;
    default:
      return null;
  }
}

/* ------------------------------ plumbing ------------------------------ */

/** Wait for the page's targets to render (the result page loads its data client-side), then fix the step list. */
function useSteps(tour: TourName | null): TourStepDef[] | null {
  const [steps, setSteps] = useState<TourStepDef[] | null>(null);
  useEffect(() => {
    if (!tour) return;
    let prev = -1;
    let stable = 0;
    let tries = 0;
    const visible = (sel: string) => {
      const e = document.querySelector<HTMLElement>(sel);
      return !!e && e.getClientRects().length > 0;
    };
    const id = setInterval(() => {
      tries++;
      const s = availableSteps(tour, visible);
      stable = s.length === prev && s.length > 0 ? stable + 1 : 0;
      prev = s.length;
      if (stable >= 2 || tries > 40) {
        clearInterval(id);
        setSteps(s);
      }
    }, 150);
    return () => clearInterval(id);
  }, [tour]);
  return steps;
}

function useRect(el: HTMLElement | null): DOMRect | null {
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!el) return;
    let raf = 0;
    const update = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => setRect(el.getBoundingClientRect()));
    };
    update();
    const ro = new ResizeObserver(update);
    ro.observe(el);
    window.addEventListener("scroll", update, { passive: true, capture: true });
    window.addEventListener("resize", update);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      window.removeEventListener("scroll", update, { capture: true });
      window.removeEventListener("resize", update);
    };
  }, [el]);
  return rect;
}

function Spotlight({ rect, reduce }: { rect: DOMRect | null; reduce: boolean }) {
  if (!rect) return null;
  const pad = 8;
  return (
    <div
      aria-hidden
      data-guide-spotlight=""
      className={cn(
        "pointer-events-none fixed z-60 rounded-xl ring-2 ring-brand ring-offset-2 ring-offset-raised",
        "shadow-[0_0_0_9999px_color-mix(in_oklab,var(--color-ink)_28%,transparent)]",
        !reduce && "transition-[top,left,width,height] duration-(--dur-3) ease-(--ease-out)",
      )}
      style={{ top: rect.top - pad, left: rect.left - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }}
    />
  );
}
