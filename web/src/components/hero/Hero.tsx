"use client";

import { ArrowRight, Check } from "lucide-react";
import Link from "next/link";
import { LandingGuide } from "@/components/guide/Journey";
import { AddressSearch, TryExample } from "@/components/search/AddressSearch";
import { useMeta } from "@/lib/data";
import { int, longDate } from "@/lib/format";
import { HeroVisual } from "./HeroVisual";

/**
 * Ramp / Stripe anatomy: a live proof line, one value line, the search as THE action, then true
 * trust facts. Every figure is read from /data/meta.json. On the right, the product itself.
 */
export function Hero() {
  const meta = useMeta();
  const m = meta.status === "ready" ? meta.data : null;
  const test = m?.backtest ?? null;
  const beat = test?.model?.mdae_log != null && test.baseline?.mdae_log != null ? 1 - test.model.mdae_log / test.baseline.mdae_log : null;
  const rep = (m?.replication ?? []).filter((r) => r.unit !== "percent" && r.diff_pct != null);
  const repMax = rep.length ? Math.max(...rep.map((r) => Math.abs(r.diff_pct!))) : null;
  const deadline = m?.tax?.appeal?.deadline ?? null;

  const facts = [
    repMax != null ? `Rebuilds the state's published totals to within ${repMax.toFixed(1)}%` : null,
    test?.train?.n != null && test.test?.n != null ? `Trained on ${int(test.train.n)} sales, tested on ${int(test.test.n)} it never saw` : null,
    deadline ? `Appeals are free to file until ${longDate(deadline)}` : null,
  ].filter(Boolean) as string[];

  return (
    <section aria-labelledby="hero-title" className="relative isolate">
      <div aria-hidden className="bg-grid fade-edges pointer-events-none absolute inset-x-0 -top-16 -z-10 h-[720px]" />
      <div className="grid gap-12 px-4 pb-16 pt-10 md:px-8 md:pb-24 md:pt-16 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,1fr)] lg:items-center lg:gap-14">
        <div className="min-w-0">
          <Link href="/evidence" className="title-rise group inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-[13px] text-ink-2 transition-colors hover:text-ink">
            <span>Typical error vs. the state&apos;s own value, on 2026 sales:</span>
            <span className="tabular rounded-md border border-line bg-raised px-1.5 py-0.5 font-medium text-ink shadow-card">
              {beat != null ? `${Math.round(beat * 100)}% smaller` : "measuring…"}
            </span>
            <ArrowRight aria-hidden className="size-3.5 text-ink-3 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>

          <h1 id="hero-title" className="t-display title-rise mt-6" style={{ "--i": 1 } as React.CSSProperties}>
            Is your home assessed too high?
          </h1>
          <p className="t-lede title-rise mt-5 max-w-[34rem]" style={{ "--i": 2 } as React.CSSProperties}>
            A free second look for Prince George&apos;s County homeowners. Compare your assessment with a tested model and real nearby sales, see what it costs you each year, and get the exact steps to appeal.
          </p>

          <div id="check" className="title-rise mt-8 scroll-mt-24" style={{ "--i": 3 } as React.CSSProperties}>
            <label htmlFor="hero-search" className="t-label mb-2 block text-ink-2">
              Start with your street
            </label>
            <AddressSearch id="hero-search" />
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <TryExample />
              <span className="t-meta">Free. No sign-up. Nothing you type leaves your browser.</span>
            </div>
            {/* guide mount point (COORDINATION.md §8) */}
            <LandingGuide className="mt-5" />
          </div>

          {facts.length > 0 && (
            <ul className="title-rise mt-10 space-y-2.5 border-t border-line pt-6" style={{ "--i": 4 } as React.CSSProperties}>
              {facts.map((f) => (
                <li key={f} className="flex items-start gap-2.5 text-[14px] text-ink-2">
                  <span aria-hidden className="mt-0.5 grid size-4 shrink-0 place-items-center rounded-full bg-cool-soft text-cool">
                    <Check className="size-3" strokeWidth={2.5} />
                  </span>
                  {f}
                </li>
              ))}
            </ul>
          )}
        </div>

        <HeroVisual className="title-rise" />
      </div>
    </section>
  );
}
