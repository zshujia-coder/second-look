"use client";

import { AlertTriangle, CheckCircle2, CircleDashed } from "lucide-react";
import { Bar, BarChart, CartesianGrid, ErrorBar, LabelList, Line, LineChart, ReferenceArea, ReferenceLine, XAxis, YAxis } from "recharts";
import { Eyebrow, ExternalLink, Panel } from "@/components/site/chrome";
import { AsciiCounty } from "@/components/site/county";
import { ChartContainer, ChartLegend, ChartLegendContent, ChartTooltip, ChartTooltipContent, type ChartConfig } from "@/components/ui/chart";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { useMeta } from "@/lib/data";
import { fixed, int, pct, pctRaw, usdCompact } from "@/lib/format";
import type { Meta, RatioStats } from "@/lib/types";
import { cn } from "@/lib/utils";
import { Term } from "@/components/guide/Term"; // guide mount point (COORDINATION.md §8)


/** Series colours on the light surface: brand blue = our model, amber = the state (the site's verdict colour). */
const OURS = "#2346d8";
const STATE = "#c2410c";
const AXIS = { stroke: "var(--color-line-2)", tick: { fill: "var(--color-ink-3)", fontSize: 11.5 }, tickLine: false, axisLine: false } as const;

export function EvidenceView() {
  const meta = useMeta();
  if (meta.status !== "ready")
    return (
      <div role="status" className="space-y-4">
        <div className="skeleton h-10 w-96" />
        <p className="text-[14px] text-ink-3">{meta.status === "building" ? "meta.json is still being built by the data pipeline. This page fills in when it lands." : meta.status === "error" ? meta.error : "Loading the evidence…"}</p>
      </div>
    );
  const m = meta.data;
  return (
    <div className="flex flex-col gap-6">
      <Intro m={m} />
      <Replication m={m} />
      <Backtest m={m} />
      <div className="grid gap-6 lg:grid-cols-2">
        <FlagPrecision m={m} />
        <Coverage m={m} />
      </div>
      <RatioStudy m={m} />
      <Deciles m={m} />
      <Equity m={m} />
    </div>
  );
}

/* ------------------------------ intro (ASCII accent) ------------------------------ */

function Intro({ m }: { m: Meta }) {
  const usdRows = (m.replication ?? []).filter((r) => r.unit === "USD" && r.diff_pct != null);
  const worst = usdRows.length ? Math.max(...usdRows.map((r) => Math.abs(r.diff_pct!))) : null;
  return (
    <section aria-labelledby="ev-intro" className="relative overflow-hidden rounded-2xl border border-line bg-raised shadow-card">
      <div className="grid items-center gap-6 p-6 md:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] md:p-10">
        <div>
          <Eyebrow>Replication first</Eyebrow>
          <h2 id="ev-intro" className="t-h2 mt-3 max-w-[34rem]">
            {worst != null ? `SDAT's own published totals, reproduced from the raw file to within ${worst.toFixed(2)}%.` : "Replication not measured yet."}
          </h2>
          <p className="t-body mt-4 max-w-[34rem]">
            If we couldn&apos;t rebuild the state&apos;s headline numbers from its own parcel file, nothing else here would deserve trust. So that came first, before any model.
          </p>
        </div>
        <figure aria-hidden>
          <div className="bg-dots grid h-[360px] place-items-center overflow-hidden rounded-xl border border-line">
            <AsciiCounty cols={32} size={8} className="text-ink-2" />
          </div>
          <figcaption className="t-meta mt-2">The county in characters: each zip drawn by its share of homes flagged.</figcaption>
        </figure>
      </div>
    </section>
  );
}

/* ------------------------------ shared figure ------------------------------ */

/** "FIG 3 · THE SCREEN" → a numbered tile + "The screen" (sentence case, no monospace, no caps). */
function FigLabel({ n }: { n: string }) {
  const m = n.match(/^FIG\s+(\d+)\s*·\s*(.*)$/i);
  const num = m?.[1] ?? null;
  const rest = (m?.[2] ?? n).toLowerCase().replace(/iaao/g, "IAAO").replace(/out-of-sample/g, "out-of-sample");
  const label = rest.charAt(0).toUpperCase() + rest.slice(1);
  return (
    <p className="t-label flex items-center gap-2">
      {num && <span className="tabular grid size-5 place-items-center rounded-md bg-brand-soft text-[11.5px] font-semibold text-brand">{num}</span>}
      <span>{label}</span>
    </p>
  );
}

