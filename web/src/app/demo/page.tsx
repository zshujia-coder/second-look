import type { Metadata } from "next";
import Link from "next/link";
import { getScenario } from "@/lib/server/api";
import { titleAddr } from "@/lib/parcel";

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
    <div className="wrap">
      <article className="prose">
        <h1>Two demo cases for the living-area scenario</h1>
        <p className="lede">
          Both homes and both state values are real public SDAT records. The supporting worksheets are synthetic: invented by the Second Look team, labeled
          that way on every page, and never measured. The model outputs below are computed live by the same code the result page and the API use.
        </p>
        {CASES.map((c) => {
          const r = getScenario(c.acct, c.sqft);
          if (!r.ok) return <p key={c.key}>Scenario unavailable: {r.message}</p>;
          const gapBefore = r.state_value.full_cash_value - r.record.model_value;
          const gapAfter = r.state_value.full_cash_value - r.scenario.model_value;
          const aboveRange = r.state_value.full_cash_value > r.scenario.model_hi;
          return (
            <section key={c.key} aria-labelledby={`h-${c.key}`}>
              <h2 id={`h-${c.key}`}>{c.title}: {titleAddr(r.addr)}</h2>
              <p>{c.story}</p>
              <table className="compare">
                <thead>
                  <tr>
                    <th scope="col"></th>
                    <th scope="col" className="n">SDAT record</th>
                    <th scope="col" className="n">Scenario</th>
                  </tr>
                </thead>
                <tbody>
                  <tr className="changed">
                    <th scope="row">Living area</th>
                    <td className="n ink">{sq(r.record.living_area_sqft)}</td>
                    <td className="n ink">{sq(r.scenario.living_area_sqft)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Second Look estimate</th>
                    <td className="n ink">{$(r.record.model_value)}</td>
                    <td className="n ink">{$(r.scenario.model_value)}</td>
                  </tr>
                  <tr>
                    <th scope="row">Likely range (80%)</th>
                    <td className="n ink">{$(r.record.model_lo)} to {$(r.record.model_hi)}</td>
                    <td className="n ink">{$(r.scenario.model_lo)} to {$(r.scenario.model_hi)}</td>
                  </tr>
                  <tr>
                    <th scope="row">State value minus estimate</th>
                    <td className="n ink">{$(gapBefore)}</td>
                    <td className="n ink">{$(gapAfter)}</td>
                  </tr>
                </tbody>
              </table>
              <p>
                Change in the estimate: <b className="ink">{r.change.value >= 0 ? "+" : "−"}{$(Math.abs(r.change.value))} ({r.change.pct > 0 ? "+" : r.change.pct < 0 ? "−" : ""}{Math.abs(r.change.pct)}%)</b>.
                The state&rsquo;s value stays {$(r.state_value.full_cash_value)} (valued as of {day(r.val_date)}).{" "}
                {Math.abs(r.change.pct) < 1
                  ? "The estimate barely moves, so this difference alone is not a reason to appeal."
                  : aboveRange
                    ? "With the corrected size, the state's value sits above the model's likely range."
                    : "With the corrected size, the gap between the state's value and the estimate grows; a record correction is the route to ask for."}
              </p>
              <p>
                <Link href={`/home/${c.zip}/${c.acct}?sqft=${c.sqft}`}>Open this scenario on the result page</Link> ·{" "}
                <a href={c.doc}>Synthetic worksheet</a> · <a href={`/api/scenario?acct=${c.acct}&living_area_sqft=${c.sqft}`}>Raw API result</a>
              </p>
              <p className="muted">Baseline check: the model run on the unchanged record gives {$(r.record.model_value)}, the value published in the data ({r.baseline_matches_published ? "matches" : "does not match"}). Model {r.model_version}.</p>
            </section>
          );
        })}
        <h2>What the scenario supports</h2>
        <p>
          One input, above-grade living area, as a whole number from 300 to 12,000 sq ft, on modeled residential parcels whose rebuilt baseline matches the published
          estimate (249,113 of 249,145). Everything else stays at the record. It never changes the state&rsquo;s value; it shows how the independent estimate responds.
        </p>
      </article>
    </div>
  );
}
