"use client";

import { AlertTriangle, ArrowRight, CalendarClock, ExternalLink as ExtIcon, FileDown, FileText, Home, Info, Link2, Search, ShieldCheck } from "lucide-react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useMemo, useState } from "react";
import { AppealChecklist } from "@/components/guide/AppealChecklist";
import { JourneyBar } from "@/components/guide/Journey";
import { NextStep } from "@/components/guide/NextStep";
import { Term, TermRow } from "@/components/guide/Term";
import { AddressSearch } from "@/components/search/AddressSearch";
import { Eyebrow, ExternalLink, Panel } from "@/components/site/chrome";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { displayAddr } from "@/lib/address";
import { findRoute, newOwnerRoute, routeKind, sdatIds } from "@/lib/appeal";
import { useMeta, useParcelShard, useZips, useZipsGeo } from "@/lib/data";
import { int, longDate, pct, shortDate, usd } from "@/lib/format";
import { LINKS } from "@/lib/links";
import { compSizeGap, ownSaleSupportsAssessment } from "@/lib/shard";
import { daysUntil, inferArea, taxAreas, taxOn, type TaxArea } from "@/lib/tax";
import type { Meta, Parcel, Sale, Shard, ZipStat } from "@/lib/types";
import { cn } from "@/lib/utils";
import { reasoning } from "@/lib/verdict";
import { CompsTable, CopyButton, RangeGauge, VerdictBadge, WhatIf } from "./parts";

const MiniMap = dynamic(() => import("./MiniMap").then((m) => m.MiniMap), { ssr: false, loading: () => <div className="skeleton h-full min-h-[280px] w-full" /> });

export function ResultView({ zip, acct, example }: { zip: string; acct: string; example?: boolean }) {
  const shard = useParcelShard(zip, acct);
  const meta = useMeta();
  if (shard.status === "loading" || meta.status === "loading") return <ResultSkeleton />;
  if (shard.status === "building") return <NotFound zip={zip} why={`Homes in ${zip} are still being built by the data pipeline.`} />;
  if (shard.status === "error") return <NotFound zip={zip} why={`We couldn't load homes in ${zip}.`} />;
  const p = shard.data.parcels.find((x) => x.acct === acct);
  if (!p) return <NotFound zip={zip} why={`No parcel with account ${acct} in ${zip}.`} />;
  return <Result p={p} shard={shard.data} meta={meta.status === "ready" ? meta.data : null} example={example} />;
}

