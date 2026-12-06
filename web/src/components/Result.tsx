"use client";
import { GuideStart, Journey } from "@/components/guide/Guide";
import { altSqft } from "@/components/guide/model";
import { Term } from "@/components/guide/Term";
import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { compCheck } from "@/lib/comps";
import type { Evidence } from "@/lib/evidence";
import { titleAddr } from "@/lib/parcel";
import { routesFor, SDAT_SEARCH_URL, todayET, formatDeadline } from "@/lib/routes";
import type { ScenarioError, ScenarioResult } from "@/lib/scorer";
import type { RouteStep } from "@/lib/types";
import CompMap from "./CompMap";
import Scene from "./Scene";
import type { SceneMark, SceneStems } from "./CountyScene";
import { GapEquation, RangeCompare } from "./EvidenceMath";
import ValueLine from "./ValueLine";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";
import { Badge } from "@/components/ui/badge";
import { Button, buttonVariants } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Table, TableBody, TableCaption, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { ArrowDownIcon, ArrowUpIcon, ChevronsUpDownIcon } from "lucide-react";
import type { Comp } from "@/lib/types";
import { NumberTicker } from "@/components/ui/number-ticker";
import { cn } from "@/lib/utils";

const $ = (n: number | null | undefined) => (n == null ? "not recorded" : "$" + Math.round(n).toLocaleString("en-US"));
const num = (n: number | null | undefined, unit = "") => (n == null ? null : Math.round(n).toLocaleString("en-US") + unit);
const dShort = (s: string) => new Date(s + "T12:00:00Z").toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric", timeZone: "UTC" });
const dLong = (s: string) => new Date(s + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
const cityTitle = (c: string | null) => (c ? c.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase()) : "");

export interface Initial {
  excl: string[];
  tight: boolean;
  sqft: number | null;
  notice: string | null;
  purchase: string | null;
}

function Field({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="fld">
      <span className="label">{label}</span>
      <span className={value == null ? "v none" : "v"}>{value ?? "Not in the record"}</span>
    </div>
  );
}

function PartHead({ letter, title, aside, id, means }: { letter: string; title: string; aside?: React.ReactNode; id: string; means?: React.ReactNode }) {
  return (
    <>
      <div className="part-head">
        <span className="letter" aria-hidden="true">
          {letter}
        </span>
        <h2 id={id}>{title}</h2>
        {aside && <span className="aside">{aside}</span>}
      </div>
      {means && (
        <p className="part-means">
          <span className="sr-only">What this means for you: </span>
          {means}
        </p>
      )}
    </>
  );
}

/** The plain answer to "is my assessment too high?", from the verdict's level. */
const TOO_HIGH: Record<string, string> = {
  above_range: "Likely yes",
  worth_a_look: "Possibly: worth a closer look",
  in_line: "Probably not",
  below: "Probably not",
  none: "We can’t tell for this property",
};