function Figure({ id, n, title, shows, checked, children, className }: { id: string; n: string; title: string; shows: React.ReactNode; checked: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <Panel as="section" aria-labelledby={`${id}-t`} id={id} className={cn("scroll-mt-20 p-5 md:p-7", className)}>
      <FigLabel n={n} />
      <h2 id={`${id}-t`} className="t-h3 mt-3 text-[20px]">
        {title}
      </h2>
      <dl className="mt-3 grid gap-2 text-[13px] leading-relaxed md:grid-cols-2 md:gap-6">
        <div>
          <dt className="font-medium text-ink-2">What this shows</dt>
          <dd className="text-ink-3">{shows}</dd>
        </div>
        <div>
          <dt className="font-medium text-ink-2">How we checked it</dt>
          <dd className="text-ink-3">{checked}</dd>
        </div>
      </dl>
      <div className="mt-6">{children}</div>
    </Panel>
  );
}

function NumbersTable({ head, rows }: { head: string[]; rows: (string | number)[][] }) {
  return (
    <details className="mt-4 text-[12.5px] text-ink-3">
      <summary className="w-fit rounded text-ink-2 hover:text-ink">Show the numbers</summary>
      <div className="mt-2 overflow-x-auto">
        <Table className="text-[12.5px]">
          <TableHeader>
            <TableRow className="border-line hover:bg-transparent">
              {head.map((h) => (
                <TableHead key={h} className="h-8 px-2 text-ink-3">
                  {h}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r, i) => (
              <TableRow key={i} className="border-line">
                {r.map((c, j) => (
                  <TableCell key={j} className="tabular px-2 text-ink-2">
                    {c}
                  </TableCell>
                ))}
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </details>
  );
}

/* ------------------------------ 1. replication ------------------------------ */

function Replication({ m }: { m: Meta }) {
  const rows = m.replication ?? [];
  const fmt = (v: number | null, unit: string) => (v == null ? "not measured" : unit === "USD" ? usdCompact(v) : unit === "percent" ? `${v.toFixed(2)}%` : int(v));
  return (
    <Figure
      id="replication"
      n="FIG 1 · REPLICATION"
      title="Published by SDAT vs rebuilt by us"
      shows="Each headline figure in SDAT's 2026 reassessment report next to the same figure computed from the raw open-data parcel file."
      checked={m.replication_definition ?? "Each row is recomputed by a script from the downloaded file and compared with the page of the report it cites."}
    >
      <div className="overflow-x-auto">
        <Table className="min-w-[640px] text-[13px]">
          <TableHeader>
            <TableRow className="border-line hover:bg-transparent">
              <TableHead className="px-2 text-ink-3">Figure</TableHead>
              <TableHead className="px-2 text-right text-ink-3">Published</TableHead>
              <TableHead className="px-2 text-right text-ink-3">Ours</TableHead>
              <TableHead className="px-2 text-right text-ink-3">Difference</TableHead>
              <TableHead className="px-2 text-ink-3">Source</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map((r) => (
              <TableRow key={r.label} className="border-line">
                <TableCell className="px-2 text-ink">{r.label}</TableCell>
                <TableCell className="tabular px-2 text-right text-ink-2">{fmt(r.published, r.unit)}</TableCell>
                <TableCell className="tabular px-2 text-right text-ink-2">{fmt(r.ours, r.unit)}</TableCell>
                <TableCell className="px-2 text-right">
                  <span className="tabular rounded-md bg-cool-soft px-2 py-0.5 text-[12.5px] font-medium text-cool">
                    {pctRaw(r.diff_pct)}
                    {r.unit === "percent" ? " pt" : ""}
                  </span>
                </TableCell>
                <TableCell className="px-2 text-ink-3">
                  <ExternalLink href={r.source_url}>SDAT report{r.source_page ? `, ${r.source_page}` : ""}</ExternalLink>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Figure>
  );
}

/* ------------------------------ 2. backtest ------------------------------ */

function Backtest({ m }: { m: Meta }) {
  const b = m.backtest;
  if (!b?.model || !b.baseline) return null;
  const data = [
    { k: "Within ±10%", state: b.baseline.within10, ours: b.model.within10 },
    { k: "Within ±20%", state: b.baseline.within20 ?? null, ours: b.model.within20 ?? null },
  ].map((d) => ({ ...d, state: d.state != null ? +(d.state * 100).toFixed(1) : null, ours: d.ours != null ? +(d.ours * 100).toFixed(1) : null }));
  const config = { ours: { label: "Our model", color: OURS }, state: { label: "SDAT value × market factor", color: STATE } } satisfies ChartConfig;
  const pctErr = (x: number | null) => (x == null ? "not measured" : `${((Math.exp(x) - 1) * 100).toFixed(1)}%`);
  return (
    <Figure
      id="backtest"
      n="FIG 2 · OUT-OF-SAMPLE BACKTEST"
      title="Our estimate beats the state's value on sales neither had seen"
      shows={
        <>
          How close each estimate came to the actual price of {int(b.test?.n)} homes sold {b.test?.label?.replace(/^arm's-length residential sales /, "") ?? "in 2026"}. The state&apos;s value gets its best shot: it is scaled by one market factor fitted on the training sales.
        </>
      }
      checked={
        <>
          The model trained only on earlier sales ({b.train?.label ?? "train window"}, n = {int(b.train?.n)}), never on the test window, and does not use the state&apos;s value as an input. Thresholds and settings were chosen on a separate calibration window ({b.calibration?.label ?? "held out"}, n = {int(b.calibration?.n)}).
          {b.spatial_block && <> A spatial block cross-validation ({b.spatial_block.cell_size}) gives within-10% of {pct(b.spatial_block.spatial_block_kfold.within10)} on neighbourhoods the model never saw.</>}
        </>
      }
    >
      <div className="grid gap-6 lg:grid-cols-[minmax(0,7fr)_minmax(0,5fr)]">
        <ChartContainer config={config} className="aspect-auto h-[280px] w-full" role="img" aria-label={`Share of 2026 sales valued within 10%: our model ${pct(b.model.within10)}, state ${pct(b.baseline.within10)}.`}>
          <BarChart data={data} margin={{ top: 22, right: 8, left: -12, bottom: 0 }} barGap={4} barCategoryGap="28%">
            <CartesianGrid vertical={false} stroke="var(--color-line)" />
            <XAxis dataKey="k" {...AXIS} />
            <YAxis domain={[0, 100]} unit="%" {...AXIS} width={48} />
            <ChartTooltip cursor={{ fill: "rgb(15 16 20 / 0.04)" }} content={<ChartTooltipContent formatter={(v, name) => [`${v}%`, config[name as keyof typeof config]?.label ?? name]} />} />
            <ChartLegend content={<ChartLegendContent />} />
            <Bar dataKey="state" fill="var(--color-state)" radius={[4, 4, 0, 0]}>
              <LabelList dataKey="state" position="top" formatter={(v: unknown) => `${Number(v).toFixed(1)}%`} className="fill-ink-2 text-[11.5px]" />
            </Bar>
            <Bar dataKey="ours" fill="var(--color-ours)" radius={[4, 4, 0, 0]}>
              <LabelList dataKey="ours" position="top" formatter={(v: unknown) => `${Number(v).toFixed(1)}%`} className="fill-ink text-[11.5px] font-medium" />
            </Bar>
          </BarChart>
        </ChartContainer>
        <div className="grid content-start gap-3">
          <p className="text-[12.5px] text-ink-3">Typical miss (median absolute error)</p>
          {(
            [
              ["Our model", b.model.mdae_log, OURS],
              ["SDAT × market factor", b.baseline.mdae_log, STATE],
            ] as const
          ).map(([label, v, c]) => (
            <div key={label} className="rounded-[12px] bg-fill p-4 ring-1 ring-line">
              <div className="flex items-center justify-between text-[12.5px] text-ink-2">
                <span className="inline-flex items-center gap-2">
                  <span aria-hidden className="size-2.5 rounded-sm" style={{ background: c }} /> {label}
                </span>
                <span className="t-meta tabular">log {fixed(v, 3)}</span>
              </div>
              <p className="tabular mt-1 text-[28px] font-semibold tracking-[-0.03em] text-ink">±{pctErr(v)}</p>
            </div>
          ))}
          <p className="text-[12px] leading-relaxed text-ink-3">The log error converts to a percentage miss; half the test sales were valued closer than this.</p>
        </div>
      </div>
      <NumbersTable
        head={["Estimate", "Median |log error|", "Within ±10%", "Within ±20%"]}
        rows={[b.model, b.baseline, ...(b.model_with_sdat_feature ? [b.model_with_sdat_feature] : [])].map((x) => [x.name, fixed(x.mdae_log, 4), pct(x.within10), pct(x.within20)])}
      />
    </Figure>
  );
}

/* ------------------------------ 3. flag precision ------------------------------ */

function FlagPrecision({ m }: { m: Meta }) {
  const f = m.backtest?.flag;
  if (!f) return null;
  const l2 = f.levels?.flag2;
  const l1 = f.levels?.flag1_or_higher;
  const data = [
    { k: "All homes (base rate)", v: f.base_rate, fill: "var(--color-ink-3)" },
    { k: "“Worth a look” or higher", v: l1?.precision ?? null, fill: "#e08752" },
    { k: "“Likely over-assessed”", v: l2?.precision ?? f.precision, fill: STATE },
  ].map((d) => ({ ...d, v: d.v != null ? +(d.v * 100).toFixed(1) : null }));
  const config = { v: { label: "Assessed above sale price" } } satisfies ChartConfig;
  return (
    <Figure
      id="flag"
      n="FIG 3 · THE SCREEN"
      title="When we flag a home, we're usually right"
      shows={
        <>
          Of the 2026 test sales we flagged &ldquo;likely over-assessed&rdquo;, {pct(l2?.precision ?? f.precision)} really were valued by the state above their sale price, against {pct(f.base_rate)} of all homes. <span className="text-ink-2">But it is a high-precision screen, not a net: it caught only {pct(l2?.recall ?? f.recall, 0)} of the over-assessed homes. Most over-assessed homes are not flagged.</span>
        </>
      }
      checked={<>Thresholds were fixed on the 2025-H2 calibration sales before the 2026 test sales were scored. {f.rule.split(". ")[0]}.</>}
    >
      <ChartContainer config={config} className="aspect-auto h-[240px] w-full" role="img" aria-label={`Precision: base rate ${pct(f.base_rate)}, worth a look or higher ${pct(l1?.precision)}, likely over-assessed ${pct(l2?.precision)}.`}>
        <BarChart data={data} layout="vertical" margin={{ top: 4, right: 48, left: 8, bottom: 4 }} barCategoryGap="30%">
          <CartesianGrid horizontal={false} stroke="var(--color-line)" />
          <XAxis type="number" domain={[0, 100]} unit="%" {...AXIS} />
          <YAxis type="category" dataKey="k" width={150} {...AXIS} />
          <ChartTooltip cursor={{ fill: "rgb(15 16 20 / 0.04)" }} content={<ChartTooltipContent hideIndicator formatter={(v) => [`${v}% assessed above their sale price`, ""]} />} />
          <Bar dataKey="v" radius={[0, 4, 4, 0]} isAnimationActive={false}>
            <LabelList dataKey="v" position="right" formatter={(v: unknown) => `${Number(v).toFixed(1)}%`} className="fill-ink text-[12px] font-medium" />
          </Bar>
        </BarChart>
      </ChartContainer>
      <dl className="mt-4 grid grid-cols-3 gap-2 text-[12px]">
        {(
          [
            ["Flagged (likely over)", int(l2?.n_flagged ?? f.n_flagged)],
            ["Recall", pct(l2?.recall ?? f.recall)],
            ["Share flagged", pct(l2?.share_flagged)],
          ] as const
        ).map(([k, v]) => (
          <div key={k} className="rounded-[10px] bg-fill p-2.5 ring-1 ring-line">
            <dt className="text-ink-3">{k}</dt>
            <dd className="tabular mt-0.5 text-[16px] font-semibold text-ink">{v}</dd>
          </div>
        ))}
      </dl>
    </Figure>
  );
}

/* ------------------------------ 4. coverage ------------------------------ */

function Coverage({ m }: { m: Meta }) {
  const iv = m.backtest?.interval;
  if (!iv) return null;
  const rows = [
    ["Promised (nominal)", iv.nominal, "bg-ink-3"],
    ["Measured on 2026 sales", iv.empirical_coverage, "bg-brand"],
  ] as const;
  return (
    <Figure
      id="interval"
      n="FIG 4 · THE RANGE"
      title={`The ${pct(iv.nominal, 0)} range holds up`}
      shows={<>Every estimate comes with a range meant to contain the true price {pct(iv.nominal, 0)} of the time. On the 2026 test sales it contained {pct(iv.empirical_coverage)} of them, slightly cautious, which is the safe direction.</>}
      checked={<>Method: {iv.method}. The range width was set on the calibration window only. Coverage is averaged over all homes; it is not a guarantee for each single home.</>}
    >
      <div className="space-y-4" role="img" aria-label={`Nominal ${pct(iv.nominal)}, measured ${pct(iv.empirical_coverage)}.`}>
        {rows.map(([label, v, c]) => (
          <div key={label}>
            <div className="flex justify-between text-[12.5px]">
              <span className="text-ink-2">{label}</span>
              <span className="tabular font-medium text-ink">{pct(v)}</span>
            </div>
            <div className="mt-1.5 h-3 overflow-hidden rounded-full bg-fill">
              <div className={cn("h-full rounded-full", c)} style={{ width: `${(v ?? 0) * 100}%` }} />
            </div>
          </div>
        ))}
      </div>
    </Figure>
  );
}

/* ------------------------------ 5. ratio study ------------------------------ */

function RatioStudy({ m }: { m: Meta }) {
  const rs = m.ratio_study;
  if (!rs?.in_sample || !rs.out_of_sample) return null;
  const t = rs.iaao_targets;
  const codFloor = (t as { cod_range_residential?: [number, number] } | null)?.cod_range_residential?.[0] ?? null;
  const cols: [string, RatioStats][] = [
    ["Sales the assessor could see", rs.in_sample],
    ["Later sales it couldn't", rs.out_of_sample],
  ];
  const within = (v: number | null, r: [number, number] | null | undefined) => (v == null || !r ? null : v >= r[0] && v <= r[1]);
  const statRows: { k: string; tip: string; get: (s: RatioStats) => string; ok: (s: RatioStats) => boolean | null; target: string }[] = [
    { k: "Median ratio", tip: "state value ÷ sale price", get: (s) => fixed(s.median_ratio, 3), ok: (s) => within(s.median_ratio, t?.median_ratio_range), target: t?.median_ratio_range ? `${t.median_ratio_range[0]}–${t.median_ratio_range[1]}` : "—" },
    {
      k: "COD",
      tip: "how uneven assessments are",
      get: (s) => fixed(s.cod, 1),
      ok: (s) => (s.cod == null ? null : s.cod <= (t?.cod_max ?? Infinity) && (codFloor == null || s.cod >= codFloor)),
      target: codFloor != null ? `${codFloor}–${t?.cod_max}` : `≤ ${t?.cod_max ?? "—"}`,
    },
    { k: "PRD", tip: "price-related differential", get: (s) => fixed(s.prd, 3), ok: (s) => within(s.prd, t?.prd_range), target: t?.prd_range ? `${t.prd_range[0]}–${t.prd_range[1]}` : "—" },
    {
      k: "PRB",
      tip: "price-related bias, 95% CI",
      get: (s) => `${s.prb != null ? (s.prb > 0 ? "+" : "") + s.prb.toFixed(3) : "—"}${s.prb_ci95 ? ` [${s.prb_ci95[0].toFixed(3)}, ${s.prb_ci95[1].toFixed(3)}]` : ""}`,
      ok: (s) => within(s.prb, t?.prb_range),
      target: t?.prb_range ? `${t.prb_range[0]} to +${t.prb_range[1]}` : "—",
    },
  ];
  return (
    <Figure
      id="ratio"
      n="FIG 5 · IAAO RATIO STUDY"
      title="Uniform overall, and a sign of sales chasing"
      shows={
        <>
          The International Association of Assessing Officers&apos; standard tests of the state&apos;s 2026 values. On sales the assessor could see, the <Term k="cod">COD</Term> is {fixed(rs.in_sample.cod, 1)}: <span className="text-ink-2">below IAAO&apos;s floor of {codFloor ?? 5}, which IAAO treats as a warning sign that sold homes were reappraised selectively.</span> On later sales it couldn&apos;t see, COD rises to {fixed(rs.out_of_sample.cod, 1)}. The homes that didn&apos;t sell are where a second look matters.
        </>
      }
      checked={<>Textbook IAAO formulas with the 3×IQR outlier trim, sale prices moved to the valuation date. PRB uses a bootstrap 95% interval. {t?.source_url && <ExternalLink href={t.source_url}>IAAO Standard on Ratio Studies{t.source_pages ? ` (${t.source_pages.split(":")[0]})` : ""}</ExternalLink>}</>}
    >
      <div className="overflow-x-auto">
        <Table className="min-w-[640px] text-[13px]">
          <TableHeader>
            <TableRow className="border-line hover:bg-transparent">
              <TableHead className="px-2 text-ink-3">Statistic</TableHead>
              {cols.map(([h, s]) => (
                <TableHead key={h} className="px-2 text-right text-ink-3">
                  {h}
                  <span className="block font-normal text-[11px]">n = {int(s.n)}</span>
                </TableHead>
              ))}
              <TableHead className="px-2 text-right text-ink-3">IAAO target</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {statRows.map((r) => (
              <TableRow key={r.k} className="border-line">
                <TableCell className="px-2">
                  <span className="text-ink">{r.k}</span> <span className="text-[11.5px] text-ink-3">{r.tip}</span>
                </TableCell>
                {cols.map(([h, s]) => {
                  const ok = r.ok(s);
                  return (
                    <TableCell key={h} className="tabular px-2 text-right">
                      <span className={cn("inline-flex items-center gap-1.5", ok === false ? "text-amber-2" : "text-ink-2")}>
                        {ok === true ? <CheckCircle2 aria-label="meets target" className="size-3.5 text-ok" /> : ok === false ? <AlertTriangle aria-label="outside target" className="size-3.5" /> : <CircleDashed aria-label="no target" className="size-3.5 text-ink-3" />}
                        {r.get(s)}
                      </span>
                    </TableCell>
                  );
                })}
                <TableCell className="tabular px-2 text-right text-ink-3">{r.target}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </Figure>
  );
}

/* ------------------------------ 6. deciles ------------------------------ */

function Deciles({ m }: { m: Meta }) {
  const rs = m.ratio_study;
  const byPrice = rs?.by_decile ?? [];
  const byProxy = rs?.by_decile_proxy ?? [];
  if (!byPrice.length && !byProxy.length) return null;
  const data = Array.from({ length: Math.max(byPrice.length, byProxy.length) }, (_, i) => ({
    d: `D${i + 1}`,
    proxy: byProxy[i]?.median_ratio != null ? +byProxy[i].median_ratio!.toFixed(3) : null,
    price: byPrice[i]?.median_ratio != null ? +byPrice[i].median_ratio!.toFixed(3) : null,
  }));
  const config = { proxy: { label: "Sorted by market-value proxy (IAAO)", color: OURS }, price: { label: "Sorted by sale price (biased)", color: STATE } } satisfies ChartConfig;
  const prb = rs?.out_of_sample;
  const mr = rs?.iaao_targets?.median_ratio_range;
  return (
    <Figure
      id="deciles"
      n="FIG 6 · BY PRICE"
      title="No significant regressivity found"
      shows={
        <>
          Median assessment ratio across ten price bands, on the 2026 out-of-sample sales. Sorted the way IAAO recommends, the line is flat: cheaper homes are not assessed at a higher share of their value than expensive ones. PRB is {prb?.prb != null ? `${prb.prb > 0 ? "+" : ""}${prb.prb.toFixed(3)}` : "not measured"}
          {prb?.prb_ci95 ? ` [${prb.prb_ci95[0].toFixed(3)}, ${prb.prb_ci95[1].toFixed(3)}]` : ""}, inside the ±0.05 standard and, if anything, mildly progressive.
        </>
      }
      checked={<>{rs?.by_decile_note ?? "Deciles of sale price vs a market-value proxy."} We show both so you can see the artefact.</>}
    >
      <ChartContainer config={config} className="aspect-auto h-[280px] w-full" role="img" aria-label="Median ratio by price decile, two sort orders, both near 0.95 with no downward trend.">
        <LineChart data={data} margin={{ top: 10, right: 12, left: -6, bottom: 0 }}>
          <CartesianGrid vertical={false} stroke="var(--color-line)" />
          {mr && <ReferenceArea y1={mr[0]} y2={mr[1]} fill="rgb(12 116 105 / 0.07)" />}
          <ReferenceLine y={1} stroke="var(--color-ink-3)" strokeDasharray="3 4" />
          <XAxis dataKey="d" {...AXIS} />
          <YAxis domain={[0.85, 1.05]} tickFormatter={(v: number) => v.toFixed(2)} {...AXIS} width={48} />
          <ChartTooltip content={<ChartTooltipContent />} />
          <ChartLegend content={<ChartLegendContent />} />
          <Line dataKey="price" stroke="var(--color-price)" strokeWidth={2} strokeDasharray="5 4" dot={{ r: 3.5, strokeWidth: 0, fill: "var(--color-price)" }} />
          <Line dataKey="proxy" stroke="var(--color-proxy)" strokeWidth={2} dot={{ r: 4, strokeWidth: 2, stroke: "var(--color-raised)", fill: "var(--color-proxy)" }} />
        </LineChart>
      </ChartContainer>
      <p className="mt-2 text-[11.5px] text-ink-3">Green band: IAAO&apos;s acceptable median ratio{mr ? ` (${mr[0]}–${mr[1]})` : ""}. Dashed line: a ratio of 1.</p>
      <NumbersTable head={["Decile", "Proxy sort", "Sale-price sort"]} rows={data.map((d) => [d.d, d.proxy ?? "—", d.price ?? "—"])} />
    </Figure>
  );
}

/* ------------------------------ 7. equity ------------------------------ */

interface EquityQ {
  quintile: number;
  var_lo: number;
  var_hi: number;
  n_sales: number;
  n_tracts: number;
  median_ratio: number;
  ci95: [number, number];
}
interface EquityBy {
  variable: string;
  quintiles: EquityQ[];
  top_minus_bottom: number;
  top_minus_bottom_ci95: [number, number];
}
interface Equity {
  question: string;
  unit: string;
  n_sales: number;
  n_tracts: number;
  acs: string;
  ci_method: string;
  by: EquityBy[];
  within_price_band?: { variable: string; bands: Record<string, { top_minus_bottom: number; ci95: [number, number]; n_sales: number }>; note: string };
  caveat: string;
  reference: string;
  reference_url: string;
}

const VAR_LABEL: Record<string, string> = { share_black: "Share of residents who are Black", income: "Median household income", share_hispanic: "Share of residents who are Hispanic" };

function Equity({ m }: { m: Meta }) {
  const e = m.equity as Equity | null;
  if (!e?.by?.length)
    return (
      <Panel className="p-6">
        <FigLabel n="FIG 7 · EQUITY" />
        <p className="mt-3 text-[14px] text-ink-3">The neighbourhood equity analysis is not measured in this data release.</p>
      </Panel>
    );
  return (
    <Figure
      id="equity"
      n="FIG 7 · EQUITY · DESCRIPTIVE, NOT CAUSAL"
      title="Assessment ratios across neighbourhoods"
      shows={<>{e.question} Median ratio by census-tract quintile, with 95% intervals. A gap counts only when its interval excludes zero. {e.caveat}</>}
      checked={
        <>
          {int(e.n_sales)} sales in {int(e.n_tracts)} tracts; {e.acs}; {e.ci_method}. Following{" "}
          <ExternalLink href={e.reference_url}>{e.reference.split(".")[0]} (2022)</ExternalLink>. We do not reproduce that paper&apos;s national pattern in Prince George&apos;s County, and claim no cause.
        </>
      }
    >
      <ul className="mb-5 grid gap-1.5 text-[13px] text-ink-2">
        {e.by.map((b) => {
          const sig = b.top_minus_bottom_ci95[0] > 0 || b.top_minus_bottom_ci95[1] < 0;
          return (
            <li key={b.variable} className="tabular">
              <span className="text-ink">{VAR_LABEL[b.variable] ?? b.variable}</span>, top − bottom quintile: {b.top_minus_bottom > 0 ? "+" : "−"}
              {Math.abs(b.top_minus_bottom).toFixed(3)} [{b.top_minus_bottom_ci95[0].toFixed(3)}, {b.top_minus_bottom_ci95[1].toFixed(3)}]{" "}
              <span className={sig ? "text-flare" : "text-ink-3"}>{sig ? "significant" : "not significant"}</span>
            </li>
          );
        })}
      </ul>
      <div className="grid gap-5 lg:grid-cols-3">
        {e.by.map((b) => {
          const sig = b.top_minus_bottom_ci95[0] > 0 || b.top_minus_bottom_ci95[1] < 0;
          const data = b.quintiles.map((q) => ({ q: `Q${q.quintile}`, v: +q.median_ratio.toFixed(3), err: [+(q.median_ratio - q.ci95[0]).toFixed(4), +(q.ci95[1] - q.median_ratio).toFixed(4)] as [number, number], n: q.n_sales }));
          const config = { v: { label: "Median ratio", color: OURS } } satisfies ChartConfig;
          return (
            <div key={b.variable} className="rounded-[12px] bg-fill p-4 ring-1 ring-line">
              <p className="text-[13.5px] font-medium text-ink">{VAR_LABEL[b.variable] ?? b.variable}</p>
              <p className="mt-0.5 text-[11.5px] text-ink-3">Q1 lowest → Q5 highest tract quintile</p>
              <ChartContainer config={config} className="mt-3 aspect-auto h-[170px] w-full" role="img" aria-label={`${VAR_LABEL[b.variable]}: top minus bottom ${b.top_minus_bottom.toFixed(3)}, ${sig ? "significant" : "not significant"}.`}>
                <LineChart data={data} margin={{ top: 8, right: 8, left: 0, bottom: 0 }}>
                  <CartesianGrid vertical={false} stroke="var(--color-line)" />
                  <XAxis dataKey="q" {...AXIS} padding={{ left: 14, right: 14 }} />
                  <YAxis domain={[0.85, 1]} tickFormatter={(v: number) => v.toFixed(2)} {...AXIS} width={44} />
                  <ChartTooltip cursor={{ fill: "rgb(15 16 20 / 0.04)" }} content={<ChartTooltipContent hideIndicator formatter={(v, _n, item) => [`${v} (n = ${item.payload.n.toLocaleString()} sales)`, "Median ratio"]} />} />
                  <Line dataKey="v" stroke="none" isAnimationActive={false} dot={{ r: 4.5, fill: "var(--color-v)", stroke: "#ffffff", strokeWidth: 2 }} activeDot={{ r: 5.5 }}>
                    <ErrorBar dataKey="err" width={4} strokeWidth={1.5} stroke="var(--color-ink-2)" />
                  </Line>
                </LineChart>
              </ChartContainer>
              <p className="mt-3 flex flex-wrap items-center gap-2 text-[12px]">
                <span className="tabular text-ink-2">
                  Q5 − Q1: {b.top_minus_bottom > 0 ? "+" : ""}
                  {b.top_minus_bottom.toFixed(3)} [{b.top_minus_bottom_ci95[0].toFixed(3)}, {b.top_minus_bottom_ci95[1].toFixed(3)}]
                </span>
                <span className={cn("rounded-full px-2 py-0.5 text-[11px] ring-1", sig ? "bg-flare-soft text-flare ring-flare/25" : "bg-fill text-ink-2 ring-line-2")}>{sig ? "significant · interval excludes 0" : "not significant · interval includes 0"}</span>
              </p>
            </div>
          );
        })}
      </div>
      {e.within_price_band && (
        <p className="mt-5 text-[12.5px] leading-relaxed text-ink-3">
          Within sale-price terciles, the {VAR_LABEL[e.within_price_band.variable]?.toLowerCase() ?? e.within_price_band.variable} gap changes sign:{" "}
          {Object.entries(e.within_price_band.bands)
            .map(([k, v]) => `${k} ${v.top_minus_bottom > 0 ? "+" : ""}${v.top_minus_bottom.toFixed(3)} [${v.ci95[0].toFixed(3)}, ${v.ci95[1].toFixed(3)}]`)
            .join(" · ")}
          . A pattern that flips with price is not evidence of a single neighbourhood bias.
        </p>
      )}
    </Figure>
  );
}