function Result({ p, shard, meta, example }: { p: Parcel; shard: Shard; meta: Meta | null; example?: boolean }) {
  const zips = useZips();
  const geo = useZipsGeo();
  const zipStat: ZipStat | null = zips.status === "ready" ? (zips.data.find((z) => z.zip === shard.zip) ?? null) : null;
  const outline = geo.status === "ready" ? (geo.data.features.find((f) => f.properties?.zip === shard.zip) ?? null) : null;
  const comps = useMemo(() => p.comps.map((i, k) => ({ sale: shard.sales[i] as Sale, n: k + 1 })).filter((c) => c.sale), [p, shard]);
  const neighbours = useMemo(() => {
    if (p.lat == null || p.lon == null) return [];
    return shard.parcels.filter((x) => x.lat != null && x.lon != null && Math.abs(x.lat - p.lat!) < 0.03 && Math.abs(x.lon - p.lon!) < 0.04);
  }, [shard, p]);
  const areas = useMemo(() => taxAreas(meta), [meta]);
  const inferred = useMemo(() => inferArea(areas, p.est_excess_value, p.est_excess_tax_yr), [areas, p]);
  const [areaId, setAreaId] = useState<string | null>(null);
  const area: TaxArea | null = areas.find((a) => a.id === areaId) ?? inferred ?? areas[0] ?? null;
  const modelled = p.model_value != null && p.assess_cur != null;
  const [worth, setWorth] = useState<number>(Math.round(p.model_value ?? p.assess_cur ?? 0));
  const [active, setActive] = useState<number | null>(null);
  const nominal = meta?.backtest?.interval?.nominal ?? null;
  const ownSale = ownSaleSupportsAssessment(p);
  const sizeGap = compSizeGap(p, shard.sales);
  const facts = [p.use?.replace(/\s*\(.*\)$/, ""), p.dwelling, p.year_built ? `built ${p.year_built}` : null, p.sqft ? `${int(p.sqft)} sq ft` : null, p.land_sqft ? `${int(p.land_sqft)} sq ft lot` : null].filter(Boolean);

  return (
    <div className="stagger flex flex-col gap-5">
      {/* guide mount points (COORDINATION.md §8): JourneyBar, data-journey / data-guide hooks, NextStep, TermRow, AppealChecklist */}
      <JourneyBar zip={shard.zip} acct={p.acct} />
      {/* ---------------- header ---------------- */}
      <header className="flex flex-col gap-6 pb-4 md:flex-row md:items-end md:justify-between" style={{ "--i": 0 } as React.CSSProperties}>
        <div className="min-w-0">
          <Eyebrow>
            {zipStat?.city ? `${displayAddr(zipStat.city)}, MD ${shard.zip}` : `Prince George's County, MD ${shard.zip}`} · Account {p.acct}
          </Eyebrow>
          <h1 className="t-h1 mt-2">{displayAddr(p.addr)}</h1>
          <p className="t-small mt-2 text-ink-3">{facts.join(" · ")}</p>
          <div data-guide="verdict" className="mt-5 flex flex-wrap items-center gap-3">
            <VerdictBadge flag={p.flag} size="lg" />
            {p.val_date && <span className="t-meta">Compared at the state&apos;s valuation date, {longDate(p.val_date)}</span>}
            {example && <span className="rounded-md border border-line bg-raised px-2 py-0.5 text-[12px] text-ink-2 shadow-card">Example picked from the live data</span>}
          </div>
        </div>
        <div className="no-print flex shrink-0 flex-wrap gap-2">
          <Link
            href={`/home/${shard.zip}/${p.acct}/packet`}
            data-guide="packet"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-ink px-4 text-[14px] font-medium text-white shadow-[0_1px_2px_rgb(15_16_20/0.2),inset_0_1px_0_rgb(255_255_255/0.12)] transition-colors hover:bg-ink/85"
          >
            <FileDown aria-hidden className="size-4" /> Evidence packet
          </Link>
          <ShareButton />
        </div>
      </header>

      <div className="flex items-start gap-3 rounded-lg border border-brand/15 bg-brand-soft px-4 py-3 text-[13.5px] leading-relaxed text-ink-2" style={{ "--i": 1 } as React.CSSProperties}>
        <Info aria-hidden className="mt-0.5 size-4 shrink-0 text-brand" />
        <p>
          <span className="font-medium text-ink">This is not an appraisal.</span> It is a statistical estimate from public records, tested on real sales. It has never seen inside your home. Use it to decide whether an appeal is worth your time, and bring the comparable sales as evidence.
        </p>
      </div>

      {!modelled ? (
        <Panel className="p-6" data-journey="verdict" style={{ "--i": 2 } as React.CSSProperties}>
          <h2 className="t-h3">No model estimate for this parcel</h2>
          <p className="mt-2 max-w-2xl text-[14px] leading-relaxed text-ink-3">{reasoning(p, meta)[0]}</p>
          <p className="mt-2 text-[14px] text-ink-3">The state&apos;s value is {usd(p.assess_cur)}. The appeal routes below still apply.</p>
          <NextStep label="See how to appeal anyway" target="#appeal" />
        </Panel>
      ) : (
        <>
          {/* ---------------- valuation + tax ---------------- */}
          <div data-journey="verdict" className="grid gap-5 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]" style={{ "--i": 2 } as React.CSSProperties}>
            <Panel className="p-5 md:p-7">
              <div className="flex items-baseline justify-between gap-4">
                <h2 className="t-card-title">State&apos;s value vs our estimate</h2>
                <span className="t-meta tabular">{p.ratio != null ? `Ratio ${p.ratio.toFixed(3)}` : ""}</span>
              </div>
              <div data-guide="gauge" className="mt-8">
                <RangeGauge p={p} comps={comps.map((c) => c.sale)} nominal={nominal} worth={worth !== p.model_value ? worth : null} />
              </div>
              <div className="mt-7 space-y-2.5 border-t border-line pt-5">
                {reasoning(p, meta).map((t, i) => (
                  <p key={i} className={cn("text-[14px] leading-relaxed", i === 0 ? "text-ink" : "text-ink-2")}>
                    {t}
                  </p>
                ))}
                <TermRow terms={["full-cash-value", "model-estimate", "range", "ratio", "valuation-date"]} className="pt-1.5" />
              </div>
              {sizeGap != null && sizeGap > 0.3 && (
                <div className="mt-5 flex gap-3 rounded-lg border border-flare/25 bg-flare-soft px-3.5 py-3 text-[13px] leading-relaxed text-ink-2">
                  <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-flare" />
                  <p>
                    <span className="font-medium text-ink">Treat this estimate with extra caution.</span> The nearest comparable sales differ from this home&apos;s recorded size ({int(p.sqft)} sq ft) by a median of {Math.round(sizeGap * 100)}%. Unusual homes are where the model is least reliable; check the recorded facts on SDAT first.
                  </p>
                </div>
              )}
              {ownSale && (
                <div className="mt-5 flex gap-3 rounded-[10px] border border-flare/25 bg-flare-soft px-3.5 py-3 text-[13px] leading-relaxed text-ink-2">
                  <AlertTriangle aria-hidden className="mt-0.5 size-4 shrink-0 text-flare" />
                  <p>
                    <span className="font-medium text-ink">Your own sale points the other way.</span> This home sold for {usd(p.last_sale_price)} on {shortDate(p.last_sale_date)}, at or above the state&apos;s value. A recent arm&apos;s-length sale of the home itself is the strongest evidence in an appeal, so an appeal is unlikely to lower the value.
                  </p>
                </div>
              )}
              {comps.length > 0 ? (
                <NextStep label="See the sales behind this estimate" target="#comps" detail="Step 3: check the evidence." />
              ) : (
                <NextStep label="See how to appeal" target="#appeal" detail="No comparable sales for this home." />
              )}
            </Panel>

            <ExcessTax p={p} area={area} areas={areas} inferred={inferred} setAreaId={setAreaId} meta={meta} />
          </div>

          {/* ---------------- what-if ---------------- */}
          <Panel className="p-5 md:p-7" data-guide="whatif" style={{ "--i": 3 } as React.CSSProperties}>
            <div className="grid gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]">
              <div>
                <Eyebrow>What if</Eyebrow>
                <h2 className="t-h3 mt-2 text-[22px]">You know your home better than any model.</h2>
                <p className="t-small mt-3">
                  Move the slider to what you think the home would sell for at the valuation date. The tax difference updates as you go, using your taxing area&apos;s published rate. It is a lower bound: it leaves out special-area rates and assumes no homestead cap.
                </p>
              </div>
              <WhatIf p={p} area={area} worth={worth} setWorth={setWorth} comps={comps.map((c) => c.sale)} />
            </div>
          </Panel>

          {/* ---------------- comps ---------------- */}
          <Panel id="comps" data-journey="evidence" className="scroll-mt-36 p-5 md:p-7" style={{ "--i": 4 } as React.CSSProperties}>
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 className="t-card-title">Comparable sales</h2>
                <p className="t-small mt-1 max-w-2xl text-ink-3">
                  {meta?.comps
                    ? `The ${comps.length} nearest arm's-length sales within ${meta.comps.max_km ?? "?"} km and ${meta.comps.window_months ?? "?"} months, ranked by distance, size, age, recency and use. "Adjusted" moves each price to ${longDate(meta.comps.time_adjusted_to)} with a county repeat-sales index.`
                    : "Nearby arm's-length sales, time-adjusted."}
                </p>
              </div>
              <span className="t-meta">Hover a row or a pin to match them</span>
            </div>
            <TermRow terms={["comps", "arms-length", "time-adjusted"]} className="mt-3" />
            {comps.length ? (
              <div className="mt-5 grid gap-5">
                <div data-guide="comps">
                  <CompsTable home={p} comps={comps} active={active} onActive={setActive} />
                </div>
                <div className="h-[320px]">
                  <MiniMap home={p} comps={comps} neighbours={neighbours} outline={outline as GeoJSON.Feature | null} active={active} onActive={setActive} />
                </div>
              </div>
            ) : (
              <p className="mt-4 text-[13.5px] text-ink-3">No comparable sale met the rules for this home.</p>
            )}
            <NextStep label="Print your evidence packet" href={`/home/${shard.zip}/${p.acct}/packet`} detail="These sales, your values and how they were chosen, on one printable page." />
          </Panel>
        </>
      )}

      {/* ---------------- homestead + appeal ---------------- */}
      <div data-journey="appeal" className="grid gap-5 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)]" style={{ "--i": 5 } as React.CSSProperties}>
        <HomesteadPanel meta={meta} acct={p.acct} zipStat={zipStat} />
        <AppealPanel meta={meta} p={p} zip={shard.zip} />
      </div>

      <AppealChecklist p={p} meta={meta} zip={shard.zip} />

      <div className="no-print bg-dots mt-6 rounded-xl border border-line p-5 md:p-6" style={{ "--i": 6 } as React.CSSProperties}>
        <p className="t-card-title mb-3">Check another home</p>
        <AddressSearch size="md" />
      </div>
    </div>
  );
}