export default function Result({ ev, initial }: { ev: Evidence; initial: Initial }) {
  const p = ev.parcel;
  const v = ev.valuation;
  const [excluded, setExcluded] = useState<Set<string>>(new Set(initial.excl));
  const [tight, setTight] = useState(initial.tight);
  const [noticeDate, setNoticeDate] = useState(initial.notice ?? "");
  const [purchaseDate, setPurchaseDate] = useState(initial.purchase ?? "");
  // Maryland calendar date; identical on server and client, so no hydration mismatch
  const [today] = useState(() => todayET());
  const [sqftIn, setSqftIn] = useState(initial.sqft ? String(initial.sqft) : p.sqft ? String(p.sqft) : "");
  const [scen, setScen] = useState<ScenarioResult | null>(null);
  const [scenErr, setScenErr] = useState<string | null>(null);
  const [scenBusy, setScenBusy] = useState(false);
  const [flashKey, setFlashKey] = useState(0);
  // the sale under the pointer or keyboard focus, lit in the county view
  const [hot, setHot] = useState<string | null>(null);
  // the ChatGPT explorer's views of the same sales: prices as heights, or straight down
  const [heights, setHeights] = useState(false);
  const [flat, setFlat] = useState(false);


  const routes = useMemo(
    () => routesFor(p.val_date, { notice_date: noticeDate || null, purchase_date: purchaseDate || null }, today),
    [p.val_date, noticeDate, purchaseDate, today],
  );
  const check = useMemo(() => compCheck(p, ev.comps, excluded, tight), [p, ev.comps, excluded, tight]);
  const off = useMemo(() => new Set(check.excluded), [check]);
  const marks = useMemo<SceneMark[]>(() => ev.comps.map((c) => ({ id: c.letter, label: c.letter, lat: c.lat, lon: c.lon, off: off.has(c.letter) })), [ev.comps, off]);
  const focus = useMemo(() => (p.lat != null && p.lon != null ? { lat: p.lat, lon: p.lon } : null), [p.lat, p.lon]);
  const stems = useMemo<SceneStems | null>(
    () =>
      heights && v
        ? {
            state: v.state_full_cash_value,
            items: ev.comps.filter((c) => c.price_at_val_date > 0).map((c) => ({ id: c.letter, lat: c.lat, lon: c.lon, price: c.price_at_val_date })),
          }
        : null,
    [heights, v, ev.comps],
  );

  // keep the page state in the URL so refresh, back and the printed brief all agree
  const query = useMemo(() => {
    const q = new URLSearchParams();
    if (excluded.size) q.set("excl", [...excluded].sort().join(""));
    if (tight) q.set("tight", "1");
    if (scen) q.set("sqft", String(scen.scenario.living_area_sqft));
    if (noticeDate) q.set("notice", noticeDate);
    if (purchaseDate) q.set("purchase", purchaseDate);
    return q.toString();
  }, [excluded, tight, scen, noticeDate, purchaseDate]);
  useEffect(() => {
    // keep a ?guide= flag the visitor arrived with, so a reload keeps the guide as it was
    const g = new URLSearchParams(window.location.search).get("guide");
    const q = [query, g === "0" || g === "1" ? `guide=${g}` : ""].filter(Boolean).join("&");
    const url = `${window.location.pathname}${q ? "?" + q : ""}`;
    window.history.replaceState(window.history.state, "", url);
  }, [query]);

  const runScenario = async (sq: number) => {
    setScenBusy(true);
    setScenErr(null);
    try {
      const r = await fetch("/api/scenario", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ acct: p.acct, living_area_sqft: sq }),
      });
      const j = (await r.json()) as ScenarioResult | ScenarioError;
      if (j.ok) setScen(j);
      else {
        setScen(null);
        setScenErr(j.message);
      }
    } catch {
      setScenErr("Couldn't reach Second Look's scorer. Check your connection and press Re-run again.");
    } finally {
      setScenBusy(false);
    }
  };
  useEffect(() => {
    if (initial.sqft && v) void Promise.resolve().then(() => runScenario(initial.sqft as number));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const toggle = (l: string) => {
    setExcluded((s) => {
      const n = new Set(s);
      if (n.has(l)) n.delete(l);
      else n.add(l);
      return n;
    });
    setFlashKey((k) => k + 1);
  };

  const primary = routes.steps.find((s) => s.id === routes.primary) ?? routes.steps[0];
  // no date-bound route yet: the missing date comes first, on the strip and in part B
  const needsDate = !!routes.ask.question && !(primary?.deadline && primary.status !== "closed");
  const askId = routes.ask.fact === "purchase_date" ? "purchase" : "notice";
  const others = routes.steps.filter((s) => s !== primary);
  const addr = titleAddr(p.addr);
  const askBlock = (
    <div className="ask" style={{ marginTop: 16, marginBottom: 16 }}>
          <label className="label" htmlFor="notice">
            {routes.ask.fact === "notice_date" ? "What date is printed on your assessment notice?" : "Got a new assessment notice? Enter the date printed on it."}
          </label>
          <div className="row">
            <DateField id="notice" value={noticeDate} max={today} onCommit={setNoticeDate} />
            {noticeDate && (
              <button type="button" className="linkbtn" onClick={() => setNoticeDate("")}>
                Clear
              </button>
            )}
          </div>
          <label className="label" htmlFor="purchase" style={{ marginTop: 8 }}>
            Bought this home this year? Enter the date your deed was recorded (or the transfer date another instrument sets).
          </label>
          <div className="row">
            <DateField id="purchase" value={purchaseDate} max={today} onCommit={setPurchaseDate} />
            {purchaseDate && (
              <button type="button" className="linkbtn" onClick={() => setPurchaseDate("")}>
                Clear
              </button>
            )}
          </div>
          <p className="def">
            These dates pick the route. They go into this page&rsquo;s address, so a reload or the printable brief keeps them. Second Look doesn&rsquo;t
            save them; our host&rsquo;s standard request logs include page addresses (<a href="/method#privacy">privacy</a>).
          </p>
        </div>
  );
  const where = `${cityTitle(p.city)}, MD ${p.zip}`;

  return (
    <div
      className="result"
      data-guide-ctx=""
      data-modeled={v ? "1" : "0"}
      data-verdict={ev.verdict.headline}
      data-state={$(v ? v.state_full_cash_value : p.assess_cur)}
      data-estimate={v ? $(v.model_value) : undefined}
      data-range={v ? `${$(v.model_lo)} and ${$(v.model_hi)}` : undefined}
      data-comps={v ? ev.comps.length : 0}
      data-sqft={num(p.sqft) ?? undefined}
      data-route={primary?.name}
      data-deadline={primary?.deadline && primary.status !== "closed" ? `due by ${formatDeadline(primary.deadline)}` : undefined}
      data-needs-date={needsDate ? routes.ask.question : undefined}
    >
      <div className="result-scene">
        <Scene
          mode={focus ? "detail" : "hero"}
          focus={focus}
          marks={marks}
          hot={hot}
          stems={stems}
          flat={flat}
          label={`Three-dimensional view of Prince George's County centered on ${addr}, with its ${ev.comps.length} nearby sales lettered. Each point of light is a home.`}
        />
      </div>
      <div className="result-body">
      <Journey />
      <section className="subject panel" aria-labelledby="addr">
        <nav className="crumbs ink" aria-label="Breadcrumb">
          <Link href="/">Check another home</Link>
          <span className="sep" aria-hidden="true">/</span>
          <span>
            {cityTitle(p.city)} {p.zip}
          </span>
          <span className="sep" aria-hidden="true">/</span>
          <span aria-current="page">{addr}</span>
        </nav>
        <h1 id="addr">{addr}</h1>
        <p className="where">
          {where}. State (SDAT) account <span className="ink">{p.acct}</span>
        </p>
        <GuideStart />
        <div className="answers" data-guide="answers" aria-label="Your answers in brief">
          <div className="answer" data-level={ev.verdict.level}>
            <span className="q">Is my assessment too high?</span>
            <b className="a">{TOO_HIGH[ev.verdict.level] ?? ev.verdict.headline}</b>
            <span className="d">
              {v ? (
                <>
                  The state says {$(v.state_full_cash_value)}. Our estimate: {$(v.model_value)}.
                </>
              ) : (
                <>The state says {$(p.assess_cur)}. Second Look has no estimate for this kind of property.</>
              )}
            </span>
          </div>
          <div className="answer">
            <span className="q">What could I save?</span>
            <b className="a">{ev.tax ? `About ${$(ev.tax.est_tax_per_year)} a year` : "No savings figure"}</b>
            <span className="d">
              {ev.tax
                ? "If the state’s value came down to our estimate. A rough estimate, explained in part E."
                : v
                  ? "The state’s value isn’t far enough above our estimate to put a number on it."
                  : "There is no estimate to compare the state’s value with."}
            </span>
          </div>
          {primary && (
            <a
              className={needsDate ? "answer next-strip ask-first" : "answer next-strip"}
              href={needsDate ? `#${askId}` : "#pb"}
              onClick={(e) => {
                // take the person straight to the box that unlocks their route, or to the route itself
                e.preventDefault();
                const el = document.getElementById(needsDate ? askId : "pb");
                const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
                el?.scrollIntoView({ behavior: reduce ? "auto" : "smooth", block: needsDate ? "center" : "start" });
                if (needsDate) el?.focus({ preventScroll: true });
              }}
            >
              <span className="q">What do I do next, and by when?</span>
              <b className="a">{needsDate ? "First, tell us one date" : primary.name}</b>
              <span className="d">
                {needsDate
                  ? `${routes.ask.question} Then: ${primary.name}.`
                  : primary.deadline && primary.status !== "closed"
                    ? `Due by ${dShort(primary.deadline)}${primary.days_left != null ? ` (${primary.days_left} days left)` : ""}. Steps in part B.`
                    : "See the steps in part B."}
              </span>
            </a>
          )}
        </div>
        <div className="fields" style={{ ["--cols" as string]: 5 }}>
          <Field label="Property type" value={p.use} />
          <Field label="Built" value={p.year_built ? String(p.year_built) : null} />
          <Field label="Living area (SDAT record)" value={num(p.sqft, " sq ft")} />
          <Field label="Land" value={num(p.land_sqft, " sq ft")} />
          <Field label="Valued as of" value={p.val_date ? dLong(p.val_date) : null} />
        </div>
      </section>

      {/* A. the value */}
      <section className="part panel" aria-labelledby="pa" data-guide="verdict">
        <PartHead
          letter="A"
          id="pa"
          title="Is the state's value too high?"
          means={v ? "The state's value next to an independent estimate. Well above our range is a reason to appeal." : undefined}
        />
        <p className="terms-row">
          Tap a word for its meaning: <Term k="state-value" /> <Term k="estimate" /> <Term k="range" /> <Term k="valuation-date" />
        </p>
        {v ? (
          <>
            <div className="verdict">
              <h2 data-level={ev.verdict.level}>{ev.verdict.headline}</h2>
              <p>{ev.verdict.plain}</p>
              {(excluded.size > 0 || tight) && ev.comps.length > 0 && (
                <p className="def" aria-live="polite">
                  That paragraph uses all {ev.comps.length} sales. With your choices in part C,{" "}
                  {check.median_price_at_val_date != null
                    ? `the median of ${check.n} sale${check.n === 1 ? "" : "s"} is ${$(check.median_price_at_val_date)}.`
                    : "no sales are left."}
                </p>
              )}
            </div>
            <ValueLine
              state={v.state_full_cash_value}
              model={v.model_value}
              lo={v.model_lo}
              hi={v.model_hi}
              valDate={v.val_date}
              level={ev.verdict.level}
              comps={ev.comps}
              excluded={off}
              scenario={scen ? { value: scen.scenario.model_value, lo: scen.scenario.model_lo, hi: scen.scenario.model_hi, sqft: scen.scenario.living_area_sqft } : null}
            />
            <GapEquation
              state={v.state_full_cash_value}
              model={v.model_value}
              scenarioGap={scen ? { before: scen.gap.state_minus_record, after: scen.gap.state_minus_scenario, label: `With ${num(scen.scenario.living_area_sqft)} sq ft` } : null}
            />
            {focus && ev.comps.length > 0 && (
              <div className="viewbar segmented" role="group" aria-label="County view">
                <span className="ink">In the county view</span>
                <button type="button" className="chip" aria-pressed={heights} onClick={() => setHeights((x) => !x)}>
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <path d="M3 14V8M8 14V3M13 14V6M1.5 14h13" />
                  </svg>
                  Sale prices as heights
                </button>
                <button type="button" className="chip" aria-pressed={flat} onClick={() => setFlat((x) => !x)}>
                  <svg viewBox="0 0 16 16" aria-hidden="true">
                    <rect x="2.5" y="2.5" width="11" height="11" rx="1.5" />
                    <path d="M8 2.5v11M2.5 8h11" />
                  </svg>
                  Top-down
                </button>
                {heights && !flat && (
                  <p className="def" aria-live="polite">
                    Each lettered stem is a sale&rsquo;s price at {dShort(v.val_date)}; the ember plane is the state&rsquo;s value. One scale from zero.
                  </p>
                )}
              </div>
            )}
            <Accordion className="mt-4 border border-border bg-card/60 px-4">
              <AccordionItem value="explain-value">
                <AccordionTrigger className="rounded-none border-0 bg-transparent px-0 py-3 text-[14px] font-medium text-fg-2 hover:bg-transparent hover:text-foreground hover:no-underline">
                  Explain: which number is this, and how sure is the estimate?
                </AccordionTrigger>
                <AccordionContent className="pb-4">
                  <div className="notes" style={{ marginTop: 0 }}>
                  <p>
                <b>Which number is this?</b> {$(v.state_full_cash_value)} is the state&rsquo;s full cash value: what SDAT says the home was worth on{" "}
                {dLong(v.val_date)}. It&rsquo;s the number on the notice and the one an appeal argues about. Your tax bill uses a phased-in assessment
                {v.prior_phased_in_assessment && v.prior_phased_in_assessment >= v.state_full_cash_value
                  ? ` (last tax year: ${$(v.prior_phased_in_assessment)}, already the full value).`
                  : `${v.prior_phased_in_assessment ? ` (last tax year: ${$(v.prior_phased_in_assessment)})` : ""}, which climbs toward the full value over three years.`}
              </p>
              <p>
                <b>How sure is the estimate?</b> Second Look&rsquo;s model has never seen the inside of this house or the state&rsquo;s number. In a backtest of
                the same recipe, trained on county sales through June 2025, its 80% range held the price on 83% of 6,229 later 2026 sales. The
                estimate shown here comes from a refit on more recent sales, calibrated separately.{" "}
                <Link href="/method">How it was tested</Link>.
              </p>
                  </div>
                </AccordionContent>
              </AccordionItem>
            </Accordion>
          </>
        ) : (
          <div className="verdict">
            <h2>No independent estimate for this property</h2>
            <p>
              {ev.unsupported} The state&rsquo;s value is {$(p.assess_cur)}
              {p.val_date ? ` as of ${dLong(p.val_date)}` : ""}. The official routes below still apply.
            </p>
          </div>
        )}
      </section>

      {/* B. next step */}
      <section className="part panel" aria-labelledby="pb" data-guide="next-step">
        <PartHead
          letter="B"
          id="pb"
          title="What to do next, and by when"
          aside={routes.cycle.area ? `${routes.cycle.area} on SDAT's schedule` : undefined}
          means="The official way to challenge the value for this home, and its deadline. Miss the date and you wait for the next notice."
        />
        <p className="terms-row">
          Tap a word for its meaning: <Term k="notice-appeal" /> <Term k="petition" /> <Term k="homestead" />
        </p>
        {needsDate && askBlock}
        {primary && <Deadline step={primary} />}
        {routes.conflicts.map((c) => (
          <p key={c} className="conflict" role="status" style={{ marginTop: 12 }}>
            {c}
          </p>
        ))}
        {!needsDate && askBlock}
        <div className="otherroutes">
          {others.map((s) => (
            <details key={s.id}>
              <summary>
                {s.name}
                <span className="when">
                  {s.status === "closed"
                    ? "closed"
                    : s.status === "not_applicable"
                      ? "does not apply"
                      : s.deadline
                        ? dShort(s.deadline)
                        : s.status === "needs_fact"
                          ? "needs your notice date"
                          : "no stated deadline"}
                </span>
              </summary>
              <div className="inner">
                <StepBody step={s} />
              </div>
            </details>
          ))}
        </div>
        <p className="office" style={{ marginTop: 16 }}>
          <b>{routes.office.name}</b>: {routes.office.address}. Phone <a href="tel:+13019522500">{routes.office.phone}</a>, {routes.office.hours}. To see
          SDAT&rsquo;s own record, use the{" "}
          <a href={SDAT_SEARCH_URL} target="_blank" rel="noreferrer">
            Real Property search
          </a>{" "}
          with district <span className="ink">{p.acct.slice(2, 4)}</span> and account <span className="ink">{p.acct.slice(4)}</span>.
        </p>
      </section>

      {/* C. sales */}
      {ev.comps.length === 0 && v && (
        <section className="part panel" aria-labelledby="pc" data-guide="sales">
          <PartHead letter="C" id="pc" title="Real sales nearby" aside="None found" />
          <p className="conflict">{ev.comp_check.note}</p>
        </section>
      )}
      {ev.comps.length > 0 && v && (
        <section className="part panel" aria-labelledby="pc" data-guide="sales">
          <PartHead
            letter="C"
            id="pc"
            title="Real sales nearby"
            aside={<>{ev.comps.length} sales, chosen without looking at price</>}
            means="What similar homes near you actually sold for. If most sold for less than the state's value, that is your evidence."
          />
          <p className="terms-row">
            Tap a word for its meaning: <Term k="comps" />
          </p>
          <div className="comps-grid">
            <SalesTable
              comps={ev.comps}
              valDate={v.val_date}
              excluded={excluded}
              off={off}
              onToggle={toggle}
              onHot={setHot}
            />
            <CompMap lat={p.lat as number} lon={p.lon as number} comps={ev.comps} excluded={off} />
          </div>
          <div className="checkbar" key={flashKey} aria-live="polite">
            <div className={flashKey ? "flash" : ""}>
              <span className="label">Comparable-sales check: median of the sales you kept, at {dShort(v.val_date)}</span>
              <div className="big" data-guide="median">{check.median_price_at_val_date != null ? $(check.median_price_at_val_date) : "No sales left"}</div>
              <p className="def">
                {check.state_minus_median != null && (
                  <>
                    The state&rsquo;s value is{" "}
                    <b>
                      {$(Math.abs(check.state_minus_median))} {check.state_minus_median >= 0 ? "above" : "below"}
                    </b>{" "}
                    it.{" "}
                  </>
                )}
                {check.note}
              </p>
            </div>
            <div className="actions">
              <label className="flex cursor-pointer items-center gap-3 text-sm text-fg-2">
                <Checkbox checked={tight} onCheckedChange={(c) => (setTight(c), setFlashKey((k) => k + 1))} />
                Only sales within 15% of this home&rsquo;s size
              </label>
              {(excluded.size > 0 || tight) && (
                <Button type="button" variant="outline" size="sm" onClick={() => (setExcluded(new Set()), setTight(false), setFlashKey((k) => k + 1))}>
                  Use all {ev.comps.length}
                </Button>
              )}
            </div>
          </div>
          {check.sparse && (
            <p className="conflict" style={{ marginTop: 12 }}>
              Thin evidence. Ask the assessment office for its Area Sales Listing: SDAT&rsquo;s appeal page says it provides one at no cost before a
              hearing.
            </p>
          )}
        </section>
      )}

      {/* D. test a fact */}
      {v && (
        <section className="part panel" aria-labelledby="pd">
          <PartHead
            letter="D"
            id="pd"
            title="Is your square footage right?"
            means="If the state's record has your home's size wrong, try the right number and see how the estimate moves."
          />
          <div className="scenario">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                const n = Number(sqftIn.replace(/,/g, ""));
                runScenario(n);
              }}
            >
              <p>
                The state&rsquo;s record says this home has <b className="ink">{num(p.sqft)} sq ft</b> of living area. If your own measurement, appraisal or
                floor plan says otherwise, enter it to see how Second Look&rsquo;s model responds.
              </p>
              <label className="label" htmlFor="sqft">
                Your living area, in square feet (above-grade finished space)
              </label>
              <div className="row">
                <input
                  id="sqft"
                  data-guide="sqft"
                  className="input"
                  inputMode="numeric"
                  pattern="[0-9,]*"
                  value={sqftIn}
                  data-alt={altSqft(p.sqft, ev.comps.map((c) => c.sqft)) ?? undefined}
                  onChange={(e) => setSqftIn(e.target.value)}
                  aria-invalid={!!scenErr}
                  aria-describedby="sqft-help sqft-err"
                />
                <Button type="submit" data-guide="rerun" disabled={scenBusy} className="h-11 px-5 text-[15px] font-semibold">
                  {scenBusy ? "Re-running…" : "Re-run the estimate"}
                </Button>
              </div>
              <p id="sqft-help" className="def">
                Count the same thing SDAT counts: finished living space above ground.
              </p>
              <Accordion className="mt-1 border border-border bg-card/60 px-4">
                <AccordionItem value="explain-sqft">
                  <AccordionTrigger className="rounded-none border-0 bg-transparent px-0 py-3 text-[14px] font-medium text-fg-2 hover:bg-transparent hover:text-foreground hover:no-underline">Explain: what to count, and where to find it</AccordionTrigger>
                  <AccordionContent className="pb-4 text-[14px] leading-6 text-fg-2">
                    <p>
                      SDAT lists a finished basement separately; don&rsquo;t add it, or a garage or porch.
                    </p>
                    <p className="mt-2">
                      No measurement of your own? Ask the assessment office for this home&rsquo;s property record card, which shows the measurements SDAT
                      used (see SDAT&rsquo;s{" "}
                      <a href="https://dat.maryland.gov/realproperty/pages/bill-of-rights.aspx" target="_blank" rel="noreferrer">
                        Property Owner&rsquo;s Bill of Rights
                      </a>
                      ).
                    </p>
                  </AccordionContent>
                </AccordionItem>
              </Accordion>
              {scenErr && (
                <p id="sqft-err" className="err" role="alert">
                  {scenErr}
                </p>
              )}
            </form>
            <div aria-live="polite">
              {scen ? (
                <div
                  style={{ display: "grid", gap: 12 }}
                  data-guide="scenario-result"
                  data-sqft={num(scen.scenario.living_area_sqft) ?? ""}
                  data-sqft-raw={String(Math.round(scen.scenario.living_area_sqft))}
                  data-value={$(scen.scenario.model_value)}
                  data-change={scen.change.value === 0 ? "no change from the record" : `${scen.change.value > 0 ? "up" : "down"} ${$(Math.abs(scen.change.value))} from the record`}
                >
                  <Card className="gap-1 border border-border bg-muted/40 px-5 py-4 ring-0">
                    <span className="text-[13px] font-medium text-fg-3">Our estimate with your living area</span>
                    <div className="flex flex-wrap items-baseline gap-x-4 gap-y-1">
                      <NumberTicker value={scen.scenario.model_value} format={(n) => $(n)} className="text-[40px] leading-none font-semibold tracking-[-0.03em] text-foreground" />
                      <Badge variant="outline" className="h-6 px-2.5 text-[13px] tabular">
                        {scen.change.value === 0 ? "No change" : `${scen.change.value > 0 ? "+" : "−"}${$(Math.abs(scen.change.value))} vs. the record`}
                      </Badge>
                    </div>
                  </Card>
                  <RangeCompare
                    state={scen.state_value.full_cash_value}
                    date={dLong(v.val_date)}
                    median={ev.comp_check.median_price_at_val_date}
                    rows={[
                      { name: "Model, recorded area", value: scen.record.model_value, lo: scen.record.model_lo, hi: scen.record.model_hi },
                      { name: "Model, your area", value: scen.scenario.model_value, lo: scen.scenario.model_lo, hi: scen.scenario.model_hi, alt: true },
                    ]}
                  />
                  <table className="compare">
                    <thead>
                      <tr>
                        <th scope="col">
                          <span className="visually-hidden">Item</span>
                        </th>
                        <th scope="col">SDAT record</th>
                        <th scope="col">Your scenario</th>
                      </tr>
                    </thead>
                    <tbody>
                      <tr className="changed">
                        <th scope="row">Living area</th>
                        <td>{num(scen.record.living_area_sqft, " sq ft")}</td>
                        <td>{num(scen.scenario.living_area_sqft, " sq ft")}</td>
                      </tr>
                      <tr>
                        <th scope="row">Second Look estimate</th>
                        <td>{$(scen.record.model_value)}</td>
                        <td>{$(scen.scenario.model_value)}</td>
                      </tr>
                      <tr>
                        <th scope="row">Likely range</th>
                        <td>
                          {$(scen.record.model_lo)} to {$(scen.record.model_hi)}
                        </td>
                        <td>
                          {$(scen.scenario.model_lo)} to {$(scen.scenario.model_hi)}
                        </td>
                      </tr>
                      <tr>
                        <th scope="row">State&rsquo;s value</th>
                        <td>{$(scen.state_value.full_cash_value)}</td>
                        <td>{$(scen.state_value.full_cash_value)} (unchanged)</td>
                      </tr>
                    </tbody>
                  </table>
                  <p className="verdict" style={{ marginTop: 0 }}>
                    <b className="ink" style={{ fontSize: "1.25rem" }}>
                      {scen.change.value === 0 ? "No change" : `${scen.change.value > 0 ? "+" : "−"}${$(Math.abs(scen.change.value))} (${scen.change.pct > 0 ? "+" : scen.change.pct < 0 ? "−" : ""}${Math.abs(scen.change.pct)}%)`}
                    </b>{" "}
                    {scen.reading.text}
                  </p>
                  {scen.warnings.map((w) => (
                    <p key={w} className="conflict">
                      {w}
                    </p>
                  ))}
                  <p className="scen-label">
                    {scen.label} Model {scen.model_version}; the record&rsquo;s estimate matches the published value exactly.
                  </p>
                </div>
              ) : (
                <p className="def">
                  Type a number and press &ldquo;Re-run the estimate&rdquo;. Only the living area changes; the state&rsquo;s value never moves in a test. To
                  fix the record itself, see part B.
                </p>
              )}
            </div>
          </div>
        </section>
      )}

      {/* E. money */}
      <section className="part panel" aria-labelledby="pe">
        <PartHead letter={v ? "E" : "C"} id="pe" title="What you could save" means={ev.tax ? "A rough yearly figure if the state's value came down to our estimate." : undefined} />
        {ev.tax ? (
          <>
            <p>
              The gap between the state&rsquo;s value and our estimate is {$(ev.tax.excess_value)}. At this home&rsquo;s FY2027 rate (
              <span className="ink">${ev.tax.rate_per_100?.toFixed(3)}</span> per $100: county, state and any town), that is about{" "}
              <b className="ink">{$(ev.tax.est_tax_per_year)} a year</b>.
            </p>
            <details className="more">
              <summary>What this estimate leaves out</summary>
              <div>
                <p>{ev.tax.assumptions}</p>
                <p>
                  Rates: SDAT 2026-2027 tax rate table. <Link href="/method#tax">Details</Link>.
                </p>
              </div>
            </details>
          </>
        ) : (
          <p>
            {v
              ? <>No estimate: the state&rsquo;s value isn&rsquo;t above Second Look&rsquo;s estimate by a margin that has predicted over-assessment, so a dollar figure here would be noise. If a record fact is wrong (part D), that&rsquo;s the stronger case.</>
              : "No figure: Second Look has no independent estimate for this property type, so it can't compare."}
          </p>
        )}
      </section>

      {/* F. brief */}
      <section className="part panel" aria-labelledby="pf">
        <PartHead letter={v ? "F" : "D"} id="pf" title="Print your evidence" />
        <p>One page with your deadline at the top, then the sales you kept, your living-area test and your route. Bring it to the assessment office.</p>
        <div className="actions" style={{ marginTop: 16 }}>
          <Link className={cn(buttonVariants({ size: "lg" }), "h-11 px-5 text-[15px] font-semibold no-underline shimmer")} data-guide="brief" href={`/brief/${p.zip}/${p.acct}${query ? "?" + query : ""}`}>
            Open my printable brief
          </Link>
          <Link className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-5 text-foreground text-[15px] font-semibold no-underline")} href="/">
            Check another home
          </Link>
        </div>
      </section>
      </div>
    </div>
  );
}

