"use client";

import { AlertTriangle, Check, CircleDashed, ShieldCheck } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ExternalLink, Eyebrow, Panel } from "@/components/site/chrome";
import { useMeta } from "@/lib/data";
import { int, longDate, pct } from "@/lib/format";
import type { Meta } from "@/lib/types";
import { cn } from "@/lib/utils";
import tools from "../../../content/openai-tools.json";

const TOC = [
  ["limits", "Limitations"],
  ["sources", "Sources & licences"],
  ["pipeline", "How it's built"],
  ["tests", "Tests"],
  ["homestead", "Homestead codes"],
  ["appeal", "Appeal routes"],
  ["privacy", "Privacy choices"],
  ["openai", "Built with OpenAI tools"],
] as const;

export function MethodView() {
  const meta = useMeta();
  const m = meta.status === "ready" ? meta.data : null;
  return (
    <div className="grid gap-10 lg:grid-cols-[200px_minmax(0,1fr)]">
      <nav aria-label="On this page" className="hidden lg:block">
        <ol className="sticky top-24 space-y-1 border-l border-white/[0.07] text-[13px]">
          {TOC.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="-ml-px block border-l border-transparent py-1 pl-4 text-ink-3 transition-colors hover:border-white/40 hover:text-ink">
                {label}
              </a>
            </li>
          ))}
        </ol>
      </nav>
      <div className="min-w-0 space-y-6">
        {meta.status === "building" && (
          <p role="status" className="rounded-[12px] border border-line p-4 text-[13.5px] text-ink-3">
            The pipeline&apos;s summary file is still being built. Sections that quote it will fill in when it lands.
          </p>
        )}
        <Limitations m={m} loading={meta.status === "loading"} />
        <Sources m={m} />
        <Pipeline m={m} />
        <Tests />
        <HomesteadCodes m={m} />
        <Appeal m={m} />
        <Privacy />
        <OpenAI />
      </div>
    </div>
  );
}

function Section({ id, eyebrow, title, children, className }: { id: string; eyebrow: string; title: string; children: React.ReactNode; className?: string }) {
  return (
    <Panel id={id} aria-labelledby={`${id}-h`} className={cn("scroll-mt-24 p-6 md:p-8", className)}>
      <Eyebrow>{eyebrow}</Eyebrow>
      <h2 id={`${id}-h`} className="mt-2 text-[22px] font-semibold tracking-[-0.03em] text-ink">
        {title}
      </h2>
      <div className="mt-4 text-[14px] leading-relaxed text-ink-2">{children}</div>
    </Panel>
  );
}

function Pending({ what = "pending" }: { what?: string }) {
  return <span className="text-ink-3">{what}</span>;
}

/* ---------------------------------- limitations ---------------------------------- */

function Limitations({ m, loading }: { m: Meta | null; loading: boolean }) {
  const f = m?.backtest?.flag;
  const l2 = f?.levels?.flag2;
  const items = (m?.limitations ?? []).map((t) => t.replace(/;?\s*see codes_verified\.?/i, "; see “Homestead codes” below.").replace(/is reported above/i, "is on the evidence page"));
  return (
    <Panel id="limits" aria-labelledby="limits-h" className="scroll-mt-24 border-amber/25 bg-[linear-gradient(180deg,rgb(242_166_90/0.06),transparent_40%)] p-6 md:p-8">
      <div className="flex items-center gap-2 text-amber">
        <AlertTriangle aria-hidden className="size-4" />
        <Eyebrow className="text-amber">Read this first</Eyebrow>
      </div>
      <h2 id="limits-h" className="mt-2 text-[26px] font-semibold tracking-[-0.035em] text-ink">
        What Second Look can&apos;t tell you
      </h2>
      <p className="mt-3 max-w-[640px] text-[14.5px] leading-relaxed text-ink-2">It is a screen, not an appraisal and not legal or tax advice. These limits come straight from the data build and are the same ones the evidence page measures.</p>
      {loading ? (
        <div className="skeleton mt-6 h-48 rounded-[12px]" />
      ) : (
        <ol className="mt-6 grid gap-2.5 md:grid-cols-2">
          {f && (
            <Limit n={1} strong>
              The flag is a high-precision screen, not a net. When we say &ldquo;likely over-assessed&rdquo; we were right {pct(l2?.precision ?? f.precision, 0)} of the time on 2026 test sales, but we caught only {pct(l2?.recall ?? f.recall, 0)} of over-assessed homes. A home we don&apos;t flag may still be over-assessed.
            </Limit>
          )}
          {items.map((t, i) => (
            <Limit key={i} n={i + (f ? 2 : 1)}>
              {t}
            </Limit>
          ))}
        </ol>
      )}
    </Panel>
  );
}