/* ------------------------------ excess tax ------------------------------ */

function ExcessTax({ p, area, areas, inferred, setAreaId, meta }: { p: Parcel; area: TaxArea | null; areas: TaxArea[]; inferred: TaxArea | null; setAreaId: (id: string) => void; meta: Meta | null }) {
  const flagged = (p.flag ?? 0) >= 1 && p.est_excess_tax_yr != null && p.est_excess_tax_yr > 0;
  // Follow the chosen taxing area, with the same arithmetic as the what-if (so the two always agree);
  // the pipeline's own figure is the fallback when no area is known. Tests hold the two within $2.
  const yearly = flagged ? (area && p.est_excess_value != null ? taxOn(p.est_excess_value, area.total) : p.est_excess_tax_yr!) : 0;
  const text = flagged ? `$${Math.round(yearly).toLocaleString("en-US")}` : "$0";
  return (
    <Panel data-guide="excess-tax" className={cn("relative overflow-hidden p-5 md:p-7", flagged && "border-amber/25")}>
      {flagged && <div aria-hidden className="absolute inset-x-0 top-0 h-1 bg-amber" />}
      <h2 className="t-card-title">Estimated excess tax</h2>
      <p className="t-meta mt-1">Per year, if the state&apos;s value came down to our estimate</p>
      <p className={cn("tabular mt-6 text-[56px] font-semibold leading-none tracking-[-0.04em] md:text-[64px]", flagged ? "text-amber-2" : "text-ink")}>
        {text}
        <span className="ml-2 align-middle font-sans text-[15px] font-medium tracking-normal text-ink-3">/ yr</span>
      </p>
      <p className="mt-3 text-[13px] leading-relaxed text-ink-2">
        {flagged ? (
          <>
            <span className="font-medium text-ink">At least</span> this much: {usd(p.est_excess_value)} of excess value at {area ? `${area.name}'s` : "the"} rate. A lower bound, not a bill.
          </>
        ) : p.flag === 0 ? (
          "Our estimate does not support a lower value, so we don't count any excess."
        ) : (
          "Not measured for this parcel."
        )}
      </p>
      {areas.length > 0 && (
        <div className="mt-5 border-t border-line pt-4">
          <label htmlFor="tax-area" className="text-[12.5px] text-ink-3">
            Taxing area {inferred ? "(matched from the published rates)" : "(choose yours: we can't tell from the data)"}
          </label>
          <select
            id="tax-area"
            value={area?.id ?? ""}
            onChange={(e) => setAreaId(e.target.value)}
            className="mt-1.5 h-9 w-full rounded-md border border-line-2 bg-raised px-2.5 text-[13.5px] text-ink shadow-card focus:border-brand focus:outline-none focus:ring-[3px] focus:ring-brand/15"
          >
            {areas.map((a) => (
              <option key={a.id} value={a.id}>
                {a.name} · ${a.total.toFixed(3)} per $100
              </option>
            ))}
          </select>
          {area && (
            <p className="tabular mt-2 text-[11.5px] leading-relaxed text-ink-3">
              {area.parts.map((x) => `${x.name} ${x.rate}`).join(" + ")} = {area.total.toFixed(4)} per $100.{" "}
              <ExternalLink href={area.source_url}>SDAT FY2027 rate table</ExternalLink>
            </p>
          )}
        </div>
      )}
      <p className="mt-4 text-[11.5px] leading-relaxed text-ink-3">Leaves out Prince George&apos;s special-area rates and the homestead cap, so the true figure is likely higher; a home held down by the cap may save less this year.</p>
      {meta?.tax?.est_excess_tax_assumptions && (
        <details className="mt-2 text-[11.5px] text-ink-3">
          <summary className="cursor-pointer hover:text-ink-2">The exact formula</summary>
          <p className="mt-1.5 font-mono text-[11px] leading-relaxed">{meta.tax.est_excess_tax_assumptions}</p>
        </details>
      )}
    </Panel>
  );
}