function StepBody({ step }: { step: RouteStep }) {
  return (
    <>
      <blockquote className="rule">
        &ldquo;{step.rule_quote}&rdquo;
        <cite>
          <a href={step.rule_source} target="_blank" rel="noreferrer">
            SDAT, {step.rule_source.includes("bill-of-rights") ? "Property Owner's Bill of Rights" : "Assessment Appeal Process"}
          </a>
        </cite>
      </blockquote>
      <p>{step.how}</p>
      {step.caution && <p className="conflict">{step.caution}</p>}
      {(step.form_url || step.file_url) && (
        <div className="actions">
          {step.form_url && (
            <a className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-5 text-foreground text-[15px] font-semibold no-underline")} href={step.form_url} target="_blank" rel="noreferrer">
              Get the official form (0726-A, PDF)
            </a>
          )}
          {step.file_url && (
            <a className={cn(buttonVariants({ variant: "outline", size: "lg" }), "h-11 px-5 text-foreground text-[15px] font-semibold no-underline")} href={step.file_url} target="_blank" rel="noreferrer">
              File my appeal online
            </a>
          )}
        </div>
      )}
    </>
  );
}

/**
 * A date box that only changes the route once the date is complete and plausible (year 2000 or later).
 * Typing a year digit by digit ("0002", "0020", "0202") never shows a route for a half-typed date.
 */
