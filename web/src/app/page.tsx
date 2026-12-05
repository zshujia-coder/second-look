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
            For Prince George&rsquo;s County homeowners. Type your address: Second Look checks the state&rsquo;s value against an independent estimate and
            the real sales around you, then names the official appeal and the date it&rsquo;s due. Free, no account.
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
            <h2>Why check</h2>
            <dl>
              <dt>Owner-occupied homes</dt>
              <dd>209,608</dd>
              <dt>2026 sales: state value above the price</dt>
              <dd>1 in 3</dd>
              <dt>Our flags confirmed by 2026 sales</dt>
              <dd>75%</dd>
              <dt>Well above our estimate now</dt>
              <dd>{f ? pct(f.classes.high, f.n) : "4.0%"}</dd>
              <dt>Time to appeal a notice</dt>
              <dd>45 days</dd>
            </dl>
          </div>
        </div>
      </section>

      <section className="who" aria-labelledby="who-h">
        <div className="wrap">
          <h2 id="who-h" className="section-title">
            Who this is for, and where they get stuck
          </h2>
          <div className="who-grid">
            <div>
              <h3>The homeowner with a notice in hand</h3>
              <p>
                Prince George&rsquo;s County homeowners, often first-time buyers, holding a new assessment notice or tax bill, usually on a phone. The
                state&rsquo;s value on that paper sets the property tax they pay every year.
              </p>
            </div>
            <div>
              <h3>One number, a short clock</h3>
              <p>
                The notice gives one value and 45 days to appeal it. Checking it means finding comparable sales, moving them to the valuation date and
                reading SDAT&rsquo;s appeal rules. In 2026 sales, about 1 in 3 homes had a state value above what they sold for.
              </p>
            </div>
            <div>
              <h3>One search, a clear next step</h3>
              <p>
                The state&rsquo;s value checked against an independent estimate and five real sales, the official route and its date, a test for a wrong fact
                on the record, and a printable brief to bring to the assessment office.
              </p>
            </div>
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