/* ------------------------------ homestead ------------------------------ */

function HomesteadPanel({ meta, acct, zipStat }: { meta: Meta | null; acct: string; zipStat: ZipStat | null }) {
  const hs = meta?.homestead;
  const ids = sdatIds(acct);
  const search = meta?.sdat_link?.search_url;
  return (
    <Panel className="scroll-mt-36 p-5 md:p-7" id="homestead" data-guide="homestead">
      <div className="flex items-center gap-2">
        <Home aria-hidden className="size-4 text-ink-3" />
        <h2 className="t-card-title">Homestead credit check</h2>
      </div>
      <p className="mt-2 text-[13.5px] leading-relaxed text-ink-2">
        If you live in the home, Maryland&apos;s <Term k="homestead">homestead credit</Term> limits how fast its taxable value can rise ({meta?.tax?.homestead_cap_pct ?? "?"}% a year for the county). You have to apply once.
      </p>
      <dl className="mt-5 grid grid-cols-2 divide-x divide-line rounded-lg border border-line">
        <div className="p-3.5">
          <dt className="text-[11.5px] text-ink-3">County-wide</dt>
          <dd className="tabular mt-1 text-[22px] font-semibold tracking-[-0.03em] text-ink">{pct(hs?.share)}</dd>
          <dd className="text-[11.5px] leading-snug text-ink-3">of {int(hs?.owner_occupied)} owner-occupied homes show no application</dd>
        </div>
        <div className="p-3.5">
          <dt className="text-[11.5px] text-ink-3">In {zipStat?.zip ?? "this zip"}</dt>
          <dd className="tabular mt-1 text-[22px] font-semibold tracking-[-0.03em] text-ink">{pct(zipStat?.homestead_gap_share)}</dd>
          <dd className="text-[11.5px] leading-snug text-ink-3">of {int(zipStat?.n_owner_occupied)} owner-occupied homes</dd>
        </div>
      </dl>
      <p className="mt-3 text-[11.5px] leading-relaxed text-ink-3">
        {hs?.codes_verified ? "Code meanings verified." : "Inferred from the state file; confirm on SDAT. The state does not publish what its homestead codes mean, so “no application” assumes a blank code means none was filed."}
      </p>
      <div className="mt-5 rounded-lg bg-fill p-4">
        <p className="flex items-center gap-2 text-[13.5px] font-medium text-ink">
          <ShieldCheck aria-hidden className="size-4 text-brand" /> Check your own status
        </p>
        <p className="mt-1.5 text-[12.5px] leading-relaxed text-ink-2">
          We deliberately don&apos;t show any single home&apos;s homestead status: a public list of homes without the credit would be a target list. Look yours up on SDAT: search by account number.
        </p>
        {ids && (
          <div className="mt-3 flex flex-wrap items-center gap-2 text-[12.5px] text-ink-2">
            <span>
              District <span className="tabular font-medium text-ink">{ids.district}</span> · Account <span className="tabular font-medium text-ink">{ids.account}</span>
            </span>
            <CopyButton text={ids.account} label="Copy account number" />
          </div>
        )}
        <div className="mt-3 flex flex-wrap gap-2">
          {search && (
            <a href={search} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-ink px-3.5 text-[13px] font-medium text-white shadow-card hover:bg-ink/85">
              <Search aria-hidden className="size-3.5" /> SDAT property search
              <span className="sr-only"> (opens in a new tab)</span>
            </a>
          )}
          <a href={LINKS.homesteadApplication} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-line-2 bg-raised px-3.5 text-[13px] font-medium text-ink shadow-card hover:bg-fill">
            Apply for the credit <ExtIcon aria-hidden className="size-3.5" />
            <span className="sr-only"> (opens in a new tab)</span>
          </a>
        </div>
        {meta?.sdat_link?.how_to_search && <p className="mt-3 text-[11.5px] leading-relaxed text-ink-3">How: {meta.sdat_link.how_to_search}.</p>}
      </div>
      <NextStep label="Now, how to appeal" target="#appeal" className="lg:hidden" />
    </Panel>
  );
}

