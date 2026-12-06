import type { Metadata } from "next";
import Link from "next/link";
import { getScenario } from "@/lib/server/api";
import { titleAddr } from "@/lib/parcel";
import PageHead from "@/components/PageHead";
import { GapEquation, RangeCompare } from "@/components/EvidenceMath";
import { ArrowRightIcon } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Demo cases: the living-area scenario, Second Look" };

const $ = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
const day = (iso: string) => new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const sq = (n: number) => n.toLocaleString("en-US") + " sq ft";

const CASES = [
  {
    key: "material",
    title: "A fix that matters",
    acct: "17020093997",
    zip: "20706",
    sqft: 1100,
    doc: "/demo-docs/sunrise-dr-measurement.html",
    doc2: "/demo-docs/sunrise-dr-appraisal-excerpt.html",
    story:
      "The record says 1,364 sq ft. A made-up worksheet finds 1,100 sq ft above grade and a 264 sq ft finished room below grade, which SDAT lists separately.",
  },
  {
    key: "little",
    title: "A difference that doesn't matter",
    acct: "17010004275",
    zip: "20740",
    sqft: 760,
    doc: "/demo-docs/edgewood-rd-measurement.html",
    story: "The record says 816 sq ft. A made-up interior measurement finds 760 sq ft: a 7% gap of the kind interior versus exterior measuring produces.",
  },
] as const;

export default function Demo() {
  return (
    <>
      <PageHead
        id="d-h"
        title="Two demo cases for the living-area scenario"
        lede={
          <>
            Both homes and both state values are real public SDAT records. The supporting worksheets are synthetic: invented by the Second Look team, labeled
            that way on every page, and never measured. The model outputs below are computed live by the same code the result page and the API use.
          </>
        }
      />
      <div className="wrap cases min-[1100px]:grid-cols-1">
        {CASES.map((c) => {
          const r = getScenario(c.acct, c.sqft);
          if (!r.ok) return <p key={c.key}>Scenario unavailable: {r.message}</p>;
          const gapBefore = r.gap.state_minus_record;
          const gapAfter = r.gap.state_minus_scenario;
          return (
            <section key={c.key} className="case mb-6" aria-labelledby={`h-${c.key}`}>
            <Card className="gap-6 px-6 py-6 lg:grid lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-8">
              <div className="flex min-w-0 flex-col gap-4">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="outline">real SDAT record</Badge>
                <Badge variant="outline" className="border-[var(--look)] text-[var(--look)]">synthetic worksheet</Badge>
              </div>
              <p className="crumbs ink m-0">
                <span>{c.zip}</span>
                <span className="sep" aria-hidden="true">/</span>
                <span>{titleAddr(r.addr)}</span>
              </p>
              <h2 id={`h-${c.key}`} className="section-title">
                {c.title}
              </h2>
              <p className="ch-lede">{c.story}</p>
              <p>
                Change in the estimate: <b className="ink">{r.change.value >= 0 ? "+" : "−"}{$(Math.abs(r.change.value))} ({r.change.pct > 0 ? "+" : r.change.pct < 0 ? "−" : ""}{Math.abs(r.change.pct)}%)</b>.
                The state&rsquo;s value stays {$(r.state_value.full_cash_value)} (valued as of {day(r.val_date)}).{" "}
                {r.reading.text}
              </p>
              {r.warnings.map((w) => (
                <p key={w} className="conflict">
                  {w}
                </p>
              ))}
              <div className="flex flex-wrap items-center gap-2">
                <Link className={cn(buttonVariants(), "no-underline")} href={`/home/${c.zip}/${c.acct}?sqft=${c.sqft}`}>
                  Open on the result page
                  <ArrowRightIcon aria-hidden="true" />
                </Link>
                <a className={cn(buttonVariants({ variant: "outline" }), "no-underline")} href={c.doc}>
                  Synthetic worksheet
                </a>
                {"doc2" in c && (
                  <a className={cn(buttonVariants({ variant: "outline" }), "no-underline")} href={c.doc2}>
                    Synthetic appraisal excerpt
                  </a>
                )}
                <a className={cn(buttonVariants({ variant: "ghost" }), "no-underline")} href={`/api/scenario?acct=${c.acct}&living_area_sqft=${c.sqft}`}>
                  Raw API result
                </a>
              </div>
              <p className="muted m-0 text-xs text-muted-foreground">Baseline check: the model run on the unchanged record gives {$(r.record.model_value)}, the value published in the data ({r.baseline_matches_published ? "matches" : "does not match"}). Model {r.model_version}.</p>
              </div>
              <div className="flex min-w-0 flex-col gap-4">
              <GapEquation
                state={r.state_value.full_cash_value}
                model={r.record.model_value}
                scenarioGap={{ before: gapBefore, after: gapAfter, label: `With ${sq(r.scenario.living_area_sqft)}` }}
              />
              <RangeCompare
                state={r.state_value.full_cash_value}
                date={day(r.val_date)}
                rows={[
                  { name: "Model, recorded area", value: r.record.model_value, lo: r.record.model_lo, hi: r.record.model_hi },
                  { name: "Model, worksheet area", value: r.scenario.model_value, lo: r.scenario.model_lo, hi: r.scenario.model_hi, alt: true },
                ]}
              />
              <div className="overflow-hidden rounded-lg ring-1 ring-border">
                <Table className="min-w-[440px]">
                  <TableHeader>
                    <TableRow className="hover:bg-transparent">
                      <TableHead scope="col" className="px-4"><span className="visually-hidden">Figure</span></TableHead>
                      <TableHead scope="col" className="text-right">SDAT record</TableHead>
                      <TableHead scope="col" className="px-4 text-right">Scenario</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {[
                      { k: "Living area", a: sq(r.record.living_area_sqft), b: sq(r.scenario.living_area_sqft), changed: true },
                      { k: "Second Look estimate", a: $(r.record.model_value), b: $(r.scenario.model_value) },
                      { k: "Likely range (80%)", a: `${$(r.record.model_lo)} to ${$(r.record.model_hi)}`, b: `${$(r.scenario.model_lo)} to ${$(r.scenario.model_hi)}` },
                      { k: "State value minus estimate", a: $(gapBefore), b: $(gapAfter) },
                    ].map((row) => (
                      <TableRow key={row.k} className={row.changed ? "bg-primary/5" : undefined}>
                        <TableHead scope="row" className="px-4 font-medium text-fg-2">
                          {row.k}
                          {row.changed && <Badge className="ml-2">changed</Badge>}
                        </TableHead>
                        <TableCell className="text-right tabular text-fg-2">{row.a}</TableCell>
                        <TableCell className="px-4 text-right font-medium tabular text-foreground">{row.b}</TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              </div>
            </Card>
            </section>
          );
        })}
      </div>
      <section className="wrap sec" aria-labelledby="sup-h">
        <Card className="gap-2 px-6 py-6">
        <h2 id="sup-h" className="section-title">What the scenario supports</h2>
        <p className="ch-lede m-0">
          One input, above-grade living area, as a whole number from 300 to 12,000 sq ft, on modeled residential parcels whose rebuilt baseline matches the published
          estimate (249,113 of 249,145). Everything else stays at the record. It never changes the state&rsquo;s value; it shows how the independent estimate responds.
        </p>
        </Card>
      </section>
    </>
  );
}
