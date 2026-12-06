import type { Metadata } from "next";
import Link from "next/link";
import { meta } from "@/lib/server/store";
import { model } from "@/lib/server/store";
import PageHead from "@/components/PageHead";
import { ArrowRightIcon, CheckIcon, XIcon } from "lucide-react";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { cn } from "@/lib/utils";

const CLAIMS: { claim: React.ReactNode; status: string; held: boolean; result: React.ReactNode }[] = [
  { claim: <>The independent model prices homes better than the state&rsquo;s value</>, status: "Held", held: true, result: "66.6% vs 55.0% within 10% on unseen sales" },
  { claim: "Cheaper homes are over-assessed (regressivity)", status: "Dropped", held: false, result: "PRB +0.013, inside IAAO limits" },
  { claim: <>Assessment ratios rise with a tract&rsquo;s share of Black residents</>, status: "Not supported", held: false, result: <>+0.020, 95% CI &minus;0.004 to 0.045</> },
  { claim: "Ratios differ by tract income and Hispanic share", status: "Descriptive only", held: true, result: <>significant gaps; not causal, and the product doesn&rsquo;t act on them</> },
];

const NEXT: { t: string; d: string; when: string }[] = [
  {
    t: "Building permits",
    d: "Prince George’s County publishes its permits as open data. A new kitchen, addition or roof explains many of the largest gaps between a home and its neighbors.",
    when: "Weeks",
  },
  {
    t: "Building outlines from aerial images",
    d: "Public footprint data and free aerial imagery (NAIP, Maryland iMAP) measure each home from above, so a wrong square footage in the record gets caught automatically.",
    when: "Weeks",
  },
  {
    t: "Cleaner sales to learn from",
    d: "Switch on the bulk-deed filter we already wrote, drop foreclosures and family sales, and use each home’s own previous sale, moved to today with our index.",
    when: "Days",
  },
  {
    t: "A range sized for each home",
    d: "Conformalized quantile regression gives uncertain homes a wider range and typical homes a tighter one, so the 80% range holds in every price tier.",
    when: "Days",
  },
  {
    t: "Learning from nearby sales",
    d: "When the model runs high or low on one block, nudge the homes around it to match, and blend several boosted models (LightGBM, CatBoost) tuned on the calibration sales.",
    when: "Weeks",
  },
  {
    t: "Neighborhood context",
    d: "School report cards (MSDE), distance to Metro, FEMA flood zones and county open data on the area around each home.",
    when: "Weeks",
  },
  {
    t: "Proof beyond one county and one year",
    d: "Rerun the backtest over several years and on Montgomery County, which uses the same state file, and report IAAO fairness checks on our own model.",
    when: "Weeks",
  },
  {
    t: "Learning from real appeals",
    d: "Track which appeals win, with the homeowner’s permission, and the corrections people enter. That is training data no one else has.",
    when: "Ongoing",
  },
];

const TOC = [
  { id: "data", label: "The data" },
  { id: "model", label: "The estimate" },
  { id: "flag", label: "The \u201clooks high\u201d screen" },
  { id: "claims", label: "Claims we tested" },
  { id: "sales", label: "Comparable sales" },
  { id: "routes", label: "Appeal routes" },
  { id: "tax", label: "The tax figure" },
  { id: "test", label: "Test a fact" },
  { id: "next", label: "What’s next" },
  { id: "privacy", label: "Privacy" },
  { id: "limits", label: "Limits" },
  { id: "build", label: "Who built what" },
];

export const metadata: Metadata = { title: "How Second Look works: method, sources and limits" };
const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;

function StatusBadge({ held, status }: { held: boolean; status: string }) {
  return (
    <Badge variant="outline" className={held ? "border-primary/50 bg-primary/10 text-primary" : "border-[var(--high)]/50 bg-[var(--high)]/10 text-[var(--high)]"}>
      {held ? <CheckIcon aria-hidden="true" /> : <XIcon aria-hidden="true" />}
      {status}
    </Badge>
  );
}

