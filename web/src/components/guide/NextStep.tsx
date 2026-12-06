"use client";

import { ArrowDown, ArrowRight } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";
import { scrollToTarget, useNarrow, useReducedMotion } from "./bits";

/**
 * The "what now" line at the end of a section (Linear / Stripe docs pattern): one sentence on what
 * you just read, one action to the next thing. In-page targets scroll; routes navigate.
 */
export function NextStep({
  label,
  detail,
  target,
  href,
  className,
}: {
  label: string;
  detail?: React.ReactNode;
  /** CSS selector of an in-page target. */
  target?: string;
  href?: string;
  className?: string;
}) {
  const narrow = useNarrow();
  const reduce = useReducedMotion();
  const cls = "group inline-flex items-center gap-1.5 rounded-md text-[13.5px] font-medium text-brand transition-colors duration-(--dur-1) hover:text-brand-2";
  const arrow = target ? (
    <ArrowDown aria-hidden className="size-4 transition-transform duration-(--dur-2) group-hover:translate-y-0.5 motion-reduce:transition-none" />
  ) : (
    <ArrowRight aria-hidden className="size-4 transition-transform duration-(--dur-2) group-hover:translate-x-0.5 motion-reduce:transition-none" />
  );
  return (
    <div data-guide-next="" className={cn("no-print mt-6 flex flex-wrap items-center justify-between gap-x-4 gap-y-1.5 border-t border-line pt-4", className)}>
      {detail && <p className="t-meta">{detail}</p>}
      {href ? (
        <Link href={href} className={cls}>
          {label} {arrow}
        </Link>
      ) : (
        <button
          type="button"
          className={cls}
          onClick={() => {
            const el = target ? document.querySelector(target) : null;
            if (!el) return;
            scrollToTarget(el, { narrow, reduce, bottomPad: 40 });
            // Move focus with the view, so keyboard and screen-reader users land where they scrolled.
            const h = el.querySelector<HTMLElement>("h2, h3") ?? (el as HTMLElement);
            if (!h.hasAttribute("tabindex")) h.setAttribute("tabindex", "-1");
            h.focus({ preventScroll: true });
          }}
        >
          {label} {arrow}
        </button>
      )}
    </div>
  );
}