function DateField({ id, value, max, onCommit }: { id: string; value: string; max: string; onCommit: (v: string) => void }) {
  const [draft, setDraft] = useState(value);
  const [seen, setSeen] = useState(value);
  if (value !== seen) {
    // the committed value changed from outside (Clear): show it
    setSeen(value);
    setDraft(value);
  }
  // complete, from 2000 on, and not after today (a year being typed passes through values like 2620 and 6202)
  const ok = (v: string) => /^\d{4}-\d{2}-\d{2}$/.test(v) && Number(v.slice(0, 4)) >= 2000 && v <= max;
  const partial = draft !== "" && !ok(draft);
  return (
    <>
      <input
        id={id}
        className="input"
        type="date"
        value={draft}
        min="2000-01-01"
        max={max}
        aria-invalid={partial || undefined}
        aria-describedby={partial ? `${id}-hint` : undefined}
        onChange={(e) => {
          const v = e.target.value;
          setDraft(v);
          if (v === "" || ok(v)) onCommit(v);
        }}
      />
      {partial && (
        <span id={`${id}-hint`} className="def" role="status">
          {draft > max ? "That date is in the future. Check the date printed on it." : "Finish the date (a year from 2000 on) to update the route."}
        </span>
      )}
    </>
  );
}

function Deadline({ step }: { step: RouteStep }) {
  const urgent = step.days_left != null && step.days_left <= 14 && step.days_left >= 0;
  return (
    <div className="deadline">
      <div className="top">
        <div>
          <div className="route">{step.name}</div>
          {step.deadline ? (
            <div className="date">{formatDeadline(step.deadline)}</div>
          ) : (
            <div className="date pending">{step.deadline_label}</div>
          )}
        </div>
        {step.days_left != null && (
          <div className={urgent ? "left urgent" : "left"}>
            {step.days_left > 1 ? `${step.days_left} days left` : step.days_left === 1 ? "1 day left" : step.days_left === 0 ? "Due today" : "Closed"}
          </div>
        )}
      </div>
      <div className="body">
        <StepBody step={step} />
      </div>
    </div>
  );
}

