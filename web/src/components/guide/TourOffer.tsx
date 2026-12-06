"use client";

import { Sparkles, X } from "lucide-react";
import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { useGuide } from "./GuideProvider";
import { shouldAutoOffer } from "./model";
import { dispatch, readEnv, useGuideState, useHydrated } from "./store";

/**
 * The first-visit offer: a small card in the corner, never a modal, never focus-stealing. Shown once
 * per browser on the first landing or result page, skipped under automation (navigator.webdriver)
 * and with ?tour=0. Either answer is remembered.
 */
export function TourOffer() {
  const { here, start } = useGuide();
  const state = useGuideState();
  const hydrated = useHydrated();
  const [show, setShow] = useState(false);
  const eligible = hydrated && !!here && shouldAutoOffer(readEnv(), state);

  useEffect(() => {
    if (!eligible) return;
    const t = setTimeout(() => setShow(true), 1400);
    return () => clearTimeout(t);
  }, [eligible]);

  if (!show || !eligible) return null;
  const dismiss = () => {
    dispatch({ type: "offer", value: "dismissed" });
    setShow(false);
  };
  return (
    <section
      aria-label="Guided tour"
      data-guide-offer=""
      className="no-print fixed inset-x-3 bottom-3 z-60 rounded-xl border border-line bg-raised p-4 shadow-float animate-in fade-in-0 slide-in-from-bottom-2 duration-(--dur-3) motion-reduce:animate-none sm:inset-x-auto sm:bottom-5 sm:right-5 sm:w-[22rem]"
    >
      <div className="flex items-start gap-3">
        <span aria-hidden className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand-soft text-brand">
          <Sparkles className="size-4" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-[14px] font-semibold text-ink">{here === "landing" ? "New here? See how it works" : "Want a quick walk through your result?"}</p>
          <p className="t-small mt-1">
            {here === "landing"
              ? "A short tour: what to type, what you will see, and what to do next. Skip it any time."
              : "One or two sentences on each part of this page: what the numbers mean and what to click next."}
          </p>
          <div className="mt-3 flex gap-2">
            <Button size="sm" onClick={() => start()}>
              Show me how it works
            </Button>
            <Button size="sm" variant="ghost" onClick={dismiss}>
              No thanks
            </Button>
          </div>
        </div>
        <button type="button" onClick={dismiss} aria-label="Dismiss the tour offer" className="-mr-1 -mt-1 grid size-7 place-items-center rounded-md text-ink-3 hover:bg-fill hover:text-ink">
          <X aria-hidden className="size-4" />
        </button>
      </div>
    </section>
  );
}
