import fs from "node:fs";
import path from "node:path";
import Link from "next/link";
import AddressSearch from "@/components/AddressSearch";
import { Journey } from "@/components/guide/Guide";
import Story, { type Shot } from "@/components/Story";
import ValueLine from "@/components/ValueLine";
import { getEvidence } from "@/lib/server/api";
import { titleAddr } from "@/lib/parcel";
import { buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { cn } from "@/lib/utils";

const EXAMPLES = [
  { href: "/home/20715/17141671882", addr: "12404 Whitehall Dr, Bowie", what: "State value above our range", tone: "var(--high)" },
  { href: "/home/20740/17010004275", addr: "5010 Edgewood Rd, College Park", what: "Close call: test the sales", tone: "var(--look)" },
  { href: "/home/20706/17020093997", addr: "7113 Sunrise Dr, Lanham", what: "Reassessed this winter", tone: "var(--fg-2)" },
];

const LEGEND: [string, string][] = [
  ["var(--high)", "State value well above our estimate"],
  ["var(--look)", "Worth a look"],
  ["var(--inline)", "In line"],
  ["var(--low)", "Below our estimate"],
];

const CHAPTERS = [
  { id: "overview", name: "Check my home" },
  { id: "county", name: "The county" },
  { id: "ember", name: "Where it runs high" },
  { id: "clock", name: "The 45-day clock" },
  { id: "home", name: "One home" },
  { id: "chatgpt", name: "In ChatGPT" },
  { id: "proof", name: "Tested" },
];

const PARTS: [string, string, string][] = [
  ["A", "Is the state's value too high?", "Checked against our independent estimate and its likely range."],
  ["B", "What to do next, and by when", "The official appeal that applies, in SDAT's words, and its deadline."],
  ["C", "Real sales nearby", "Up to five homes that sold, moved to the same date. Untick one and the median updates."],
  ["D", "Is your square footage right?", "Try your own living area. The state's value never moves in a test."],
  ["E", "What you could save", "A rough yearly figure, labelled an estimate."],
  ["F", "Print your evidence", "One page with your deadline at the top, for the assessment office."],
]

type Field = { n: number; sampled_from: number; classes: { below: number; inline: number; look: number; high: number } };
function fieldStats(): Field | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "d", "field.json"), "utf8")) as Field;
  } catch {
    return null;
  }
}
function sceneMeta(): { n: number; downsampled_from: number } | null {
  try {
    return JSON.parse(fs.readFileSync(path.join(/*turbopackIgnore: true*/ process.cwd(), "public", "d", "scene.json"), "utf8"));
  } catch {
    return null;
  }
}

const pct = (a: number, b: number) => `${((a / b) * 100).toFixed(1)}%`;
const fmt = (n: number) => n.toLocaleString("en-US");