// on phones each row becomes a small card: the cell's column name sits above its figure
const MOBILE_LABEL = "max-sm:before:mb-1 max-sm:before:block max-sm:before:text-xs max-sm:before:font-normal max-sm:before:text-muted-foreground max-sm:before:no-underline max-sm:before:content-[attr(data-label)]";

type SortKey = "letter" | "sale_date" | "sale_price" | "price_at_val_date" | "sqft";

/** Part C: the nearby sales as a sortable table. The checkbox column drives the median exactly as before (toggle → compCheck). */
function SalesTable({
  comps,
  valDate,
  excluded,
  off,
  onToggle,
  onHot,
}: {
  comps: Comp[];
  valDate: string;
  excluded: Set<string>;
  off: Set<string>;
  onToggle: (l: string) => void;
  onHot: React.Dispatch<React.SetStateAction<string | null>>;
}) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 }>({ key: "letter", dir: 1 });
  const rows = useMemo(() => {
    const val = (c: Comp): string | number => (sort.key === "letter" ? c.letter : sort.key === "sale_date" ? c.sale_date : (c[sort.key] ?? -Infinity));
    return [...comps].sort((a, b) => {
      const x = val(a);
      const y = val(b);
      return (x < y ? -1 : x > y ? 1 : 0) * sort.dir;
    });
  }, [comps, sort]);
  const head = (key: SortKey, label: React.ReactNode, right = false, extra?: string) => {
    const on = sort.key === key;
    const Icon = !on ? ChevronsUpDownIcon : sort.dir === 1 ? ArrowUpIcon : ArrowDownIcon;
    return (
      <TableHead scope="col" aria-sort={on ? (sort.dir === 1 ? "ascending" : "descending") : "none"} className={cn(right && "text-right", extra)}>
        <button
          type="button"
          onClick={() => setSort((s) => (s.key === key ? { key, dir: s.dir === 1 ? -1 : 1 } : { key, dir: key === "letter" ? 1 : -1 }))}
          className={cn(
            "inline-flex cursor-pointer items-center gap-1 rounded-md border-0 bg-transparent px-0 py-1 font-[inherit] text-[inherit] outline-none transition-colors duration-(--dur-2) hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/50",
            on && "text-foreground",
            right && "flex-row-reverse",
          )}
        >
          {label}
          <Icon aria-hidden="true" className={cn("size-3.5", !on && "opacity-50")} />
        </button>
      </TableHead>
    );
  };
  return (
    <div className="min-w-0 overflow-hidden rounded-lg bg-card ring-1 ring-border">
      <Table
        wrapperClassName="max-w-full outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        wrapperProps={{ tabIndex: 0, role: "region", "aria-label": "Nearby sales table (scrolls sideways on narrow screens)" }}
        className="sm:min-w-[560px] max-sm:block"
      >
        <TableCaption className="mt-0 caption-top border-b border-border px-4 py-3 text-left text-xs leading-relaxed max-sm:block">
          &ldquo;At {dShort(valDate)}&rdquo; is the sold price moved to the date the state valued your home. Untick a sale to leave it out; click a
          column name to sort.
        </TableCaption>
        <TableHeader className="max-sm:hidden">
          <TableRow className="hover:bg-transparent [&>th]:px-2 [&>th]:leading-tight [&>th]:whitespace-normal">
            {head("letter", <span aria-label="Sale">#</span>, false, "sticky left-0 z-[1] w-12 bg-card")}
            <TableHead scope="col">Address and why it&rsquo;s similar</TableHead>
            {head("sale_date", "Sold")}
            {head("sale_price", "Sold price", true)}
            {head("price_at_val_date", <>At {dShort(valDate)}</>, true)}
            {head("sqft", "Area (sq ft)", true)}
            <TableHead scope="col" className="w-14 text-center">
              Use
            </TableHead>
          </TableRow>
        </TableHeader>
        <TableBody className="max-sm:block">
          {rows.map((c) => {
            const isOff = off.has(c.letter);
            const name = titleAddr(c.addr);
            return (
              <TableRow
                key={c.letter}
                data-off={isOff || undefined}
                className={cn(
                  "group/row [&>td]:px-2 max-sm:grid max-sm:grid-cols-[2.5rem_1fr_1fr_2.5rem] max-sm:gap-x-2 max-sm:gap-y-2 max-sm:px-2 max-sm:py-3 max-sm:[&>td]:p-0",
                  isOff && "off",
                )}
                onMouseEnter={() => onHot(c.letter)}
                onMouseLeave={() => onHot((h) => (h === c.letter ? null : h))}
                onFocus={() => onHot(c.letter)}
                onBlur={() => onHot((h) => (h === c.letter ? null : h))}
              >
                <TableCell className="sticky left-0 z-[1] bg-card transition-colors group-hover/row:bg-muted max-sm:static max-sm:col-start-1 max-sm:row-start-1 max-sm:bg-transparent max-sm:group-hover/row:bg-transparent">
                  <span className="pin" aria-hidden="true">
                    {c.letter}
                  </span>
                </TableCell>
                <TableCell className="sm:min-w-[150px] max-sm:col-span-2 max-sm:col-start-2 max-sm:row-start-1">
                  <span className={cn("font-medium text-foreground", isOff && "text-fg-3 line-through")}>{name}</span>
                  {c.reasons.length > 0 && (
                    <ul className="m-0 mt-1 list-none p-0 text-xs leading-snug text-muted-foreground">
                      {c.reasons.map((r) => (
                        <li key={r}>{r}</li>
                      ))}
                    </ul>
                  )}
                </TableCell>
                <TableCell data-label="Sold" className={cn(MOBILE_LABEL, "whitespace-nowrap tabular max-sm:col-start-2 max-sm:row-start-2", isOff ? "text-fg-3" : "text-fg-2")}>
                  {dShort(c.sale_date)}
                </TableCell>
                <TableCell data-label="Sold price" className={cn(MOBILE_LABEL, "text-right whitespace-nowrap tabular max-sm:col-start-3 max-sm:row-start-2 max-sm:text-left", isOff ? "text-fg-3" : "text-foreground")}>
                  <span className={cn(isOff && "line-through")}>{$(c.sale_price)}</span>
                </TableCell>
                <TableCell
                  data-label={`At ${dShort(valDate)}`}
                  className={cn(MOBILE_LABEL, "text-right whitespace-nowrap tabular font-medium max-sm:col-start-2 max-sm:row-start-3 max-sm:text-left", isOff ? "text-fg-3" : "text-foreground")}
                >
                  <span className={cn(isOff && "line-through")}>{$(c.price_at_val_date)}</span>
                </TableCell>
                <TableCell data-label="Living area (sq ft)" className={cn(MOBILE_LABEL, "text-right whitespace-nowrap tabular max-sm:col-start-3 max-sm:row-start-3 max-sm:text-left", isOff ? "text-fg-3" : "text-fg-2")}>
                  {num(c.sqft) ?? "n/a"}
                </TableCell>
                <TableCell className="text-center max-sm:col-start-4 max-sm:row-start-1 max-sm:justify-self-center">
                  <Checkbox checked={!excluded.has(c.letter)} onCheckedChange={() => onToggle(c.letter)} aria-label={`Use sale ${c.letter}, ${name}`} />
                </TableCell>
              </TableRow>
            );
          })}
        </TableBody>
      </Table>
    </div>
  );
}