function Limit({ n, children, strong }: { n: number; children: React.ReactNode; strong?: boolean }) {
  return (
    <li className={cn("flex gap-3 rounded-[12px] p-4 text-[13.5px] leading-relaxed ring-1", strong ? "bg-amber-soft text-ink ring-amber/25" : "bg-white/[0.02] text-ink-2 ring-white/[0.06]")}>
      <span className="tabular mt-px font-mono text-[11px] text-ink-3">{String(n).padStart(2, "0")}</span>
      <span>{children}</span>
    </li>
  );
}

/* ------------------------------------ sources ------------------------------------ */

function Sources({ m }: { m: Meta | null }) {
  return (
    <Section id="sources" eyebrow="Sources" title="Where every number comes from">
      <p className="max-w-[640px]">All public. The parcel file is the state&apos;s own open data with owner names already hidden; the rest are official documents, cited and linked, not redistributed.</p>
      <div className="mt-5 overflow-x-auto">
        <table className="w-full min-w-[560px] text-left text-[13px]">
          <caption className="sr-only">Data sources and their licences</caption>
          <thead>
            <tr className="border-b border-white/[0.07] text-[12px] text-ink-3">
              <th scope="col" className="py-2 pr-4 font-medium">
                Source
              </th>
              <th scope="col" className="py-2 font-medium">
                Licence / status
              </th>
            </tr>
          </thead>
          <tbody>
            {(m?.sources ?? []).map((s) => (
              <tr key={s.url} className="border-b border-white/[0.05] last:border-0">
                <td className="py-2.5 pr-4 text-ink">
                  <ExternalLink href={s.url}>{s.name}</ExternalLink>
                </td>
                <td className="py-2.5 text-ink-3">{s.license}</td>
              </tr>
            ))}
            <tr className="border-b border-white/[0.05] last:border-0">
              <td className="py-2.5 pr-4 text-ink">U.S. Census Bureau TIGER ZCTA and tract outlines; ACS 2020–2024 5-year tables B19013, B03002</td>
              <td className="py-2.5 text-ink-3">Public domain</td>
            </tr>
          </tbody>
        </table>
      </div>
      {m?.vintage && <p className="mt-4 text-[12.5px] text-ink-3">Vintage: {m.vintage}. Built {m.generated_at ? longDate(m.generated_at.slice(0, 10)) : ""}.</p>}
    </Section>
  );
}

/* ------------------------------------ pipeline ----------------------------------- */

