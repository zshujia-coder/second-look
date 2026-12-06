"use client";

import { useSyncExternalStore } from "react";
import { cn } from "@/lib/utils";

/** Keyboard key chip. (Falls back to this until/unless the design system ships ui/kbd.) */
export function Kbd({ children, className }: { children: React.ReactNode; className?: string }) {
  return (
    <kbd
      data-slot="kbd"
      className={cn(
        "inline-flex h-5 min-w-5 items-center justify-center rounded-sm border border-line-2 bg-raised px-1 font-sans text-[11px] font-medium leading-none text-ink-2 shadow-[0_1px_0_var(--color-line-2)]",
        className,
      )}
    >
      {children}
    </kbd>
  );
}

function mediaStore(query: string) {
  return {
    subscribe(cb: () => void) {
      const m = window.matchMedia(query);
      m.addEventListener("change", cb);
      return () => m.removeEventListener("change", cb);
    },
    get: () => window.matchMedia(query).matches,
  };
}
const stores = new Map<string, ReturnType<typeof mediaStore>>();

export function useMedia(query: string, server = false): boolean {
  let s = stores.get(query);
  if (!s) stores.set(query, (s = mediaStore(query)));
  return useSyncExternalStore(s.subscribe, s.get, () => server);
}

export const useNarrow = () => useMedia("(max-width: 639px)");
export const useReducedMotion = () => useMedia("(prefers-reduced-motion: reduce)");

/** Scroll an element into the comfortable band below the sticky nav and journey bar. */
export function stickyTop(): number {
  const nav = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--nav-h")) || 0;
  const bar = document.querySelector("[data-guide-bar]")?.getBoundingClientRect().height ?? 0;
  return nav + bar + 24;
}

export function scrollToTarget(el: Element, opts: { narrow: boolean; reduce: boolean; topPad?: number; bottomPad?: number }) {
  const r = el.getBoundingClientRect();
  const top = opts.topPad ?? stickyTop();
  const bottom = opts.bottomPad ?? (opts.narrow ? 300 : 40);
  const avail = window.innerHeight - top - bottom;
  const y = opts.narrow || r.height > avail ? window.scrollY + r.top - top : window.scrollY + r.top - top - (avail - r.height) / 2;
  window.scrollTo({ top: Math.max(0, y), behavior: opts.reduce ? "auto" : "smooth" });
}
