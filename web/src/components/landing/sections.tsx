"use client";

import { ArrowRight, CalendarDays, CornerDownLeft, FileText, MapPin, Search, X } from "lucide-react";
import Link from "next/link";
import { Band, ExternalLink } from "@/components/site/chrome";
import { CountyLines } from "@/components/site/county";
import { Rise } from "@/components/site/motion";
import { useMeta } from "@/lib/data";
import { int, longDate, pct, pctRaw, usdCompact } from "@/lib/format";
import { daysUntil } from "@/lib/tax";
import type { Meta } from "@/lib/types";
import { cn } from "@/lib/utils";

function Pending({ what }: { what: string }) {
  return (
    <div role="status" className="t-small flex items-center gap-2 text-ink-3">
      <span className="skeleton inline-block h-3 w-3" /> {what} is still being built by the data pipeline.
    </div>
  );
}

function SectionHead({ id, eyebrow, title, body, children }: { id: string; eyebrow: string; title: React.ReactNode; body?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="grid gap-6 md:grid-cols-2 md:items-end">
      <div>
        <p className="t-label flex items-center gap-2 text-brand">
          <span aria-hidden className="size-1.5 rounded-[2px] bg-brand" />
          {eyebrow}
        </p>
        <Rise>
          <h2 id={id} className="t-h2 mt-3 max-w-[34rem]">
            {title}
          </h2>
        </Rise>
      </div>
      {(body || children) && (
        <div className="md:justify-self-end">
          {body && <p className="t-body max-w-md">{body}</p>}
          {children}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ proof stats ------------------------------ */

export function ProofStats() {
  const meta = useMeta();
  return (
    <Band aria-labelledby="proof-title" className="px-4 py-20 md:px-8 md:py-24">
      <SectionHead
        id="proof-title"
        eyebrow="Why it matters"
        title="Assessments set the tax bill. Most owners never check theirs."
        body="The appeal is free. We tested a second opinion on home sales the state never saw, and published every number behind it."
      />
      {meta.status === "ready" ? <StatGrid meta={meta.data} /> : <div className="mt-14">{meta.status === "error" ? <p className="text-bad">{meta.error}</p> : <Pending what="meta.json" />}</div>}
    </Band>
  );
}

function StatGrid({ meta }: { meta: Meta }) {
  const bt = meta.backtest;
  const hs = meta.homestead;
  const appeal = meta.tax?.appeal;
  const days = appeal?.deadline ? daysUntil(appeal.deadline) : null;
  const cells = [
    {
      label: "Accuracy on unseen sales",
      value: bt?.model?.within10 != null ? `${(bt.model.within10 * 100).toFixed(1)}%` : "—",
      text:
        bt?.model?.within10 != null && bt?.baseline?.within10 != null ? (
          <>
            of {int(bt.test?.n)} homes sold in 2026 were valued within 10% of the price by our model, against <span className="font-medium text-ink">{pct(bt.baseline.within10)}</span> for the state&apos;s own value scaled to the market.
          </>
        ) : (
          "Backtest not measured yet."
        ),
      link: { href: "/evidence#backtest", label: "How it was tested" },
    },
    {
      label: "Homestead credit gap",
      value: hs?.no_application != null ? int(hs.no_application) : "—",
      text:
        hs?.no_application != null ? (
          <>
            owner-occupied homes ({pct(hs.share)} of {int(hs.owner_occupied)}) show no homestead credit application in the state&apos;s open data. The credit caps how fast taxable value can rise.
          </>
        ) : (
          "Homestead gap not measured yet."
        ),
      link: { href: "/method#homestead", label: hs?.codes_verified ? "How the count was made" : "County figure; code meanings inferred, confirm on SDAT" },
    },
    {
      label: "Time left to appeal",
      value: days != null ? (days >= 0 ? `${days} ${days === 1 ? "day" : "days"}` : "Closed") : "—",
      text: appeal?.deadline ? (
        <>
          to file a free {appeal.deadline_applies_to?.split("(")[0].trim() ?? "appeal"}. The deadline is <span className="font-medium text-ink">{longDate(appeal.deadline)}</span> for homes not being reassessed this year.
        </>
      ) : (
        "Deadline not measured yet."
      ),
      link: appeal?.source_url ? { href: appeal.source_url, label: "SDAT appeal process", external: true } : null,
    },
  ];
  return (
    <div className="mt-14 grid overflow-hidden rounded-xl border border-line bg-raised shadow-card md:grid-cols-3">
      {cells.map((c, i) => (
        <div key={c.label} className={cn("flex flex-col p-6 md:p-7", i > 0 && "border-t border-line md:border-l md:border-t-0")}>
          <p className="t-label">{c.label}</p>
          <p className="t-stat mt-5">{c.value}</p>
          <p className="t-small mt-4">{c.text}</p>
          {c.link && (
            <div className="mt-auto pt-5">
              {"external" in c.link && c.link.external ? (
                <ExternalLink href={c.link.href} className="t-meta text-ink-2">
                  {c.link.label}
                </ExternalLink>
              ) : (
                <Link href={c.link.href} className="t-meta inline-flex items-center gap-1 text-ink-2 transition-colors hover:text-ink">
                  {c.link.label} <ArrowRight aria-hidden className="size-3" />
                </Link>
              )}
            </div>
          )}
        </div>
      ))}
    </div>
  );
}

/* ------------------------------ how it works ------------------------------ */

export function HowItWorks() {
  const meta = useMeta();
  const deadline = meta.status === "ready" ? (meta.data.tax?.appeal?.deadline ?? null) : null;
  const steps: { title: string; body: string; art: React.ReactNode }[] = [
    { title: "Type your street", body: "Start typing and pick your street from the list. Only Prince George's County addresses are in it.", art: <ArtStreet /> },
    { title: "Pick your house number", body: "That zip's homes load in your browser. Type the number, or choose it from the list.", art: <ArtNumber /> },
    { title: "Read the verdict", body: "Your assessment next to our estimate and its range, the nearest comparable sales, and the yearly cost of the gap.", art: <ArtVerdict /> },
    {
      title: deadline ? `File by ${longDate(deadline).replace(/, \d{4}$/, "")}` : "File the free appeal",
      body: "The right route for your home, the official form, and a printable evidence packet to bring to the hearing.",
      art: <ArtFile deadline={deadline} />,
    },
  ];
  return (
    <Band id="how" aria-labelledby="how-title" className="scroll-mt-16 px-4 py-20 md:px-8 md:py-24">
      <SectionHead id="how-title" eyebrow="How it works" title="Four steps, about two minutes" body="Second Look is not an appraisal and files nothing for you. It shows whether an appeal looks worth your time, and hands you the evidence if it does." />
      <ol className="relative mt-14 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <span aria-hidden className="absolute left-[12.5%] right-[12.5%] top-[15px] hidden h-px bg-line-2 lg:block" />
        {steps.map((s, i) => (
          <li key={s.title} className="relative">
            <Rise delay={i * 0.07} className="flex h-full flex-col">
              <span className="tabular relative z-10 mx-auto mb-4 hidden size-[30px] place-items-center rounded-full border border-line-2 bg-raised text-[13px] font-semibold text-ink shadow-card lg:grid">{i + 1}</span>
              <div className="flex h-full flex-col overflow-hidden rounded-xl border border-line bg-raised shadow-card">
                <div className="bg-dots relative grid h-[148px] place-items-center border-b border-line px-4">{s.art}</div>
                <div className="p-5">
                  <p className="t-label tabular lg:hidden">Step {i + 1}</p>
                  <h3 className="t-h3 mt-1 lg:mt-0">{s.title}</h3>
                  <p className="t-small mt-2">{s.body}</p>
                </div>
              </div>
            </Rise>
          </li>
        ))}
      </ol>
      <div className="mt-10 flex flex-wrap items-center justify-center gap-3">
        <Link href="/#check" className="group inline-flex h-10 items-center gap-1.5 rounded-lg bg-ink px-4 text-[14px] font-medium text-white shadow-card transition-colors hover:bg-ink/85">
          Start with your street <ArrowRight aria-hidden className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      </div>
    </Band>
  );
}

/* Vignettes: real interface anatomy, no invented figures. */
function MiniInput({ children }: { children: React.ReactNode }) {
  return <div className="flex h-9 w-full max-w-[15rem] items-center gap-2 rounded-lg border border-line-2 bg-raised px-2.5 text-[13px] text-ink shadow-card">{children}</div>;
}
function ArtStreet() {
  return (
    <div aria-hidden className="w-full max-w-[15rem]">
      <MiniInput>
        <Search className="size-3.5 text-ink-3" />
        <span>
          Knox R<span className="ml-px inline-block h-3.5 w-px translate-y-0.5 bg-brand" />
        </span>
      </MiniInput>
      <div className="mt-1.5 rounded-lg border border-line bg-raised p-1 shadow-pop">
        <div className="flex items-center gap-2 rounded-md bg-fill px-2 py-1.5 text-[12px]">
          <MapPin className="size-3 text-ink-3" />
          <span className="text-ink">Knox Rd</span>
          <span className="ml-auto text-ink-3">20740</span>
        </div>
      </div>
    </div>
  );
}
function ArtNumber() {
  return (
    <div aria-hidden className="w-full max-w-[15rem]">
      <MiniInput>
        <Search className="size-3.5 shrink-0 text-ink-3" />
        <span className="inline-flex items-center gap-1 rounded-md border border-brand/20 bg-brand-soft px-1.5 py-0.5 text-[11.5px] font-medium text-brand">
          Knox Rd <X className="size-3" />
        </span>
        <span className="truncate text-ink-3">House number…</span>
      </MiniInput>
      <p className="t-meta mt-2.5 flex items-center justify-center gap-1.5">
        type it, then <span className="kbd">
          <CornerDownLeft className="size-3" />
        </span>
      </p>
    </div>
  );
}
function ArtVerdict() {
  const rows: [string, string, string][] = [
    ["In line", "bg-cool", "text-cool"],
    ["Worth a look", "bg-flare", "text-flare"],
    ["Likely over-assessed", "bg-amber", "text-amber"],
  ];
  return (
    <div aria-hidden className="flex w-full max-w-[15rem] flex-col gap-1.5">
      {rows.map(([l, dot, text], i) => (
        <div key={l} className={cn("flex items-center gap-2 rounded-lg border bg-raised px-2.5 py-1.5 text-[12px] font-medium shadow-card", i === 2 ? "border-amber/30" : "border-line", text)}>
          <span className={cn("size-1.5 rounded-full", dot)} />
          {l}
        </div>
      ))}
    </div>
  );
}
function ArtFile({ deadline }: { deadline: string | null }) {
  return (
    <div aria-hidden className="w-full max-w-[15rem] rounded-lg border border-line bg-raised p-3 shadow-card">
      <div className="flex items-center gap-2 text-[12px] font-medium text-ink">
        <FileText className="size-3.5 text-ink-3" /> Petition for Review
      </div>
      <div className="mt-2 space-y-1">
        <div className="h-1.5 w-full rounded-full bg-fill" />
        <div className="h-1.5 w-4/5 rounded-full bg-fill" />
      </div>
      {deadline && (
        <p className="mt-2.5 inline-flex items-center gap-1 rounded-md bg-amber-soft px-1.5 py-0.5 text-[11.5px] font-medium text-amber">
          <CalendarDays className="size-3" /> due {longDate(deadline)}
        </p>
      )}
    </div>
  );
}

/* ------------------------------ evidence teaser ------------------------------ */

export function EvidenceTeaser() {
  const meta = useMeta();
  const rows = meta.status === "ready" ? (meta.data.replication ?? []) : [];
  const rs = meta.status === "ready" ? meta.data.ratio_study : null;
  return (
    <Band aria-labelledby="ev-title" className="px-4 py-20 md:px-8 md:py-24">
      <SectionHead id="ev-title" eyebrow="Why trust it" title="We rebuilt the state's numbers first" body="Before judging anyone's assessment, we reproduced SDAT's own published totals from the raw parcel file, then scored the state and our model on sales neither had seen.">
        <Link href="/evidence" className="group mt-4 inline-flex items-center gap-1.5 text-[14px] font-medium text-brand transition-colors hover:text-brand-2">
          Read the evidence
          <ArrowRight aria-hidden className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
        </Link>
      </SectionHead>
      <div className="mt-12 grid gap-4 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <div className="overflow-hidden rounded-xl border border-line bg-raised shadow-card">
          <div className="flex items-baseline justify-between gap-4 border-b border-line px-5 py-4">
            <p className="t-card-title">Replication: published vs ours</p>
            <p className="t-meta">SDAT 2026 report</p>
          </div>
          {meta.status !== "ready" ? (
            <div className="p-5">
              <Pending what="The replication table" />
            </div>
          ) : (
            <ul className="divide-y divide-line">
              {rows.map((r) => (
                <li key={r.label} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 px-5 py-3.5">
                  <span className="min-w-0">
                    <span className="block text-[14px] text-ink">{r.label}</span>
                    <span className="tabular t-meta block">
                      published {fmtUnit(r.published, r.unit)} · ours {fmtUnit(r.ours, r.unit)}
                    </span>
                  </span>
                  <span className="tabular rounded-md bg-cool-soft px-2 py-0.5 text-[12.5px] font-medium text-cool">{r.unit === "percent" ? `${pctRaw(r.diff_pct)} pt` : pctRaw(r.diff_pct)}</span>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="flex flex-col rounded-xl border border-line bg-raised p-5 shadow-card">
          <p className="t-card-title">Uniformity on unseen sales</p>
          <p className="t-meta mt-1">IAAO ratio study of the state&apos;s 2026 values</p>
          {rs?.out_of_sample ? (
            <dl className="mt-5 grid grid-cols-3 divide-x divide-line rounded-lg border border-line">
              {(
                [
                  ["Median ratio", rs.out_of_sample.median_ratio?.toFixed(3)],
                  ["COD", rs.out_of_sample.cod?.toFixed(1)],
                  ["PRD", rs.out_of_sample.prd?.toFixed(3)],
                ] as const
              ).map(([k, v]) => (
                <div key={k} className="p-3">
                  <dt className="t-meta">{k}</dt>
                  <dd className="tabular mt-1 text-[22px] font-semibold tracking-[-0.03em] text-ink">{v ?? "—"}</dd>
                </div>
              ))}
            </dl>
          ) : (
            <div className="mt-6">
              <Pending what="The ratio study" />
            </div>
          )}
          <p className="t-small mt-auto pt-5">County-wide, assessments meet the IAAO standards. The problem is individual homes: that is what a second look is for.</p>
        </div>
      </div>
    </Band>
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
  const meta = useMeta();
  const deadline = meta.status === "ready" ? (meta.data.tax?.appeal?.deadline ?? null) : null;
  return (
    <Band aria-labelledby="cta-title" className="px-4 py-16 md:px-8 md:py-20">
      <div className="relative isolate overflow-hidden rounded-2xl border border-line bg-raised shadow-card">
        <div aria-hidden className="bg-dots fade-edges absolute inset-0 -z-10 opacity-70" />
        <div className="grid items-center gap-8 md:grid-cols-[minmax(0,1.1fr)_minmax(0,1fr)]">
          <div className="px-6 py-14 md:px-12 md:py-16">
            <h2 id="cta-title" className="t-h2 max-w-[28rem]">
              Take a second look{deadline ? ` before ${longDate(deadline)}` : " before the deadline"}.
            </h2>
            <p className="t-body mt-4 max-w-md">Two minutes to check. Free to appeal. The evidence packet is yours to print.</p>
            <div className="mt-8 flex flex-wrap gap-2">
              <Link href="/#check" className="group inline-flex h-10 items-center gap-1.5 rounded-lg bg-ink px-4 text-[14px] font-medium text-white shadow-card transition-colors hover:bg-ink/85">
                Check my home
                <ArrowRight aria-hidden className="size-4 transition-transform duration-200 group-hover:translate-x-0.5" />
              </Link>
              <Link href="/map" className="inline-flex h-10 items-center rounded-lg border border-line-2 bg-raised px-4 text-[14px] font-medium text-ink shadow-card transition-colors hover:bg-fill">
                Explore the county map
              </Link>
            </div>
          </div>
          <div className="relative hidden h-full min-h-[340px] md:block">
            <div className="absolute inset-y-8 right-12 flex items-center">
              <CountyLines className="h-full w-auto text-ink-3/50" width={400} />
            </div>
          </div>
        </div>
      </div>
    </Band>
  );
}
