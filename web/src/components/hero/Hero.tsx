"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { useState } from "react";
import { AddressSearch, TryExample } from "@/components/search/AddressSearch";
import { useMeta } from "@/lib/data";
import { pct } from "@/lib/format";
import type { FieldStats } from "./ParcelField";

// The WebGL field is code-split and client-only: first paint is the text and the search box.
const ParcelField = dynamic(() => import("./ParcelField").then((m) => m.ParcelField), { ssr: false });

export function Hero() {
  const meta = useMeta();
  const [stats, setStats] = useState<FieldStats | null>(null);
  const flagRatio = meta.status === "ready" ? (meta.data.backtest?.flag?.threshold_flag2 ?? null) : null;
  const test = meta.status === "ready" ? meta.data.backtest : null;
  const beat = test?.model?.mdae_log != null && test.baseline?.mdae_log != null ? 1 - test.model.mdae_log / test.baseline.mdae_log : null;

  return (
    <section aria-labelledby="hero-title" className="relative isolate min-h-[1000px] overflow-hidden sm:min-h-[max(100svh,760px)]">
      {/* background: a cool glow where the county sits, then the parcel field on top */}
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-20 bg-[radial-gradient(60%_70%_at_70%_45%,rgb(29_52_72/0.55),transparent_70%),radial-gradient(40%_40%_at_20%_10%,rgb(168_220_255/0.06),transparent)]" />
      <div aria-hidden className="pointer-events-none absolute inset-0 -z-20 opacity-[0.35] [background-image:radial-gradient(rgb(255_255_255/0.07)_1px,transparent_1px)] [background-size:22px_22px] [mask-image:radial-gradient(70%_60%_at_50%_40%,#000,transparent)]" />
      {meta.status !== "loading" && <ParcelField key={flagRatio ?? "x"} flagRatio={flagRatio} onReady={setStats} className="absolute inset-x-0 bottom-[120px] top-[600px] -z-10 lg:bottom-0 lg:top-0" />}
      <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 -z-10 h-40 bg-gradient-to-b from-transparent to-page" />
      <div aria-hidden className="pointer-events-none absolute inset-y-0 left-0 -z-10 hidden w-[55%] bg-gradient-to-r from-page/80 via-page/40 to-transparent lg:block" />

      <div className="mx-auto flex min-h-[1000px] max-w-[1200px] sm:min-h-[max(100svh,760px)] flex-col px-4 pb-10 pt-24 md:px-6 md:pt-32">
        <div className="max-w-[640px]">
          <Link
            href="/evidence"
            className="title-rise group inline-flex items-center gap-2 rounded-full border border-white/[0.08] bg-white/[0.03] py-1 pl-1 pr-3 text-[12.5px] text-ink-2 backdrop-blur transition-colors hover:border-white/15"
          >
            <span className="rounded-full bg-cool/15 px-2 py-0.5 font-mono text-[10.5px] text-cool">TESTED</span>
            {beat != null ? `${Math.round(beat * 100)}% smaller typical error than the state's value on 2026 sales` : "See how we tested it"}
            <ArrowRight aria-hidden className="size-3.5 text-ink-3 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>

          <h1 id="hero-title" className="title-rise mt-6 text-[42px] font-semibold leading-[1.02] tracking-[-0.045em] text-ink sm:text-[58px] lg:text-[70px]" style={{ "--i": 1 } as React.CSSProperties}>
            Is your home assessed too high?
          </h1>
          <p className="title-rise mt-5 max-w-[540px] text-[17px] leading-[1.55] text-ink-2" style={{ "--i": 2 } as React.CSSProperties}>
            <span className="text-ink">A free second look for Prince George&apos;s County homeowners.</span> Check your assessment against a tested model and real nearby sales, see what it could cost you a year, and learn exactly how and by when to appeal.
          </p>

          <div id="check" className="title-rise mt-9 scroll-mt-28" style={{ "--i": 3 } as React.CSSProperties}>
            <label htmlFor="hero-search" className="sr-only">
              Your address
            </label>
            <AddressSearch />
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
              <TryExample />
              <span className="text-[12.5px] text-ink-3">Free. No sign-up. Nothing you type leaves your browser.</span>
            </div>
          </div>
        </div>

        <div className="mt-auto pt-16">
          <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[12px] text-ink-3" aria-live="polite">
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="size-1.5 rounded-full bg-cool/80" /> SDAT value in line with our estimate
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span aria-hidden className="size-1.5 rounded-full bg-amber shadow-[0_0_8px_rgb(242_166_90/0.9)]" /> SDAT value above our estimate
            </span>
            <span className="font-mono text-[11px]">
              {stats
                ? `${stats.count.toLocaleString()} homes${stats.downsampledFrom ? ` (an even sample of ${stats.downsampledFrom.toLocaleString()})` : ""}${flagRatio ? ` · ${pct(stats.share)} flagged likely over-assessed` : ""}`
                : meta.status === "loading"
                  ? ""
                  : "loading the county…"}
            </span>
            <span className="hidden font-mono text-[11px] lg:inline">· move your cursor over the county</span>
          </div>
        </div>
      </div>
    </section>
  );
}
