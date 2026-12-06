"use client";

import { CalendarClock, Check, ExternalLink as ExtIcon, ListChecks } from "lucide-react";
import Link from "next/link";
import { useId } from "react";
import { CopyButton } from "@/components/result/parts";
import { findRoute, routeKind, sdatIds } from "@/lib/appeal";
import { longDate } from "@/lib/format";
import { daysUntil } from "@/lib/tax";
import type { Meta, Parcel } from "@/lib/types";
import { cn } from "@/lib/utils";
import { homeProgress } from "./model";
import { dispatch, useGuideState, useHydrated } from "./store";
import { Term } from "./Term";

type Item = { id: string; title: React.ReactNode; body: React.ReactNode };

function Ext({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-medium text-brand underline decoration-brand/30 underline-offset-[3px] hover:decoration-brand">
      {children}
      <ExtIcon aria-hidden className="size-3" />
      <span className="sr-only"> (opens in a new tab)</span>
    </a>
  );
}

/**
 * The end of the flow (Stripe's account checklist pattern): what to check, what to bring, where to
 * file and by when, ticked off and remembered on this device. Every link, rule and date is from
 * meta.json; the route is chosen by the same rule as the appeal panel (lib/appeal.ts).
 */
export function AppealChecklist({ p, meta, zip }: { p: Parcel; meta: Meta | null; zip: string }) {
  const s = useGuideState();
  const hydrated = useHydrated();
  const checked = hydrated ? homeProgress(s, zip, p.acct).checked : [];
  const headingId = useId();
  const kind = routeKind(p);
  const route = findRoute(meta, kind);
  const appeal = meta?.tax?.appeal;
  const deadline = kind === "petition" ? (route?.deadline ?? appeal?.deadline ?? null) : null;
  const days = deadline ? daysUntil(deadline) : null;
  const ids = sdatIds(p.acct);
  const search = meta?.sdat_link?.search_url;

  const items: Item[] = [
    {
      id: "facts",
      title: "Check the facts on your SDAT record",
      body: (
        <>
          Size, year built, condition. A wrong fact is the easiest appeal to win.{" "}
          {search && <Ext href={search}>SDAT property search</Ext>}
          {ids && (
            <span className="mt-1.5 flex flex-wrap items-center gap-2">
              District <span className="tabular font-mono text-ink">{ids.district}</span> · Account <span className="tabular font-mono text-ink">{ids.account}</span>
              <CopyButton text={ids.account} label="Copy account number" />
            </span>
          )}
        </>
      ),
    },
    {
      id: "packet",
      title: "Print or save your evidence packet",
      body: (
        <>
          The state&apos;s value, our estimate and range, the comparable sales and how they were chosen.{" "}
          <Link href={`/home/${zip}/${p.acct}/packet`} className="font-medium text-brand underline decoration-brand/30 underline-offset-[3px] hover:decoration-brand">
            Open the packet
          </Link>
        </>
      ),
    },
    ...(kind === "petition"
      ? [
          {
            id: "form",
            title: `Get the official ${route?.name ?? "Petition for Review"} form`,
            body: (
              <>
                {route?.form_url ? <Ext href={route.form_url}>Download the form from SDAT</Ext> : appeal?.source_url ? <Ext href={appeal.source_url}>SDAT appeal process</Ext> : "See SDAT's appeal process page."}{" "}
                · <Term k="petition">What is a Petition for Review?</Term>
              </>
            ),
          },
          {
            id: "file",
            title: deadline ? `File it by ${longDate(deadline)}` : "File it before the deadline",
            body: (
              <>
                {route?.deadline_rule && <q>{route.deadline_rule}</q>} {route?.url && <Ext href={route.url}>Where and how to file (SDAT)</Ext>}
              </>
            ),
          },
        ]
      : kind === "reassessment"
        ? [
            {
              id: "notice",
              title: "Watch for your reassessment notice",
              body: "This home is in the group being reassessed for January 1, 2027. Its new value isn't public yet, so our flag is on the current one.",
            },
            {
              id: "file",
              title: "Appeal the notice in time",
              body: (
                <>
                  {route?.deadline_rule && <q>{route.deadline_rule}</q>} {route?.url && <Ext href={route.url}>SDAT online appeal</Ext>} ·{" "}
                  <Term k="reassessment-appeal">What is a reassessment appeal?</Term>
                </>
              ),
            },
          ]
        : [
            {
              id: "file",
              title: "Check which appeal applies",
              body: <>We couldn&apos;t tell this home&apos;s assessment group. {appeal?.source_url && <Ext href={appeal.source_url}>SDAT appeal process</Ext>}</>,
            },
          ]),
    {
      id: "hearing",
      title: "Bring the packet and any corrected facts to the hearing",
      body: "The first-level appeal is an informal meeting with the assessor, free of charge. If it doesn't go your way, you can appeal further to the Property Tax Assessment Appeals Board.",
    },
  ];

  const done = items.filter((i) => checked.includes(i.id)).length;
  const all = done === items.length;

  return (
    <section id="checklist" data-guide="checklist" aria-labelledby={headingId} className="scroll-mt-36 rounded-xl border border-line bg-raised p-5 shadow-card md:p-7">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <ListChecks aria-hidden className="size-4 text-brand" />
            <h2 id={headingId} className="text-[15.5px] font-semibold text-ink">
              Your appeal checklist
            </h2>
          </div>
          <p className="t-small mt-1.5">What to check, what to bring, where to file. Ticks are saved on this device only.</p>
        </div>
        {kind === "petition" && deadline && days != null && (
          <p className={cn("inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-[12.5px] font-medium ring-1", days >= 0 ? "bg-amber-soft text-amber-2 ring-amber/25" : "bg-fill text-ink-2 ring-line-2")}>
            <CalendarClock aria-hidden className="size-3.5" />
            {days >= 0 ? `${days} ${days === 1 ? "day" : "days"} left · ${longDate(deadline)}` : `Closed ${longDate(deadline)}`}
          </p>
        )}
      </div>

      <div className="mt-5 flex items-center gap-3">
        <div
          role="progressbar"
          aria-label="Checklist progress"
          aria-valuemin={0}
          aria-valuemax={items.length}
          aria-valuenow={done}
          aria-valuetext={`${done} of ${items.length} done`}
          className="h-1.5 flex-1 overflow-hidden rounded-full bg-fill"
        >
          <div className="h-full rounded-full bg-brand transition-[width] duration-(--dur-3) ease-(--ease-out) motion-reduce:transition-none" style={{ width: `${(done / items.length) * 100}%` }} />
        </div>
        <span className="t-meta tabular shrink-0">
          {done} of {items.length} done
        </span>
      </div>

      <ol className="mt-5 divide-y divide-line">
        {items.map((it, i) => {
          const on = checked.includes(it.id);
          const cid = `${headingId}-${it.id}`;
          return (
            <li key={it.id} className="grid grid-cols-[24px_minmax(0,1fr)] gap-3 py-3.5 first:pt-0 last:pb-0">
              <span className="relative mt-0.5 grid size-5 place-items-center">
                <input
                  id={cid}
                  type="checkbox"
                  checked={on}
                  onChange={(e) => dispatch({ type: "check", zip, acct: p.acct, item: it.id, on: e.target.checked })}
                  className="peer absolute inset-0 size-5 cursor-pointer appearance-none rounded-md border border-line-2 bg-raised transition-colors duration-(--dur-1) checked:border-brand checked:bg-brand focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-brand"
                />
                <Check aria-hidden className="pointer-events-none relative size-3.5 text-on-brand opacity-0 peer-checked:opacity-100" strokeWidth={3} />
              </span>
              <div className="min-w-0">
                <label htmlFor={cid} className={cn("cursor-pointer text-[14px] font-medium", on ? "text-ink-3 line-through decoration-ink-3/50" : "text-ink")}>
                  <span className="sr-only">Step {i + 1}: </span>
                  {it.title}
                </label>
                <div className="t-small mt-1">{it.body}</div>
              </div>
            </li>
          );
        })}
      </ol>

      <p aria-live="polite" className={cn("t-small mt-5 rounded-lg px-3.5 py-2.5", all ? "bg-ok-soft text-ok" : "bg-fill")}>
        {all
          ? "All done. Keep the packet with your copy of the filed form."
          : "Not an appraisal and not legal advice: Second Look tells you whether an appeal looks worth your time and hands you the evidence. You file it yourself, for free."}
      </p>
    </section>
  );
}
