import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import AddressSearch from "@/components/AddressSearch";
import Scene from "@/components/Scene";
import ValueLine from "@/components/ValueLine";
import { getEvidence } from "@/lib/server/api";
import { titleAddr } from "@/lib/parcel";

const EXAMPLES = [
  { href: "/home/20715/17141671882", addr: "12404 Whitehall Dr, Bowie", what: "State value above our range", tone: "var(--high)" },
  { href: "/home/20740/17010004275", addr: "5010 Edgewood Rd, College Park", what: "Close call: test the sales", tone: "var(--look)" },
  { href: "/home/20706/17020093997", addr: "7113 Sunrise Dr, Lanham", what: "Reassessed this winter", tone: "var(--fg-2)" },
];

const LEGEND: [string, string][] = [
  ["var(--high)", "State value well above our estimate"],
  ["var(--look)", "Worth a look"],
  ["#dbe3f3", "In line"],
  ["#8fb0ff", "Below our estimate"],
];

type Field = { n: number; sampled_from: number; classes: { below: number; inline: number; look: number; high: number } };
function fieldStats(): Field | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "d", "field.json"), "utf8")) as Field;
  } catch {
    return null;
  }
}

const pct = (a: number, b: number) => `${((a / b) * 100).toFixed(1)}%`;

export default function Home() {
  const f = fieldStats();
  const ex = getEvidence("17141671882", "20715", {});
  const sp = ex.ok ? ex : null;
  return (
    <>
      <section className="hero" aria-labelledby="h">
        <Scene
          mode="hero"
          label="Three-dimensional view of Prince George's County: each point of light is a home. Homes where the state's value sits well above Second Look's estimate rise and glow ember."
        />
        <div className="hero-inner">
          <h1 id="h">Is the state&rsquo;s value on your home too high?</h1>
          <p className="lede">
            Second Look puts Maryland&rsquo;s assessment next to an independent estimate and the real sales around you, then tells you which official
            appeal applies and the date it&rsquo;s due.
          </p>
          <AddressSearch />
          <div className="examples" aria-label="Or open a real Prince George's County home">
            {EXAMPLES.map((e) => (
              <Link key={e.href} href={e.href} className="example">
                <span className="dot" style={{ background: e.tone }} aria-hidden="true" />
                <span className="ink">{e.addr}</span>
                <span>{e.what}</span>
              </Link>
            ))}
          </div>
          <Link href="/demo" className="example-more">
            Two living-area demo cases, with synthetic worksheets
          </Link>
        </div>
        <div className="hero-foot">
          <div className="legend-dock ink" aria-hidden="true">
            <ul>
              {LEGEND.map(([c, l]) => (
                <li key={l}>
                  <i style={{ background: c }} />
                  {l}
                </li>
              ))}
            </ul>
          </div>
          <p className="scene-caption ink">Each point is a home. Height and warmth: how far the state&rsquo;s value sits above our estimate. Drag to turn the county.</p>
          <div className="overview ink">
            <h2>County overview</h2>
            <dl>
              <dt>Homes modeled</dt>
              <dd>249,132</dd>
              <dt>Well above our estimate</dt>
              <dd>{f ? pct(f.classes.high, f.n) : "4.0%"}</dd>
              <dt>Worth a look</dt>
              <dd>{f ? pct(f.classes.look, f.n) : "11.3%"}</dd>
              <dt>SDAT data pulled</dt>
              <dd>Dec 5, 2026</dd>
            </dl>
          </div>
        </div>
      </section>

      <section className="specimen" aria-labelledby="sp-h">
        <div className="wrap specimen-grid">
          <div>
            <h2 id="sp-h" className="section-title">
              One home, start to finish
            </h2>
            <p className="section-intro">
              Every result reads in the same order, from the number on the notice to a printout you can hand to the assessment office.
            </p>
            <ol className="parts">
              <li>
                <span className="letter" aria-hidden="true">A</span>
                <span>
                  <b>The state&rsquo;s value, checked</b> against our estimate and its 80% range, both stated at the date the state valued the home.
                </span>
              </li>
              <li>
                <span className="letter" aria-hidden="true">B</span>
                <span>
                  <b>Your official route and its date</b> notice appeal, Petition for Review, new-owner appeal or a record correction, in SDAT&rsquo;s own words.
                </span>
              </li>
              <li>
                <span className="letter" aria-hidden="true">C</span>
                <span>
                  <b>Up to five real nearby sales</b> moved to the same date. Leave one out or tighten the size match and the median updates.
                </span>
              </li>
              <li>
                <span className="letter" aria-hidden="true">D</span>
                <span>
                  <b>Test a fact</b> re-run the model with your own living-area figure. The state&rsquo;s value never changes in a test.
                </span>
              </li>
              <li>
                <span className="letter" aria-hidden="true">E</span>
                <span>
                  <b>What it could mean for your bill</b> last and labeled as an estimate, with the published rate and what it leaves out.
                </span>
              </li>
              <li>
                <span className="letter" aria-hidden="true">F</span>
                <span>
                  <b>A printable brief</b> with your deadline at the top, to bring to the assessment office.
                </span>
              </li>
            </ol>
          </div>
          {sp && sp.valuation && (
            <article className="panel specimen-panel" aria-labelledby="sp-addr">
              <p className="crumbs ink">
                <span>{sp.parcel.zip}</span>
                <span className="sep" aria-hidden="true">/</span>
                <span>Part A, as the result page shows it</span>
              </p>
              <h3 id="sp-addr">{titleAddr(sp.parcel.addr)}, Bowie</h3>
              <div className="verdict">
                <h2 data-level={sp.verdict.level}>{sp.verdict.headline}</h2>
              </div>
              <ValueLine
                state={sp.valuation.state_full_cash_value}
                model={sp.valuation.model_value}
                lo={sp.valuation.model_lo}
                hi={sp.valuation.model_hi}
                valDate={sp.valuation.val_date}
                level={sp.verdict.level}
                comps={sp.comps}
              />
              <div className="actions">
                <Link className="btn" href="/home/20715/17141671882">
                  Open this home
                </Link>
                <Link className="btn secondary" href="/method">
                  How the estimate is tested
                </Link>
              </div>
            </article>
          )}
        </div>
      </section>

      <section className="proof" aria-labelledby="pr-h">
        <div className="wrap">
          <h2 id="pr-h" className="section-title">
            Checked before it checks you
          </h2>
          <div className="proof-grid">
            <div>
              <p>
                <b>The model never sees the state&rsquo;s number.</b> It learned from county sales from mid-2021 through 2025; on 6,229 sales from 2026 it had
                never seen, its 80% range held the price 83% of the time.
              </p>
            </div>
            <div>
              <p>
                <b>The routes are SDAT&rsquo;s own.</b> Every deadline quotes the state&rsquo;s appeal pages and names the office, phone and form.
              </p>
            </div>
            <div>
              <p>
                <b>Nothing you type is stored.</b> No accounts, no saved searches. <Link href="/method">Method, sources and limits</Link>.
              </p>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
