import type { Metadata } from "next";
import Link from "next/link";
import { getScenario } from "@/lib/server/api";
import { titleAddr } from "@/lib/parcel";
import PageHead from "@/components/PageHead";
import { GapEquation, RangeCompare } from "@/components/EvidenceMath";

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
      <div className="wrap cases">
        {CASES.map((c) => {
          const r = getScenario(c.acct, c.sqft);
          if (!r.ok) return <p key={c.key}>Scenario unavailable: {r.message}</p>;
          const gapBefore = r.gap.state_minus_record;
          const gapAfter = r.gap.state_minus_scenario;
          return (
            <section key={c.key} className="case panel" aria-labelledby={`h-${c.key}`}>
              <p className="crumbs ink">
                <span>{c.zip}</span>
                <span className="sep" aria-hidden="true">/</span>
                <span>{titleAddr(r.addr)}</span>
              </p>
              <h2 id={`h-${c.key}`} className="section-title">
                {c.title}
              </h2>
              <p className="ch-lede">{c.story}</p>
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
                {r.reading.text}
              </p>
              {r.warnings.map((w) => (
                <p key={w} className="conflict">
                  {w}
                </p>
              ))}
              <p className="case-links">
                <Link className="btn" href={`/home/${c.zip}/${c.acct}?sqft=${c.sqft}`}>Open on the result page</Link>{" "}
                <a href={c.doc}>Synthetic worksheet</a>{" "}
                {"doc2" in c && (
                  <>
                    <a href={c.doc2}>Synthetic appraisal excerpt</a>{" "}
                  </>
                )} <a href={`/api/scenario?acct=${c.acct}&living_area_sqft=${c.sqft}`}>Raw API result</a>
              </p>
              <p className="muted">Baseline check: the model run on the unchanged record gives {$(r.record.model_value)}, the value published in the data ({r.baseline_matches_published ? "matches" : "does not match"}). Model {r.model_version}.</p>
            </section>
          );
        })}
      </div>
      <section className="wrap sec split" aria-labelledby="sup-h">
        <h2 id="sup-h" className="section-title">What the scenario supports</h2>
        <p className="ch-lede">
          One input, above-grade living area, as a whole number from 300 to 12,000 sq ft, on modeled residential parcels whose rebuilt baseline matches the published
          estimate (249,113 of 249,145). Everything else stays at the record. It never changes the state&rsquo;s value; it shows how the independent estimate responds.
        </p>
      </section>
    </>
  );
}
