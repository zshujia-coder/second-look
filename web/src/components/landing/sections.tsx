"use client";

import { ArrowRight, FileText, Scale, Search } from "lucide-react";
import { useInView, useReducedMotion } from "motion/react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRef } from "react";
import { Eyebrow, ExternalLink } from "@/components/site/chrome";
import { Figure, Rise } from "@/components/site/motion";
import { useMeta } from "@/lib/data";
import { int, longDate, pct, pctRaw, usdCompact } from "@/lib/format";
import { daysUntil } from "@/lib/tax";
import type { Meta } from "@/lib/types";

const GrainGradient = dynamic(() => import("@paper-design/shaders-react").then((m) => m.GrainGradient), { ssr: false });

function Pending({ what }: { what: string }) {
  return (
    <div role="status" className="flex items-center gap-2 text-[13px] text-ink-3">
      <span className="skeleton inline-block h-3 w-3" /> {what} is still being built by the data pipeline.
    </div>
  );
}

/* ------------------------------ proof stats ------------------------------ */

export function ProofStats() {
  const meta = useMeta();
  return (
    <section aria-labelledby="proof-title" className="mx-auto max-w-[1200px] px-4 pb-20 pt-16 md:px-6 md:pb-28">
      <Rise>
        <h2 id="proof-title" className="max-w-[920px] text-[28px] font-semibold leading-[1.18] tracking-[-0.03em] text-ink md:text-[40px]">
          Assessments drive the tax bill.{" "}
          <span className="text-dim">Most owners never check theirs, and the appeal is free. We tested a second opinion on sales the state never saw, and published every number.</span>
        </h2>
      </Rise>
      {meta.status === "ready" ? <StatGrid meta={meta.data} /> : <div className="mt-16">{meta.status === "error" ? <p className="text-bad">{meta.error}</p> : <Pending what="meta.json" />}</div>}
    </section>
  );
}

function StatGrid({ meta }: { meta: Meta }) {
  const bt = meta.backtest;
  const hs = meta.homestead;
  const appeal = meta.tax?.appeal;
  const days = appeal?.deadline ? daysUntil(appeal.deadline) : null;
  const cells = [
    {
      fig: "FIG 01 · BACKTEST",
      value: bt?.model?.within10 != null ? <Figure value={bt.model.within10 * 100} decimals={1} suffix="%" /> : "—",
      text:
        bt?.model?.within10 != null && bt?.baseline?.within10 != null ? (
          <>
            of {int(bt.test?.n)} homes sold in 2026 were valued within 10% of the price by our model, against <span className="text-ink">{pct(bt.baseline.within10)}</span> for the state&apos;s own assessment scaled to the market.
          </>
        ) : (
          "Backtest not measured yet."
        ),
      link: { href: "/evidence#backtest", label: "Out-of-sample: trained on 2023–25 sales, tested on 2026" },
    },
    {
      fig: "FIG 02 · HOMESTEAD",
      value: hs?.no_application != null ? <Figure value={hs.no_application} /> : "—",
      text:
        hs?.no_application != null ? (
          <>
            owner-occupied homes ({pct(hs.share)} of {int(hs.owner_occupied)}) show no homestead credit application in the state&apos;s open data. The credit caps how fast a home&apos;s taxable value can rise.
          </>
        ) : (
          "Homestead gap not measured yet."
        ),
      link: { href: "/method#homestead", label: hs?.codes_verified ? "How the count was made" : "County aggregate · code meanings inferred from the state file; confirm on SDAT" },
    },
    {
      fig: "FIG 03 · DEADLINE",
      value: days != null ? days >= 0 ? <Figure value={days} suffix={days === 1 ? " day" : " days"} /> : "Closed" : "—",
      text: appeal?.deadline ? (
        <>
          left to file a free {appeal.deadline_applies_to?.split("(")[0].trim() ?? "appeal"}. Deadline <span className="text-ink">{longDate(appeal.deadline)}</span> for homes not being reassessed this year.
        </>
      ) : (
        "Deadline not measured yet."
      ),
      link: appeal?.source_url ? { href: appeal.source_url, label: "SDAT Assessment Appeal Process", external: true } : null,
    },
  ];
  return (
    <div className="mt-16 grid border-y border-white/[0.07] md:grid-cols-3">
      {cells.map((c, i) => (
        <div key={c.fig} className={i > 0 ? "border-t border-white/[0.07] md:border-l md:border-t-0" : undefined}>
          <Rise delay={i * 0.07} className="h-full p-6 md:p-8">
            <Eyebrow>{c.fig}</Eyebrow>
            <p className="mt-6 text-[52px] font-semibold leading-none tracking-[-0.05em] text-ink md:text-[56px]">{c.value}</p>
            <p className="mt-4 text-[15px] leading-relaxed text-ink-2">{c.text}</p>
            {c.link &&
              ("external" in c.link && c.link.external ? (
                <ExternalLink href={c.link.href} className="mt-4 block text-[12px] leading-snug text-ink-2">
                  {c.link.label}
                </ExternalLink>
              ) : (
                <Link href={c.link.href} className="mt-4 block text-[12px] leading-snug text-ink-2 underline decoration-white/15 underline-offset-[3px] transition-colors hover:text-ink">
                  {c.link.label}
                </Link>
              ))}
          </Rise>
        </div>
      ))}
    </div>
  );
}

