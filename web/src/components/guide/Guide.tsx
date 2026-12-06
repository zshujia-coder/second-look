"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { JOURNEY, availableSteps, journeyForPath, shouldAutoOffer, shouldAutoStart, stepStatus, tourForPath, type TourName, type TourStepDef } from "./model";
import { dispatch, readEnv, useGuideState, useHydrated } from "./store";

/** The four-step tracker. On a result page the later steps jump to parts A, C and B. */
export function Journey() {
  const pathname = usePathname() ?? "/";
  const current = journeyForPath(pathname) ?? "find";
  const onResult = current === "verdict";
  return (
    <nav className="journey" aria-label="Your progress" data-guide="journey">
      <ol>
        {JOURNEY.map((s, i) => {
          const st = stepStatus(s.id, current);
          const href = s.href.startsWith("#") && !onResult ? null : s.href;
          const inner = (
            <>
              <span className="j-num" aria-hidden="true">
                {st === "done" ? "✓" : i + 1}
              </span>
              <span className="j-lab">{s.label}</span>
              {st === "done" && <span className="sr-only"> (done)</span>}
            </>
          );
          return (
            <li key={s.id} data-status={st} aria-current={st === "current" ? "step" : undefined}>
              {href && st !== "current" ? (
                href.startsWith("#") ? <a href={href}>{inner}</a> : <Link href={href}>{inner}</Link>
              ) : (
                <span>{inner}</span>
              )}
            </li>
          );
        })}
      </ol>
      <TourButton />
    </nav>
  );
}

const TOUR_EVENT = "secondlook:tour";
function requestTour() {
  window.dispatchEvent(new Event(TOUR_EVENT));
}

function TourButton() {
  const pathname = usePathname() ?? "/";
  if (!tourForPath(pathname)) return null;
  return (
    <button type="button" className="j-tour" onClick={requestTour}>
      Show me around
    </button>
  );
}

/** Mounted once in the root layout: the first-visit offer and the running tour. */
export function GuideLayer() {
  const pathname = usePathname() ?? "/";
  const here = tourForPath(pathname);
  const state = useGuideState();
  const hydrated = useHydrated();
  const firstPath = useRef(pathname);
  const [run, setRun] = useState<{ tour: TourName; path: string } | null>(null);
  // Read ?tour= at first render: the result page rewrites its query string in its own effects.
  const [env0] = useState(() => readEnv());

  const start = useCallback(() => {
    if (!here) return;
    dispatch({ type: "offer", value: "accepted" });
    setRun({ tour: here, path: pathname });
  }, [here, pathname]);

  useEffect(() => {
    window.addEventListener(TOUR_EVENT, start);
    return () => window.removeEventListener(TOUR_EVENT, start);
  }, [start]);

  useEffect(() => {
    if (!here) return;
    const env = run === null && pathname === firstPath.current ? env0 : readEnv();
    if (shouldAutoStart(env, state, here)) {
      const t = setTimeout(() => setRun({ tour: here, path: pathname }), 500);
      return () => clearTimeout(t);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [here, pathname]);

  const active = run && run.path === pathname ? run : null;
  const stop = (how: "done" | "closed") => {
    if (active) {
      dispatch({ type: "seen", tour: active.tour });
      if (active.tour === "landing" && how === "done") dispatch({ type: "pending", tour: "result" });
      if (how === "closed") dispatch({ type: "pending", tour: null });
    }
    setRun(null);
  };

  if (!hydrated || !here) return null;
  if (active) return <TourCard key={active.tour + pathname} tour={active.tour} onStop={stop} />;
  if (shouldAutoOffer(readEnv(), state)) {
    return (
      <aside className="tour-offer" aria-label="Guided tour">
        <p>
          <strong>New here?</strong> A 30-second tour of how to check your assessment.
        </p>
        <div className="tour-actions">
          <button type="button" className="btn" onClick={start}>
            Show me
          </button>
          <button type="button" className="btn secondary" onClick={() => dispatch({ type: "offer", value: "dismissed" })}>
            No thanks
          </button>
        </div>
      </aside>
    );
  }
  return null;
}

function TourCard({ tour, onStop }: { tour: TourName; onStop: (how: "done" | "closed") => void }) {
  const [steps] = useState<TourStepDef[]>(() => availableSteps(tour, (sel) => !!document.querySelector(sel)));
  const [i, setI] = useState(0);
  const [box, setBox] = useState<DOMRect | null>(null);
  const card = useRef<HTMLDivElement>(null);
  const step = steps[i];

  useLayoutEffect(() => {
    if (!step) return;
    const el = document.querySelector(step.target);
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    el.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: "center" });
    const measure = () => setBox(el.getBoundingClientRect());
    measure();
    const t = setInterval(measure, 120);
    window.addEventListener("resize", measure);
    window.addEventListener("scroll", measure, { passive: true });
    card.current?.focus();
    return () => {
      clearInterval(t);
      window.removeEventListener("resize", measure);
      window.removeEventListener("scroll", measure);
    };
  }, [step]);

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.key === "Escape") onStop("closed");
      if (e.key === "ArrowRight") setI((x) => Math.min(x + 1, steps.length - 1));
      if (e.key === "ArrowLeft") setI((x) => Math.max(x - 1, 0));
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, [onStop, steps.length]);

  if (!step) return null;
  const last = i === steps.length - 1;
  const pad = 8;
  return (
    <>
      {box && (
        <div
          className="tour-ring"
          aria-hidden="true"
          style={{ top: box.top - pad, left: box.left - pad, width: box.width + pad * 2, height: Math.min(box.height + pad * 2, window.innerHeight - 24) }}
        />
      )}
      <div ref={card} className="tour-card" role="dialog" aria-modal="false" aria-labelledby="tour-title" tabIndex={-1}>
        <div className="tour-top">
          <span className="ink">
            {i + 1} of {steps.length}
          </span>
          <button type="button" className="tour-x" aria-label="End the tour" onClick={() => onStop("closed")}>
            {"×"}
          </button>
        </div>
        <h2 id="tour-title">{step.title}</h2>
        <p>{step.body}</p>
        <div className="tour-dots" aria-hidden="true">
          {steps.map((s, j) => (
            <span key={s.id} data-on={j <= i ? "1" : undefined} />
          ))}
        </div>
        <div className="tour-actions">
          <button type="button" className="btn secondary" onClick={() => setI(i - 1)} disabled={i === 0}>
            Back
          </button>
          <button type="button" className="btn" onClick={() => (last ? onStop("done") : setI(i + 1))}>
            {last ? (tour === "landing" ? "Got it" : "Done") : "Next"}
          </button>
        </div>
      </div>
    </>
  );
}