/* ------------------------------ appeal ------------------------------ */

function AppealPanel({ meta, p, zip }: { meta: Meta | null; p: Parcel; zip: string }) {
  const kind = routeKind(p);
  const route = findRoute(meta, kind);
  const owner = newOwnerRoute(meta);
  const appeal = meta?.tax?.appeal;
  const deadline = kind === "petition" ? (route?.deadline ?? appeal?.deadline ?? null) : null;
  const days = deadline ? daysUntil(deadline) : null;
  const ids = sdatIds(p.acct);
  const steps: { title: string; body: React.ReactNode }[] = [
    {
      title: "Find your SDAT record",
      body: (
        <>
          Search {meta?.sdat_link?.search_url ? <ExternalLink href={meta.sdat_link.search_url}>SDAT Real Property Search</ExternalLink> : "SDAT Real Property Search"} by account number
          {ids ? ` (district ${ids.district}, account ${ids.account})` : ""} and check the facts: size, year built, condition. A wrong fact is the easiest appeal to win.
        </>
      ),
    },
    {
      title: "Print your evidence",
      body: (
        <>
          The <Link href={`/home/${zip}/${p.acct}/packet`} className="text-ink underline decoration-line-2 underline-offset-[3px] hover:decoration-ink-3">evidence packet</Link> lists the state&apos;s value, our estimate and range, the comparable sales and how they were chosen.
        </>
      ),
    },
    kind === "petition"
      ? {
          title: `File a ${route?.name ?? "Petition for Review"}${deadline ? ` by ${longDate(deadline)}` : ""}`,
          body: (
            <>
              {route?.deadline_rule && <q className="text-ink-2">{route.deadline_rule}</q>}{" "}
              {route?.form_url && (
                <>
                  Use the <ExternalLink href={route.form_url}>official petition form</ExternalLink>.{" "}
                </>
              )}
              {route?.url && <ExternalLink href={route.url}>SDAT appeal process</ExternalLink>}
            </>
          ),
        }
      : kind === "reassessment"
        ? {
            title: "Wait for your reassessment notice, then appeal within 45 days",
            body: (
              <>
                This home is in the group being reassessed for January 1, 2027. Its new value isn&apos;t public yet, so our flag is on the current one. {route?.deadline_rule && <q className="text-ink-2">{route.deadline_rule}</q>}{" "}
                {route?.url && <ExternalLink href={route.url}>SDAT online appeal</ExternalLink>}
              </>
            ),
          }
        : { title: "Check which appeal applies", body: <>We couldn&apos;t tell this home&apos;s assessment group. {appeal?.source_url && <ExternalLink href={appeal.source_url}>SDAT appeal process</ExternalLink>}</> },
    {
      title: "Go to the hearing",
      body: "The first-level appeal is an informal meeting with the assessor, free of charge. If it doesn't go your way, you can appeal further to the Property Tax Assessment Appeals Board.",
    },
  ];
  return (
    <Panel className="scroll-mt-36 p-5 md:p-7" id="appeal">
      <div data-guide="deadline" className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <FileText aria-hidden className="size-4 text-ink-3" />
            <h2 className="t-card-title">How to appeal, for this home</h2>
          </div>
          <p className="mt-1.5 text-[12.5px] text-ink-3">
            Route chosen from the state&apos;s valuation date for this home ({p.val_date ? longDate(p.val_date) : "unknown"}). Free to file.
          </p>
        </div>
        {kind === "petition" && days != null && (
          <div className={cn("rounded-lg border px-3.5 py-2.5 text-right", days >= 0 ? "border-amber/25 bg-amber-soft" : "border-line-2 bg-fill")}>
            <p className="tabular text-[26px] font-semibold leading-none tracking-[-0.03em] text-amber-2">{days >= 0 ? days : "Closed"}</p>
            <p className="mt-1 flex items-center justify-end gap-1 text-[11.5px] text-ink-3">
              <CalendarClock aria-hidden className="size-3.5" /> {days >= 0 ? `days left · ${longDate(deadline)}` : `closed ${longDate(deadline)}`}
            </p>
          </div>
        )}
      </div>
      <ol className="mt-6 space-y-4">
        {steps.map((s, i) => (
          <li key={i} className="grid grid-cols-[28px_minmax(0,1fr)] gap-3">
            <span className="tabular grid size-7 place-items-center rounded-full border border-line-2 bg-raised text-[12.5px] font-semibold text-ink shadow-card">{i + 1}</span>
            <div>
              <p className="text-[14px] font-medium text-ink">{s.title}</p>
              <p className="mt-1 text-[13px] leading-relaxed text-ink-3">{s.body}</p>
            </div>
          </li>
        ))}
      </ol>
      <Accordion className="mt-5 border-t border-line">
        <AccordionItem value="other">
          <AccordionTrigger className="text-[13px] text-ink-2">Other routes and the exact wording</AccordionTrigger>
          <AccordionContent className="space-y-3 text-[12.5px] leading-relaxed text-ink-3">
            {appeal?.who_can_appeal_now && <p>{appeal.who_can_appeal_now}</p>}
            {owner && (
              <p>
                <span className="text-ink-2">{owner.name}:</span> {owner.deadline_rule} {owner.url && <ExternalLink href={owner.url}>Source</ExternalLink>}
              </p>
            )}
            {appeal?.as_of && <p>Checked against SDAT&apos;s pages on {longDate(appeal.as_of)}.</p>}
          </AccordionContent>
        </AccordionItem>
      </Accordion>
      <NextStep label="Open your appeal checklist" target="#checklist" detail={kind === "petition" && deadline ? `What to bring, where to file, by ${longDate(deadline)}.` : "What to bring and where to file."} />
    </Panel>
  );
}