export default function Home() {
  const f = fieldStats();
  const sm = sceneMeta();
  const ex = getEvidence("17141671882", "20715", {});
  const sp = ex.ok ? ex : null;
  const spv = sp?.valuation ?? null;
  const focus = sp?.parcel.lat != null && sp.parcel.lon != null ? { lat: sp.parcel.lat, lon: sp.parcel.lon } : null;
  const marks = sp ? sp.comps.map((c) => ({ id: c.letter, label: c.letter, lat: c.lat, lon: c.lon })) : [];

  const shots: Record<string, Shot> = {
    overview: { view: "orbit" },
    county: { view: "plan", shift: { x: 0.2, y: 0.02 } },
    ember: { view: "plan", emph: 1, shift: { x: -0.2, y: 0.02 } },
    clock: { view: "orbit", emph: 0.6, shift: { x: 0, y: -0.18 } },
    home: { view: "close", focus, marks, shift: { x: 0.22, y: 0 } },
    parts: { view: "close", focus, marks, shift: { x: 0, y: -0.2 } },
    chatgpt: { view: "plan", emph: 0.5, shift: { x: 0, y: 0.25 } },
    proof: { view: "orbit", shift: { x: 0, y: 0.1 } },
  };

  const cls = f?.classes;
  const bars = cls
    ? ([
        ["below", "Below our estimate", cls.below, "var(--low)"],
        ["inline", "In line", cls.inline, "var(--inline)"],
        ["look", "Worth a look", cls.look, "var(--look)"],
        ["high", "Well above", cls.high, "var(--high)"],
      ] as const)
    : null;

  return (
    <Story
      shots={shots}
      chapters={CHAPTERS}
      label="Three-dimensional view of Prince George's County, Maryland: each point of light is a home, on a slab traced from where the county's homes are, with towns labelled. Homes where the state's value sits well above Second Look's estimate rise and glow ember. The view changes as you scroll."
    >
      <section className="hero" id="overview" data-shot="overview" aria-labelledby="h">
        <div className="hero-inner">
          <Journey />
          <h1 id="h">Is the state&rsquo;s value on your home too high?</h1>
          <p className="lede">
            Type your address. Second Look compares the state&rsquo;s value with an independent estimate and real sales near you, then tells you the
            official appeal and its deadline. Free, no account, and not an appraisal.
          </p>
          <div className="search-wrap" data-guide="search">
            <AddressSearch />
          </div>
          <p className="mt-7 mb-3 text-[14px] text-fg-2">No address handy? Open a real Prince George&rsquo;s County home:</p>
          <div className="grid gap-3 sm:grid-cols-3" data-guide="example">
            {EXAMPLES.map((e) => (
              <Link key={e.href} href={e.href} className="group block no-underline">
                <Card className="h-full items-start gap-2 text-left border border-border bg-card px-4 py-4 ring-0 transition-colors duration-200 group-hover:border-input group-hover:bg-muted">
                  <span className="flex items-center gap-2 text-[13px] font-medium" style={{ color: e.tone }}>
                    <span className="size-1.5 rounded-full" style={{ background: e.tone }} aria-hidden="true" />
                    {e.what}
                  </span>
                  <span className="text-[15px] font-medium tracking-tight text-foreground">{e.addr}</span>
                  <span className="text-[13px] text-fg-3 transition-colors group-hover:text-primary">Open this home →</span>
                </Card>
              </Link>
            ))}
          </div>
          <Link href="/demo" className="mt-4 inline-block text-[13px] text-fg-3 underline-offset-4 hover:text-foreground hover:underline">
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
          <a className="scroll-cue ink" href="#county">
            <span>Each point is a home; height and warmth show how far the state&rsquo;s value sits above our estimate. Scroll to fly through the county.</span>
            <svg viewBox="0 0 16 24" aria-hidden="true">
              <rect x="1" y="1" width="14" height="22" rx="7" />
              <path d="M8 6v5" />
            </svg>
          </a>
        </div>
      </section>

      {/* 02: the county itself, straight down, north up */}
      <section className="chapter left" id="county" data-shot="county" aria-labelledby="county-h">
        <div className="chapter-card reveal">
          <h2 id="county-h" className="section-title">
            Prince George&rsquo;s County, home by home
          </h2>
          <div className="figs">
            <div>
              <b>{sm ? fmt(sm.n) : "150,000"}</b>
              <span>homes drawn as points of light</span>
            </div>
            <div>
              <b>{sm ? fmt(sm.downsampled_from) : "249,132"}</b>
              <span>homes Second Look models</span>
            </div>
            <div>
              <b>209,608</b>
              <span>of them owner-occupied</span>
            </div>
          </div>
          {bars && f && (
            <figure className="dist">
              <figcaption className="ink">Every modeled home, by where the state&rsquo;s value sits against our estimate</figcaption>
              <div className="dist-bar" aria-hidden="true">
                {bars.map(([k, , n, c]) => (
                  <i key={k} style={{ flexGrow: n, background: c }} />
                ))}
              </div>
              <ul>
                {bars.map(([k, l, n, c]) => (
                  <li key={k}>
                    <i style={{ background: c }} aria-hidden="true" />
                    <span>{l}</span>
                    <b className="ink">{pct(n, f.n)}</b>
                  </li>
                ))}
              </ul>
            </figure>
          )}
          <p className="fine">
            The glowing rim is traced from where the county&rsquo;s homes stand, not a legal boundary. Town names sit where their ZIP codes&rsquo; homes
            centre; Washington, DC lies just past the western edge.
          </p>
        </div>
      </section>

      {/* 03: only the ember homes stay lit */}
      <section className="chapter right" id="ember" data-shot="ember" aria-labelledby="ember-h">
        <div className="chapter-card reveal">
          <h2 id="ember-h" className="section-title">
            <span className="giant ink">
              1 <span>in</span> 25
            </span>
            homes carry a state value well above what our model says they&rsquo;re worth
          </h2>
          <p className="ch-lede">
            Those are the lit points now: the state&rsquo;s value more than 7% above our estimate ({f ? pct(f.classes.high, f.n) : "4.0%"} of modeled
            homes). They cluster; they aren&rsquo;t random.
          </p>
          <dl className="ledger">
            <div>
              <dt>Flagged this way in the 2026 backtest</dt>
              <dd className="ink">462 sales</dd>
            </div>
            <div>
              <dt>Sold for less than the state&rsquo;s value</dt>
              <dd className="ink hi">75%</dd>
            </div>
            <div>
              <dt>Same, for all 6,229 test sales</dt>
              <dd className="ink">32%</dd>
            </div>
          </dl>
        </div>
      </section>

      {/* 04: who, and the clock they're on */}
      <section className="chapter band" id="clock" data-shot="clock" aria-labelledby="clock-h">
        <div className="wrap reveal">
          <div className="band-head">
            <h2 id="clock-h" className="section-title">
              Who this is for, and the clock they&rsquo;re on
            </h2>
            <p className="ch-lede">
              Prince George&rsquo;s County homeowners, often first-time buyers, holding a new assessment notice, usually on a phone. The state&rsquo;s value
              on that paper sets the property tax they pay every year.
            </p>
          </div>
          <ol className="clock" aria-label="From notice to appeal">
            <li>
              <span className="when ink">Day 0</span>
              <b>The notice arrives</b>
              <span>One number, the state&rsquo;s value, and no sales to compare it to.</span>
            </li>
            <li>
              <span className="when ink">Day 1 to 40</span>
              <b>Where people get stuck</b>
              <span>Finding comparable sales, moving them to the valuation date, reading SDAT&rsquo;s appeal rules.</span>
            </li>
            <li className="us">
              <span className="when ink">Two minutes</span>
              <b>One search on Second Look</b>
              <span>An independent estimate, five real sales, the official route and its date.</span>
            </li>
            <li className="due">
              <span className="when ink">Day 45</span>
              <b>The appeal is due</b>
              <span>Rolled to the next business day when it lands on a weekend or holiday (Tax-Property §1-303).</span>
            </li>
          </ol>
        </div>
      </section>

      {/* 05: one real home */}
      {sp && spv && (
        <section className="chapter left" id="home" data-shot="home" aria-labelledby="sp-addr">
          <article className="chapter-card wide reveal">
            <p className="crumbs ink">
              <span>{sp.parcel.zip}</span>
              <span className="sep" aria-hidden="true">/</span>
              <span>Part A, as the result page shows it</span>
            </p>
            <h2 id="sp-addr" className="section-title">
              {titleAddr(sp.parcel.addr)}, Bowie
            </h2>
            <div className="verdict">
              <h3 data-level={sp.verdict.level}>{sp.verdict.headline}</h3>
            </div>
            <ValueLine state={spv.state_full_cash_value} model={spv.model_value} lo={spv.model_lo} hi={spv.model_hi} valDate={spv.val_date} level={sp.verdict.level} comps={sp.comps} />
            <div className="actions">
              <Link className={cn(buttonVariants({ size: "lg" }), "h-11 px-5 text-[15px] font-semibold no-underline")} href="/home/20715/17141671882">
                Open this home
              </Link>
              <span className="def">The lettered pins in the county are its five sales.</span>
            </div>
          </article>
        </section>
      )}

      <section className="parts-band" data-shot="parts" data-chapter="home" aria-labelledby="parts-h">
        <div className="wrap reveal">
          <h2 id="parts-h" className="section-title">
            How it works: every result answers the same questions, in order
          </h2>
          <ol className="parts-bento">
            {PARTS.map(([l, t, d], i) => (
              <li key={l} style={{ ["--i" as string]: i }}>
                <span className="letter" aria-hidden="true">
                  {l}
                </span>
                <b>{t}</b>
                <span>{d}</span>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* 07: ChatGPT */}
      <section className="chapter band" id="chatgpt" data-shot="chatgpt" aria-labelledby="gpt-h">
        <div className="wrap reveal">
          <div className="band-head">
            <h2 id="gpt-h" className="section-title">
              Ask for it inside ChatGPT
            </h2>
            <p className="ch-lede">
              The same checks run as a ChatGPT app. Ask about a home in plain words; the app answers with the Second Look card and the evidence explorer,
              and only you can start a living-area test.
            </p>
          </div>
          <ol className="flow" aria-label="An example conversation">
            <li>
              <p className="bubble you">Is the assessment on 12404 Whitehall Dr in Bowie too high?</p>
              <code className="ink">find_home</code>
              <span>Matches the address to an SDAT account, or asks which one you mean.</span>
            </li>
            <li>
              <p className="bubble app">
                State value above our range. Next step: appeal the notice, due in 45 days. Here&rsquo;s the card.
              </p>
              <code className="ink">check_home</code>
              <span>Returns the same evidence this site shows: estimate, range, sales, route and date.</span>
            </li>
            <li>
              <p className="bubble you">My appraisal says 2,150 sq ft.</p>
              <code className="ink">test_living_area</code>
              <span>Runs only after you confirm the figure in the card. The state&rsquo;s value stays fixed.</span>
            </li>
          </ol>
          <div className="connect">
            <span className="ink">MCP server</span>
            <code className="ink">https://second-look-chatgpt.vercel.app/mcp</code>
            <Link href="/about#chatgpt">How to add it</Link>
          </div>
        </div>
      </section>

      {/* 08: tested */}
      <section className="chapter band proof" id="proof" data-shot="proof" aria-labelledby="pr-h">
        <div className="wrap reveal">
          <h2 id="pr-h" className="section-title">
            Checked before it checks you
          </h2>
          <div className="proof-bento">
            <Card className="pb-a justify-end gap-3 border border-border bg-card px-6 py-6 ring-0">
              <b className="ink">83%</b>
              <span>
                of 6,229 later 2026 sales landed inside the model&rsquo;s 80% range, in a backtest trained on sales through June 2025. The model never sees the
                state&rsquo;s number.
              </span>
            </Card>
            <Card className="pb-b justify-end gap-3 border border-border bg-card px-6 py-6 ring-0">
              <b className="ink">SDAT&rsquo;s words</b>
              <span>Every route quotes the state&rsquo;s appeal pages and names the office, phone and form.</span>
            </Card>
            <Card className="pb-c justify-end gap-3 border border-border bg-card px-6 py-6 ring-0">
              <b className="ink">0</b>
              <span>accounts, saved searches or stored addresses.</span>
            </Card>
            <div className="pb-d">
              <Link className={cn(buttonVariants({ size: "lg" }), "h-11 px-5 text-[15px] font-semibold no-underline")} href="/about">
                What Second Look is
              </Link>
              <Link className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-5 text-foreground text-[15px] font-semibold no-underline")} href="/method">
                Method, sources and limits
              </Link>
            </div>
          </div>
        </div>
      </section>
    </Story>
  );
}