function Pipeline({ m }: { m: Meta | null }) {
  const b = m?.backtest;
  const steps: [string, React.ReactNode][] = [
    ["Pull", "Download Prince George's parcels from Maryland Open Data. The pull never requests grantor names, legal descriptions or mortgages."],
    ["Replicate", "Rebuild the state's published 2026 reassessment totals from the raw file. Nothing else runs unless they match within 0.5%."],
    ["Clean sales", "Keep private arm's-length residential sales of at least $50,000, one per home and date, and move prices to each home's valuation date with a quarterly repeat-sales index fitted without look-ahead."],
    [
      "Train",
      <>
        A gradient-boosted model learns market value from the home&apos;s size, land, age, location and type. It never sees the state&apos;s value or the sale date. Trained on {b?.train ? <>{b.train.label} (n = {int(b.train.n)})</> : <Pending />}.
      </>,
    ],
    ["Calibrate", <>Thresholds and the 80% range are set on a separate window: {b?.calibration ? <>{b.calibration.label} (n = {int(b.calibration.n)})</> : <Pending />}.</>],
    ["Test", <>Every headline figure is measured once on sales neither the model nor the settings saw: {b?.test ? <>{b.test.label} (n = {int(b.test.n)})</> : <Pending />}.</>],
    ["Ship", "Score every residential parcel, find time-adjusted comparable sales nearby, and write static per-zip files. This site only reads those files."],
  ];
  return (
    <Section id="pipeline" eyebrow="Pipeline" title="How it's built">
      <ol className="mt-1 grid gap-0">
        {steps.map(([k, v], i) => (
          <li key={k} className="relative grid grid-cols-[28px_minmax(0,1fr)] gap-3 pb-5 last:pb-0">
            {i < steps.length - 1 && <span aria-hidden className="absolute left-[13.5px] top-7 bottom-0 w-px bg-white/[0.08]" />}
            <span className="tabular grid size-7 place-items-center rounded-full bg-fill font-mono text-[11px] text-ink-2 ring-1 ring-white/10">{i + 1}</span>
            <div className="pt-0.5">
              <p className="text-[14px] font-medium text-ink">{k}</p>
              <p className="mt-0.5 text-[13.5px] text-ink-2">{v}</p>
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-5 text-[12.5px] text-ink-3">The full build is one command, seeded, about five minutes. Measured results are on the evidence page.</p>
    </Section>
  );
}

/* -------------------------------------- tests ------------------------------------ */

const PIPELINE_TESTS = [
  "The state's published totals are replicated within 0.5%",
  "No sale appears in two windows, and the windows are in date order",
  "No price, date or sale feature reaches the model; the price index has no look-ahead",
  "No owner or grantor field appears in any output",
  "A canary: an early pull that did contain personal names is scanned, and none of those names appears in any output",
  "No per-parcel homestead field is shipped",
  "Every shipped row matches its column list; comparable-sale indices are in range",
  "The point-cloud file size matches its header",
  "Ratio-study statistics match hand-computed examples",
  "The appeal rule quotes and the 2027-01-04 deadline match the saved state pages word for word",
];
const WEB_TESTS = [
  "Every numbered address in 20740 round-trips through the address parser and finds its own home",
  "Our tax arithmetic reproduces the pipeline's excess-tax figure within $2 for every flagged home in every zip",
  "Every zip file parses; the “try a real example” home is chosen by rule, is typical, and is stable",
  "Flags agree with the published thresholds for every home in 20740",
  "Split files keep every parcel and every comparable sale",
  "Browser smoke test: search a real address, open it, move the what-if slider, open the evidence and map pages, with zero console errors",
  "Automated accessibility scan (axe) on every route",
];

function Tests() {
  return (
    <Section id="tests" eyebrow="Tests" title="What's checked on every build">
      <div className="grid gap-6 md:grid-cols-2">
        <TestList title="Data pipeline" items={PIPELINE_TESTS} />
        <TestList title="This website" items={WEB_TESTS} />
      </div>
    </Section>
  );
}

function TestList({ title, items }: { title: string; items: string[] }) {
  return (
    <div>
      <p className="text-[13px] font-medium text-ink">{title}</p>
      <ul className="mt-2.5 space-y-2">
        {items.map((t) => (
          <li key={t} className="flex gap-2.5 text-[13px] leading-relaxed text-ink-2">
            <Check aria-hidden className="mt-[3px] size-3.5 shrink-0 text-ok" />
            {t}
          </li>
        ))}
      </ul>
    </div>
  );
}

/* ---------------------------------- homestead ------------------------------------ */

function HomesteadCodes({ m }: { m: Meta | null }) {
  const h = m?.homestead;
  const meanings = Object.entries(h?.code_meanings ?? {});
  return (
    <Section id="homestead" eyebrow="Homestead" title="How we read the homestead codes">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="outline" className="border-amber/40 text-amber">
          {h?.codes_verified ? "Verified" : "Inferred from the state file; confirm on SDAT"}
        </Badge>
        <span className="text-[12.5px] text-ink-3">We show county and zip totals only. No single home&apos;s homestead status appears anywhere on this site.</span>
      </div>
      {h && (
        <p className="mt-4 max-w-[680px]">
          Of {int(h.owner_occupied)} owner-occupied homes, {int(h.no_application)} ({pct(h.share)}) have no homestead code on file, which we read as no application. The state does not publish what each code means, so the meanings below are inferred from how each code behaves in the data.
        </p>
      )}
      {meanings.length > 0 && (
        <dl className="mt-5 grid gap-2 md:grid-cols-2">
          {meanings.map(([code, text]) => (
            <div key={code} className="flex gap-3 rounded-[10px] bg-white/[0.02] p-3 ring-1 ring-white/[0.06]">
              <dt className="w-12 shrink-0 font-mono text-[12.5px] text-ink">{code}</dt>
              <dd className="text-[12.5px] leading-relaxed text-ink-2">{text.replace(/, dated None-None/, "")}</dd>
            </div>
          ))}
        </dl>
      )}
      {h?.verification_note && (
        <details className="mt-4 text-[12.5px] text-ink-3">
          <summary className="cursor-pointer text-ink-2 hover:text-ink">Where we looked for an official list</summary>
          <p className="mt-2 max-w-[720px] leading-relaxed">{h.verification_note}</p>
        </details>
      )}
    </Section>
  );
}

/* ------------------------------------- appeal ------------------------------------ */

function Appeal({ m }: { m: Meta | null }) {
  const a = m?.tax?.appeal;
  return (
    <Section id="appeal" eyebrow="Appeal" title="Which appeal route applies">
      <p className="max-w-[680px]">The route depends on the year the state last valued the home, which is on every result page. Filing is free. Every rule below is quoted from the state&apos;s own page.</p>
      <div className="mt-5 grid gap-3">
        {(a?.routes ?? []).map((r) => (
          <article key={r.name} className="rounded-[12px] bg-white/[0.02] p-4 ring-1 ring-white/[0.06]">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h3 className="text-[15px] font-semibold text-ink">{r.name}</h3>
              <span className="tabular text-[12.5px] text-ink-2">{r.deadline ? <>Due {longDate(r.deadline)}</> : "Deadline on your notice"}</span>
            </div>
            <p className="mt-1 text-[13px] text-ink-3">For {r.who}</p>
            {r.deadline_rule && <blockquote className="mt-3 border-l-2 border-white/15 pl-3 text-[13px] italic text-ink-2">&ldquo;{r.deadline_rule}&rdquo;</blockquote>}
            <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-[12.5px]">
              {r.url && <ExternalLink href={r.url}>State page</ExternalLink>}
              {r.form_url && <ExternalLink href={r.form_url}>Form</ExternalLink>}
            </div>
          </article>
        ))}
      </div>
      {a?.as_of && <p className="mt-4 text-[12.5px] text-ink-3">Rules saved {longDate(a.as_of)}.</p>}
    </Section>
  );
}

/* ------------------------------------- privacy ----------------------------------- */

const PRIVACY: [string, string][] = [
  ["No owner names", "The state's open file already hides them, and our pull never asks for grantor names, legal descriptions or mortgages. A test fails the build if any personal name from an earlier pull shows up."],
  ["No per-home homestead status", "Whether a household claims the credit is sensitive. We publish county and zip totals only, and a test fails the build if a per-home field is shipped."],
  ["Your search stays in your browser", "Address matching runs on your device against static files. We don't send what you type to a server, store it, or log it."],
  ["No accounts, cookies or trackers", "There is no sign-in, no analytics script and no advertising. A result link contains only the zip and the state's public account number."],
  ["Search engines skip result pages", "Every home page is marked noindex, so a name-free address still doesn't become a search result."],
];

function Privacy() {
  return (
    <Section id="privacy" eyebrow="Privacy" title="Privacy choices">
      <ul className="grid gap-2.5 md:grid-cols-2">
        {PRIVACY.map(([k, v]) => (
          <li key={k} className="flex gap-3 rounded-[12px] bg-white/[0.02] p-4 ring-1 ring-white/[0.06]">
            <ShieldCheck aria-hidden className="mt-0.5 size-4 shrink-0 text-cool" />
            <div>
              <p className="text-[13.5px] font-medium text-ink">{k}</p>
              <p className="mt-0.5 text-[13px] leading-relaxed text-ink-2">{v}</p>
            </div>
          </li>
        ))}
      </ul>
    </Section>
  );
}

/* -------------------------------------- openai ----------------------------------- */

type ToolEntry = (typeof tools.tools)[number];
const FIELDS: [keyof ToolEntry, string][] = [
  ["prompt", "Prompt"],
  ["what_changed", "What it changed"],
  ["how_checked", "How we checked it"],
  ["limitation", "Limitation"],
];

function OpenAI() {
  return (
    <Section id="openai" eyebrow="Built with" title="Built with OpenAI tools">
      <p className="max-w-[680px]">Each tool had one job, and each job ends with a check we can show. Anything not yet recorded is marked pending rather than described in advance.</p>
      <div className="mt-5 grid gap-3">
        {tools.tools.map((t) => {
          const done = FIELDS.every(([k]) => String(t[k] ?? "").trim());
          return (
            <article key={t.id} className="rounded-[12px] bg-white/[0.02] p-4 ring-1 ring-white/[0.06]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="text-[15px] font-semibold text-ink">{t.tool}</h3>
                <Badge variant="outline" className={done ? "border-ok/40 text-ok" : "border-white/15 text-ink-3"}>
                  {done ? <Check aria-hidden className="size-3" /> : <CircleDashed aria-hidden className="size-3" />}
                  {done ? "Recorded" : "Pending"}
                </Badge>
              </div>
              <p className="mt-1 text-[13px] text-ink-2">{t.job}</p>
              <dl className="mt-3 grid gap-x-6 gap-y-2.5 md:grid-cols-2">
                {FIELDS.map(([k, label]) => {
                  const v = String(t[k] ?? "").trim();
                  return (
                    <div key={k}>
                      <dt className="text-[11.5px] text-ink-3">{label}</dt>
                      <dd className={cn("mt-0.5 text-[13px]", v ? "whitespace-pre-wrap text-ink-2" : "text-ink-3")}>{v || "pending"}</dd>
                    </div>
                  );
                })}
              </dl>
              {t.recording && (
                <p className="mt-3 text-[12.5px]">
                  <ExternalLink href={t.recording}>Watch the recording</ExternalLink>
                </p>
              )}
            </article>
          );
        })}
      </div>
    </Section>
  );
}
