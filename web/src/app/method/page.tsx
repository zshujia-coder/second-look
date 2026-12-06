import type { Metadata } from "next";
import Link from "next/link";
import { meta } from "@/lib/server/store";
import { model } from "@/lib/server/store";
import PageHead from "@/components/PageHead";
import DocShell from "@/components/DocShell";

const TOC = [
  { id: "data", label: "The data" },
  { id: "model", label: "The estimate" },
  { id: "flag", label: "The \u201clooks high\u201d screen" },
  { id: "claims", label: "Claims we tested" },
  { id: "sales", label: "Comparable sales" },
  { id: "routes", label: "Appeal routes" },
  { id: "tax", label: "The tax figure" },
  { id: "test", label: "Test a fact" },
  { id: "privacy", label: "Privacy" },
  { id: "limits", label: "Limits" },
  { id: "build", label: "Who built what" },
];

export const metadata: Metadata = { title: "How Second Look works: method, sources and limits" };
const pct = (x: number, d = 1) => `${(x * 100).toFixed(d)}%`;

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
          <figure className="duel" aria-label={`Within 10% of the sale price on ${bt.test.n.toLocaleString()} unseen 2026 sales: Second Look ${pct(bt.model.within10)}, state value times a market factor ${pct(bt.baseline.within10)}`}>
            <figcaption className="ink">Within 10% of the price, {bt.test.n.toLocaleString()} unseen 2026 sales</figcaption>
            <div className="duel-row">
              <span>Second Look model</span>
              <i style={{ width: pct(bt.model.within10) }} />
              <b className="ink">{pct(bt.model.within10)}</b>
            </div>
            <div className="duel-row base">
              <span>State value &times; market factor</span>
              <i style={{ width: pct(bt.baseline.within10) }} />
              <b className="ink">{pct(bt.baseline.within10)}</b>
            </div>
          </figure>
        }
        figs={[
          { v: bt.test.n.toLocaleString(), l: "test sales, never seen in training" },
          { v: pct(bt.interval.empirical_coverage, 0), l: "inside the 80% range", tone: "var(--act)" },
          { v: pct(bt.flag.precision, 0), l: "of flagged homes sold below the state's value", tone: "var(--high)" },
          { v: "0", l: "owner names requested" },
        ]}
      />
      <DocShell toc={TOC}>
      <article className="prose">
        <h2 id="data">The data</h2>
        <p>
          SDAT&rsquo;s Real Property file for Prince George&rsquo;s County (Maryland Open Data <span className="ink">w3eb-4mzd</span>, public domain): 316,039
          parcels with land use, structure, the current assessment and its valuation date, coordinates and the last recorded sales. {m.vintage}. The pull never
          requests owner or grantor names. Before modeling anything we rebuilt a total the state published: our total for this year&rsquo;s reassessed residential group (SDAT&rsquo;s &ldquo;Group 2&rdquo;, the homes reassessed for January 1, 2026) is within 0.5% of
          SDAT&rsquo;s 2026 reassessment report.
        </p>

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
        <table className="data">
          <thead>
            <tr>
              <th>On 2026 test sales</th>
              <th className="num">Second Look model</th>
              <th className="num">State value × market factor</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>Within 10% of the sale price</td>
              <td className="num">{pct(bt.model.within10)}</td>
              <td className="num">{pct(bt.baseline.within10)}</td>
            </tr>
            <tr>
              <td>Median absolute error (log)</td>
              <td className="num">{bt.model.mdae_log.toFixed(3)}</td>
              <td className="num">{bt.baseline.mdae_log.toFixed(3)}</td>
            </tr>
            <tr>
              <td>80% range held the price</td>
              <td className="num">{pct(bt.interval.empirical_coverage)}</td>
              <td className="num">n/a</td>
            </tr>
          </tbody>
        </table>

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

        <h2 id="claims">Claims we tested</h2>
        <table className="data">
          <thead>
            <tr>
              <th>Claim</th>
              <th>Result</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td>The independent model prices homes better than the state&rsquo;s value</td>
              <td>
                <span className="tag held">Held</span> 66.6% vs 55.0% within 10% on unseen sales
              </td>
            </tr>
            <tr>
              <td>Cheaper homes are over-assessed (regressivity)</td>
              <td>
                <span className="tag failed">Dropped</span> PRB +0.013, inside IAAO limits
              </td>
            </tr>
            <tr>
              <td>Assessment ratios rise with a tract&rsquo;s share of Black residents</td>
              <td>
                <span className="tag failed">Not supported</span> +0.020, 95% CI &minus;0.004 to 0.045
              </td>
            </tr>
            <tr>
              <td>Ratios differ by tract income and Hispanic share</td>
              <td>
                <span className="tag held">Descriptive only</span> significant gaps; not causal, and the product doesn&rsquo;t act on them
              </td>
            </tr>
          </tbody>
        </table>

        <h2 id="sales">Comparable sales</h2>
        <p>
          Up to five arm&rsquo;s-length sales from the last 24 months within 1.5 km, ranked by distance, size, age, recency and land use. Price is never used to
          pick them. Each is shown with what the buyer paid on the day, and with that price moved to the home&rsquo;s own valuation date using the same county
          index. The &ldquo;comparable-sales check&rdquo; is the median of the sales you keep; it is a check, not a valuation method an assessor must accept.
        </p>

        <h2 id="routes">Appeal routes and deadlines</h2>
        <p>
          The route depends on where the home sits in SDAT&rsquo;s three-year cycle, which the record&rsquo;s valuation date tells us: Prince George&rsquo;s Area 3
          (valued January 1, 2024) is reassessed for January 1, 2027 and gets a notice with a 45-day appeal; Areas 1 and 2 can file a Petition for Review by the
          first working day after January 1, which is Monday, January 4, 2027. New owners who took title between January 1 and June 30 have 60 days from the
          transfer. Anyone can ask SDAT to correct a measurement or clerical error. Every rule is quoted from{" "}
          <a href="https://dat.maryland.gov/realproperty/Pages/Assessment-Appeal-Process.aspx">SDAT&rsquo;s appeal page</a> and{" "}
          <a href="https://dat.maryland.gov/realproperty/pages/bill-of-rights.aspx">Bill of Rights</a>, and a test fails if a quote changes.
        </p>

        <h2 id="tax">The tax figure</h2>
        <p>
          Shown only when the state&rsquo;s value is flagged above our estimate: the difference times the FY2027 county, state and town rate per $100 from
          SDAT&rsquo;s 2026-2027 rate table. It assumes full phase-in and leaves out the Homestead credit and special-area rates, so it is not a guaranteed
          saving and not a lower bound.
        </p>

        <h2 id="test">Test a fact</h2>
        <p>
          The living-area scenario re-runs the production model on our server with one input changed. The scorer walks the same
          trees the Python pipeline trained; it reproduces 249,113 of 249,145 published estimates to the dollar. The 32 it can&rsquo;t (records that changed
          after publication) don&rsquo;t get a scenario. <Link href="/demo">Two demo cases</Link> show one correction that moves the estimate and one that
          doesn&rsquo;t, with synthetic worksheets labeled as such.
        </p>

        <h2 id="privacy">Privacy</h2>
        <p>
          No accounts, no stored searches, no analytics or tracking scripts. Address search runs in your browser from public files; what you type there is not sent (an 11-digit
          account number is looked up on our server). Dates and square footage you enter go into the page&rsquo;s address so a reload keeps them, and
          opening that address (the result page or the printable brief) sends them to our server to pick your route. A scenario sends the account number
          and the square footage. Our server stores none of it; our host keeps its standard request logs, which include page addresses. No owner names anywhere. Homestead credit figures are county and ZIP totals
          only, never house by house; check your own status on SDAT.
        </p>

        <h2 id="limits">Limits</h2>
        <ul>
          {(m.limitations as string[]).map((l) => (
            <li key={l}>{l.replace("; see codes_verified.", ". The meanings used are inferred and stated on the County page.")}</li>
          ))}
        </ul>

        <h2 id="build">Who built what</h2>
        <p>
          The data pipeline, model and website were built with AI coding tools. This website, its design, the scorer port and the deadline logic were built
          with Claude Code (Anthropic). The ChatGPT app (a read-only MCP server that calls this site&rsquo;s API, reads the demo documents and runs the same
          scenario after the homeowner confirms a figure) was built with Codex (OpenAI); its evidence explorer&rsquo;s gap equation, range comparison and
          sale-height view now appear on this site too. <Link href="/about#chatgpt">How to add it to ChatGPT</Link>.
        </p>
        <p style={{ marginTop: 24 }}>
          <Link href="/">Check a home</Link>
        </p>
      </article>
      </DocShell>
    </>
  );
}