export default function Method() {
  const m = meta() as ReturnType<typeof meta> & Record<string, any>; // eslint-disable-line @typescript-eslint/no-explicit-any
  const bt = m.backtest;
  const rs = m.ratio_study;
  const mv = model();
  return (
    <>
      <PageHead
        id="m-h"
        title="How Second Look works"
        lede={
          <>
            Every number on a result page comes from a public file published by the State of Maryland. This page shows how the estimate was built and tested,
            what it can&rsquo;t do, and which claims we tested and dropped.
          </>
        }
        aside={
          <Card className="w-full gap-4 px-5 py-5 shadow-2xl">
            <figure
              className="m-0 flex flex-col gap-4"
              aria-label={`Within 10% of the sale price on ${bt.test.n.toLocaleString()} unseen 2026 sales: Second Look ${pct(bt.model.within10)}, state value times a market factor ${pct(bt.baseline.within10)}`}
            >
              <figcaption className="flex items-center justify-between gap-2 text-xs font-medium text-muted-foreground">
                <span>Within 10% of the price, {bt.test.n.toLocaleString()} unseen 2026 sales</span>
                <Badge variant="outline">backtest</Badge>
              </figcaption>
              {[
                { l: "Second Look model", v: bt.model.within10 as number, me: true },
                { l: "State value \u00d7 market factor", v: bt.baseline.within10 as number, me: false },
              ].map((r) => (
                <div key={r.l} className="flex flex-col gap-2">
                  <div className="flex items-baseline justify-between gap-2 text-sm">
                    <span className={r.me ? "text-foreground" : "text-fg-2"}>{r.l}</span>
                    <b className={cn("text-xl font-semibold tabular", r.me ? "text-primary" : "text-fg-2")}>{pct(r.v)}</b>
                  </div>
                  <Progress value={r.v * 100} aria-hidden="true" className={r.me ? undefined : "[&_div_div]:bg-fg-3"} />
                </div>
              ))}
            </figure>
          </Card>
        }
        figs={[
          { v: bt.test.n.toLocaleString(), l: "test sales, never seen in training" },
          { v: pct(bt.interval.empirical_coverage, 0), l: "inside the 80% range", tone: "var(--act)" },
          { v: pct(bt.flag.precision, 0), l: "of flagged homes sold below the state's value", tone: "var(--high)" },
          { v: "0", l: "owner names requested" },
        ]}
      />
      <div className="wrap grid gap-12 pt-12 lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-24">
        <nav className="toc lg:sticky lg:top-24 lg:self-start" aria-label="On this page">
          <p className="ink">On this page</p>
          <ol>
            {TOC.map((t, i) => (
              <li key={t.id}>
                <a href={`#${t.id}`}>
                  <span className="ink">{String(i + 1).padStart(2, "0")}</span>
                  {t.label}
                </a>
              </li>
            ))}
          </ol>
        </nav>
        <div className="doc-body min-w-0">
      <article className="prose max-w-none">
        <section className="mb-6 scroll-mt-24 rounded-lg bg-card px-6 py-6 ring-1 ring-border sm:px-8 [&>h2]:mt-0 [&>h2]:border-t-0 [&>h2]:pt-0 [&>p:last-child]:mb-0">
          <h2 id="data">The data</h2>
          <p>
            SDAT&rsquo;s Real Property file for Prince George&rsquo;s County (Maryland Open Data <span className="ink">w3eb-4mzd</span>, public domain): 316,039
            parcels with land use, structure, the current assessment and its valuation date, coordinates and the last recorded sales. {m.vintage}. The pull never
            requests owner or grantor names. Before modeling anything we rebuilt a total the state published: our total for this year&rsquo;s reassessed residential group (SDAT&rsquo;s &ldquo;Group 2&rdquo;, the homes reassessed for January 1, 2026) is within 0.5% of
            SDAT&rsquo;s 2026 reassessment report.
          </p>
        </section>
        <section className="mb-6 scroll-mt-24 rounded-lg bg-card px-6 py-6 ring-1 ring-border sm:px-8 [&>h2]:mt-0 [&>h2]:border-t-0 [&>h2]:pt-0 [&>p:last-child]:mb-0">
          <h2 id="model">The estimate</h2>
          <p>
            A gradient-boosted model of the sale price from the home&rsquo;s structure and location: living area, land area, year built, location, units,
            waterfront, land use, dwelling type, style, construction, district, town, grade and ZIP. It never sees the state&rsquo;s value, a sale price or a
            date. Prices are moved between dates with a quarterly repeat-sales index built from 10,244 same-home sale pairs. The production model (
            <span className="ink">{mv.version}</span>) was trained on sales from July 2021 to June 2026.
          </p>
          <h3>Historical backtest</h3>
          <p>
            These results are history, not a promise for any one home. The model was trained on sales up to June 2025, tuned on July to December 2025, and
            tested once on {bt.test.n.toLocaleString()} {bt.test.label}.
          </p>
          <Card className="not-prose my-6 gap-0 py-0">
            <Table>
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead scope="col" className="px-5">On 2026 test sales</TableHead>
                  <TableHead scope="col" className="text-right whitespace-normal">Second Look model</TableHead>
                  <TableHead scope="col" className="px-5 text-right whitespace-normal">State value × market factor</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {[
                  ["Within 10% of the sale price", pct(bt.model.within10), pct(bt.baseline.within10)],
                  ["Median absolute error (log)", bt.model.mdae_log.toFixed(3), bt.baseline.mdae_log.toFixed(3)],
                  ["80% range held the price", pct(bt.interval.empirical_coverage), "n/a"],
                ].map(([k, a, b]) => (
                  <TableRow key={k}>
                    <TableCell className="px-5 text-fg-2">{k}</TableCell>
                    <TableCell className="text-right font-semibold text-primary tabular">{a}</TableCell>
                    <TableCell className="px-5 text-right text-fg-2 tabular">{b}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>

          <h3 id="flag">The &ldquo;looks high&rdquo; screen</h3>
          <p>
            A home is flagged &ldquo;the state&rsquo;s value looks high&rdquo; when the state&rsquo;s value is more than {pct(bt.flag.threshold_flag2 - 1)} above
            our estimate. In the 2026 test, {pct(bt.flag.precision, 0)} of flagged homes had a state value above their sale price, against {pct(bt.flag.base_rate, 0)}{" "}
            of all homes. That precision is a screening metric: it says the flag is usually right when it fires. It fires rarely, catching only{" "}
            {pct(bt.flag.recall, 0)} of over-assessed homes, so <b>an unflagged home is not proof of a fair value</b>. The official routes are shown whatever the
            flag says.
          </p>

          <h3 id="iaao">A diagnostic warning about the state&rsquo;s own accuracy</h3>
          <p>
            Measured on 2025 sales the assessor could see, the state&rsquo;s values scatter very little around the sale prices (IAAO coefficient of dispersion{" "}
            {rs.in_sample.cod.toFixed(1)}). On 2026 sales it could not see, the scatter more than doubles ({rs.out_of_sample.cod.toFixed(1)}). IAAO&rsquo;s standard
            treats a dispersion below 5 as a possible sign of &ldquo;sales chasing.&rdquo; This is a diagnostic warning sign, not proof of misconduct, and both
            numbers are within IAAO&rsquo;s acceptable range of 15.
          </p>
        </section>
        <section className="mb-6 scroll-mt-24 rounded-lg bg-card px-6 py-6 ring-1 ring-border sm:px-8 [&>h2]:mt-0 [&>h2]:border-t-0 [&>h2]:pt-0 [&>p:last-child]:mb-0">
          <h2 id="claims">Claims we tested</h2>
          <Card className="not-prose my-6 gap-0 py-0">
            <Table className="sm:min-w-[560px]">
              <TableHeader>
                <TableRow className="hover:bg-transparent">
                  <TableHead scope="col" className="px-5">Claim</TableHead>
                  <TableHead scope="col" className="w-32 max-sm:hidden">Status</TableHead>
                  <TableHead scope="col" className="px-5">Result</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {CLAIMS.map((c) => (
                  <TableRow key={c.status + c.result}>
                    <TableCell className="px-5 align-top whitespace-normal text-foreground">
                      {c.claim}
                      <span className="mt-2 block sm:hidden">
                        <StatusBadge held={c.held} status={c.status} />
                      </span>
                    </TableCell>
                    <TableCell className="align-top max-sm:hidden">
                      <StatusBadge held={c.held} status={c.status} />
                    </TableCell>
                    <TableCell className="px-5 align-top whitespace-normal text-fg-2">{c.result}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          </Card>
        </section>
        <section className="mb-6 scroll-mt-24 rounded-lg bg-card px-6 py-6 ring-1 ring-border sm:px-8 [&>h2]:mt-0 [&>h2]:border-t-0 [&>h2]:pt-0 [&>p:last-child]:mb-0">
          <h2 id="sales">Comparable sales</h2>
          <p>
            Up to five arm&rsquo;s-length sales from the last 24 months within 1.5 km, ranked by distance, size, age, recency and land use. Price is never used to
            pick them. Each is shown with what the buyer paid on the day, and with that price moved to the home&rsquo;s own valuation date using the same county
            index. The &ldquo;comparable-sales check&rdquo; is the median of the sales you keep; it is a check, not a valuation method an assessor must accept.
          </p>
        </section>
        <section className="mb-6 scroll-mt-24 rounded-lg bg-card px-6 py-6 ring-1 ring-border sm:px-8 [&>h2]:mt-0 [&>h2]:border-t-0 [&>h2]:pt-0 [&>p:last-child]:mb-0">
          <h2 id="routes">Appeal routes and deadlines</h2>
          <p>
            The route depends on where the home sits in SDAT&rsquo;s three-year cycle, which the record&rsquo;s valuation date tells us: Prince George&rsquo;s Area 3
            (valued January 1, 2024) is reassessed for January 1, 2027 and gets a notice with a 45-day appeal; Areas 1 and 2 can file a Petition for Review by the
            first working day after January 1, which is Monday, January 4, 2027. New owners who took title between January 1 and June 30 have 60 days from the
            transfer. Anyone can ask SDAT to correct a measurement or clerical error. Every rule is quoted from{" "}
            <a href="https://dat.maryland.gov/realproperty/Pages/Assessment-Appeal-Process.aspx">SDAT&rsquo;s appeal page</a> and{" "}
            <a href="https://dat.maryland.gov/realproperty/pages/bill-of-rights.aspx">Bill of Rights</a>, and a test fails if a quote changes.
          </p>
        </section>
        <section className="mb-6 scroll-mt-24 rounded-lg bg-card px-6 py-6 ring-1 ring-border sm:px-8 [&>h2]:mt-0 [&>h2]:border-t-0 [&>h2]:pt-0 [&>p:last-child]:mb-0">
          <h2 id="tax">The tax figure</h2>
          <p>
            Shown only when the state&rsquo;s value is flagged above our estimate: the difference times the FY2027 county, state and town rate per $100 from
            SDAT&rsquo;s 2026-2027 rate table. It assumes full phase-in and leaves out the Homestead credit and special-area rates, so it is not a guaranteed
            saving and not a lower bound.
          </p>
        </section>
        <section className="mb-6 scroll-mt-24 rounded-lg bg-card px-6 py-6 ring-1 ring-border sm:px-8 [&>h2]:mt-0 [&>h2]:border-t-0 [&>h2]:pt-0 [&>p:last-child]:mb-0">
          <h2 id="test">Test a fact</h2>
          <p>
            The living-area scenario re-runs the production model on our server with one input changed. The scorer walks the same
            trees the Python pipeline trained; it reproduces 249,113 of 249,145 published estimates to the dollar. The 32 it can&rsquo;t (records that changed
            after publication) don&rsquo;t get a scenario. <Link href="/demo">Two demo cases</Link> show one correction that moves the estimate and one that
            doesn&rsquo;t, with synthetic worksheets labeled as such.
          </p>
        </section>
        <section className="mb-6 scroll-mt-24 rounded-lg bg-card px-6 py-6 ring-1 ring-border sm:px-8 [&>h2]:mt-0 [&>h2]:border-t-0 [&>h2]:pt-0 [&>p:last-child]:mb-0">
          <h2 id="next">What&rsquo;s next</h2>
          <p>
            Today&rsquo;s model reads the public record. The next steps give it more of what an appraiser sees, and prove it in more places. None of this is live
            yet.
          </p>
          <div className="not-prose my-6 grid gap-3 sm:grid-cols-2">
            {NEXT.map((n, i) => (
              <Card key={n.t} className="gap-2 px-5 py-5">
                <div className="flex items-center justify-between gap-2">
                  <span className="ink text-xs text-muted-foreground">{String(i + 1).padStart(2, "0")}</span>
                  <Badge variant="outline">{n.when}</Badge>
                </div>
                <p className="m-0 text-base font-semibold text-foreground">{n.t}</p>
                <p className="m-0 text-sm leading-relaxed text-fg-2">{n.d}</p>
              </Card>
            ))}
          </div>
          <p>
            <b>The goal:</b> a typical error near 4 to 5% (today {bt.model.mdae_log.toFixed(3)} in log terms), three in four homes within 10% of the sale price
            (today {pct(bt.model.within10)}), an 80% range that holds in every price tier, and a &ldquo;looks high&rdquo; screen that catches far more homes at
            the same {pct(bt.flag.precision, 0)} precision.
          </p>
        </section>
        <section className="mb-6 scroll-mt-24 rounded-lg bg-card px-6 py-6 ring-1 ring-border sm:px-8 [&>h2]:mt-0 [&>h2]:border-t-0 [&>h2]:pt-0 [&>p:last-child]:mb-0">
          <h2 id="reference">Reference</h2>
          <div className="not-prose -mb-2">
            <Accordion multiple>
              <AccordionItem value="privacy" id="privacy" className="scroll-mt-24 border-border">
                <AccordionTrigger className="border-0 bg-transparent px-0 py-4 font-[inherit] text-base font-semibold text-foreground hover:no-underline">Privacy</AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-fg-2">
                  <p>
            No accounts, no stored searches, no analytics or tracking scripts. Address search runs in your browser from public files; what you type there is not sent (an 11-digit
            account number is looked up on our server). Dates and square footage you enter go into the page&rsquo;s address so a reload keeps them, and
            opening that address (the result page or the printable brief) sends them to our server to pick your route. A scenario sends the account number
            and the square footage. Our server stores none of it; our host keeps its standard request logs, which include page addresses. No owner names anywhere. Homestead credit figures are county and ZIP totals
            only, never house by house; check your own status on SDAT.
          </p>
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="limits" id="limits" className="scroll-mt-24 border-border">
                <AccordionTrigger className="border-0 bg-transparent px-0 py-4 font-[inherit] text-base font-semibold text-foreground hover:no-underline">Limits</AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-fg-2">
                  <ul className="m-0 flex list-disc flex-col gap-2 pl-5">
            {(m.limitations as string[]).map((l) => (
              <li key={l}>{l.replace("; see codes_verified.", ". The meanings used are inferred and stated on the County page.")}</li>
            ))}
          </ul>
                </AccordionContent>
              </AccordionItem>
              <AccordionItem value="build" id="build" className="scroll-mt-24 border-border">
                <AccordionTrigger className="border-0 bg-transparent px-0 py-4 font-[inherit] text-base font-semibold text-foreground hover:no-underline">Who built what</AccordionTrigger>
                <AccordionContent className="text-sm leading-relaxed text-fg-2">
                  <p>
            The data pipeline, model and website were built with AI coding tools. This website, its design, the scorer port and the deadline logic were built
            with Claude Code (Anthropic). The ChatGPT app (a read-only MCP server that calls this site&rsquo;s API, reads the demo documents and runs the same
            scenario after the homeowner confirms a figure) was built with Codex (OpenAI); its evidence explorer&rsquo;s gap equation, range comparison and
            sale-height view now appear on this site too. <Link href="/about#chatgpt">How to add it to ChatGPT</Link>.
          </p>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </div>
        </section>
        <div className="not-prose mt-8">
          <Link href="/" className={cn(buttonVariants({ size: "lg" }), "no-underline")}>
            Check a home
            <ArrowRightIcon aria-hidden="true" />
          </Link>
        </div>
      </article>
        </div>
      </div>
    </>
  );
}