/* ------------------------------ how it works ------------------------------ */

const STEPS = [
  {
    icon: Search,
    title: "Find your home",
    body: "Type your street. We load that zip code's parcels in your browser and you pick your house number. No account, no tracking.",
  },
  {
    icon: Scale,
    title: "See the second opinion",
    body: "Your assessment next to our model's estimate and its 80% range, the five nearest comparable sales, and what the gap could cost you a year.",
  },
  {
    icon: FileText,
    title: "File the free appeal",
    body: "The right route for your home, the deadline, the official form, and a printable evidence packet to bring with you.",
  },
];

export function HowItWorks() {
  return (
    <section id="how" aria-labelledby="how-title" className="scroll-mt-16 border-t border-white/[0.06]">
      <div className="mx-auto max-w-[1200px] px-4 py-20 md:px-6 md:py-28">
        <div className="grid gap-6 md:grid-cols-2 md:items-end">
          <div>
            <Eyebrow>How it works</Eyebrow>
            <Rise>
              <h2 id="how-title" className="mt-4 text-[34px] font-semibold leading-[1.05] tracking-[-0.04em] text-ink md:text-[48px]">
                Three steps,
                <br />
                about two minutes
              </h2>
            </Rise>
          </div>
          <p className="max-w-md text-[15.5px] leading-relaxed text-ink-3 md:justify-self-end">
            Second Look is not an appraisal and does not file anything for you. It tells you whether an appeal looks worth your time, and hands you the evidence if it is.
          </p>
        </div>
        <ol className="mt-14 grid gap-4 md:grid-cols-3">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <Rise delay={i * 0.07} className="h-full">
                <div className="spot frame h-full rounded-[16px] p-6">
                  <div className="flex items-center justify-between">
                    <span className="grid size-9 place-items-center rounded-[9px] bg-white/[0.05] ring-1 ring-white/[0.08]">
                      <s.icon aria-hidden className="size-4 text-cool" strokeWidth={1.75} />
                    </span>
                    <span className="font-mono text-[11px] text-ink-3">0{i + 1}</span>
                  </div>
                  <h3 className="mt-8 text-[18px] font-semibold tracking-[-0.02em] text-ink">{s.title}</h3>
                  <p className="mt-2 text-[14px] leading-relaxed text-ink-3">{s.body}</p>
                </div>
              </Rise>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

/* ------------------------------ evidence teaser ------------------------------ */

export function EvidenceTeaser() {
  const meta = useMeta();
  const rows = meta.status === "ready" ? (meta.data.replication ?? []) : [];
  const rs = meta.status === "ready" ? meta.data.ratio_study : null;
  return (
    <section aria-labelledby="ev-title" className="border-t border-white/[0.06]">
      <div className="mx-auto max-w-[1200px] px-4 py-20 md:px-6 md:py-28">
        <div className="grid gap-6 md:grid-cols-2 md:items-end">
          <div>
            <Eyebrow>Why trust it</Eyebrow>
            <Rise>
              <h2 id="ev-title" className="mt-4 text-[34px] font-semibold leading-[1.05] tracking-[-0.04em] text-ink md:text-[48px]">
                We rebuilt the state&apos;s
                <br />
                numbers first
              </h2>
            </Rise>
          </div>
          <div className="md:justify-self-end">
            <p className="max-w-md text-[15.5px] leading-relaxed text-ink-3">
              Before judging anyone&apos;s assessment, we reproduced SDAT&apos;s own published totals from the raw parcel file, then scored the state and our model on sales neither had seen.
            </p>
            <Link href="/evidence" className="group mt-4 inline-flex items-center gap-1.5 text-[14px] font-medium text-ink transition-colors hover:text-cool">
              Read the evidence
              <ArrowRight aria-hidden className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
            </Link>
          </div>
        </div>
        <div className="mt-12 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
          <div className="spot frame rounded-[16px] p-5 md:p-6">
            <div className="flex items-baseline justify-between gap-4">
              <p className="text-[14px] font-semibold text-ink">Replication: published vs ours</p>
              <p className="font-mono text-[11px] text-ink-3">SDAT 2026 REPORT</p>
            </div>
            {meta.status !== "ready" ? (
              <div className="mt-6">
                <Pending what="The replication table" />
              </div>
            ) : (
              <ul className="mt-4 divide-y divide-white/[0.06]">
                {rows.map((r) => (
                  <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 py-3">
                    <span className="min-w-0">
                      <span className="block text-[13.5px] text-ink">{r.label}</span>
                      <span className="tabular block text-[12px] text-ink-3">
                        published {fmtUnit(r.published, r.unit)} · ours {fmtUnit(r.ours, r.unit)}
                      </span>
                    </span>
                    <span className="tabular rounded-full bg-cool/10 px-2 py-0.5 font-mono text-[11.5px] text-cool ring-1 ring-cool/20">
                      {r.unit === "percent" ? `${pctRaw(r.diff_pct)} pt` : pctRaw(r.diff_pct)}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="spot frame flex flex-col rounded-[16px] p-5 md:p-6">
            <p className="text-[14px] font-semibold text-ink">Uniformity on unseen sales</p>
            <p className="mt-1 text-[12.5px] text-ink-3">IAAO ratio study of the state&apos;s 2026 values</p>
            {rs?.out_of_sample ? (
              <dl className="mt-5 grid grid-cols-3 gap-3">
                {(
                  [
                    ["Median ratio", rs.out_of_sample.median_ratio?.toFixed(3)],
                    ["COD", rs.out_of_sample.cod?.toFixed(1)],
                    ["PRD", rs.out_of_sample.prd?.toFixed(3)],
                  ] as const
                ).map(([k, v]) => (
                  <div key={k} className="rounded-[10px] bg-white/[0.03] p-3 ring-1 ring-white/[0.06]">
                    <dt className="text-[11.5px] text-ink-3">{k}</dt>
                    <dd className="tabular mt-1 text-[22px] font-semibold tracking-[-0.03em] text-ink">{v ?? "—"}</dd>
                  </div>
                ))}
              </dl>
            ) : (
              <div className="mt-6">
                <Pending what="The ratio study" />
              </div>
            )}
            <p className="mt-auto pt-5 text-[12.5px] leading-snug text-ink-3">
              County-wide, assessments meet the IAAO standards. The problem is individual homes: that is what a second look is for.
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

function fmtUnit(v: number | null, unit: string) {
  if (v == null) return "not measured";
  if (unit === "USD") return usdCompact(v);
  if (unit === "percent") return `${v.toFixed(2)}%`;
  return int(v);
}

/* ------------------------------ closing band ------------------------------ */

export function ClosingBand() {
  const ref = useRef<HTMLDivElement>(null);
  const near = useInView(ref, { margin: "200px 0px", once: true });
  const live = useInView(ref);
  const reduce = useReducedMotion();
  return (
    <section aria-labelledby="cta-title" className="mx-auto max-w-[1200px] px-4 pb-24 md:px-6">
      <div ref={ref} className="relative isolate overflow-hidden rounded-[22px] bg-[radial-gradient(120%_140%_at_50%_120%,#7a4a1c_0%,#2a1d10_38%,#07080a_80%)] ring-1 ring-white/[0.08]">
        {near && (
          <div aria-hidden className="absolute inset-0 animate-in fade-in duration-700">
            <GrainGradient
              style={{ width: "100%", height: "100%" }}
              colorBack="#07080a"
              colors={["#a8dcff", "#12324a", "#f2a65a", "#07080a"]}
              softness={0.85}
              intensity={0.28}
              noise={0.18}
              shape="wave"
              speed={reduce || !live ? 0 : 0.3}
              maxPixelCount={1_200_000}
              minPixelRatio={1}
            />
          </div>
        )}
        <div aria-hidden className="pointer-events-none absolute inset-0 z-[1] bg-[radial-gradient(55%_60%_at_50%_50%,rgb(7_8_10/0.75),transparent)]" />
        <div className="relative z-10 flex flex-col items-center px-6 py-20 text-center md:py-28">
          <h2 id="cta-title" className="max-w-2xl text-[34px] font-semibold leading-[1.04] tracking-[-0.045em] text-white md:text-[54px]">
            Take a second look before the deadline.
          </h2>
          <p className="mt-5 max-w-md text-[16px] leading-relaxed text-white/75">Two minutes to check. Free to appeal. The evidence packet is yours to print.</p>
          <div className="mt-9 flex flex-wrap justify-center gap-2">
            <Link href="/#check" className="inline-flex h-11 items-center gap-2 rounded-full bg-white px-5 text-[14.5px] font-medium text-[#07080a] transition-[background-color,transform] duration-150 hover:bg-white/90 active:scale-[0.97]">
              Check my home
              <ArrowRight aria-hidden className="size-4" />
            </Link>
            <Link href="/map" className="inline-flex h-11 items-center rounded-full bg-white/10 px-5 text-[14.5px] font-medium text-white ring-1 ring-white/15 backdrop-blur transition-[background-color,transform] duration-150 hover:bg-white/15 active:scale-[0.97]">
              Explore the county map
            </Link>
          </div>
        </div>
      </div>
    </section>
  );
}