/* ------------------------------ misc ------------------------------ */

function ShareButton() {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      onClick={async () => {
        const url = window.location.href.replace(/\?.*$/, "");
        try {
          if (navigator.share) await navigator.share({ title: document.title, url });
          else {
            await navigator.clipboard.writeText(url);
            setDone(true);
            setTimeout(() => setDone(false), 1600);
          }
        } catch {
          /* dismissed */
        }
      }}
      className="inline-flex h-10 items-center gap-2 rounded-lg border border-line-2 bg-raised px-4 text-[14px] font-medium text-ink shadow-card transition-colors hover:bg-fill"
    >
      <Link2 aria-hidden className="size-4" />
      <span aria-live="polite">{done ? "Link copied" : "Share"}</span>
    </button>
  );
}

function ResultSkeleton() {
  return (
    <div role="status" aria-label="Loading this home" className="flex flex-col gap-5">
      <div className="skeleton h-4 w-64" />
      <div className="skeleton h-12 w-[min(36rem,90%)]" />
      <div className="skeleton h-4 w-80" />
      <div className="grid gap-5 lg:grid-cols-[7fr_5fr]">
        <div className="skeleton h-[380px]" />
        <div className="skeleton h-[380px]" />
      </div>
      <div className="skeleton h-[260px]" />
    </div>
  );
}

function NotFound({ zip, why }: { zip: string; why: string }) {
  return (
    <div className="mx-auto max-w-xl py-16 text-center">
      <p className="t-meta tabular">{zip}</p>
      <h1 className="t-h2 mt-3">We couldn&apos;t find that home</h1>
      <p className="mt-3 text-[14.5px] text-ink-3">{why}</p>
      <div className="mt-8 text-left">
        <AddressSearch size="md" />
      </div>
      <Link href="/" className="mt-6 inline-flex items-center gap-1.5 text-[13.5px] text-ink-2 hover:text-ink">
        Back to the start <ArrowRight aria-hidden className="size-4" />
      </Link>
    </div>
  );
}
