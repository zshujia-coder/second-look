"use client";

import { ArrowLeft, Printer } from "lucide-react";
import Link from "next/link";
import { PacketGuide } from "@/components/guide/Journey";
import { Logo } from "@/components/site/chrome";
import { displayAddr } from "@/lib/address";
import { findRoute, routeKind, sdatIds } from "@/lib/appeal";
import { useMeta, useParcelShard } from "@/lib/data";
import { int, longDate, pct, shortDate, usd } from "@/lib/format";
import { km } from "@/lib/geo";
import { VERDICT, gapPct, verdictKey } from "@/lib/verdict";

/**
 * A one-to-two page, print-first summary to bring to an assessor or the Appeal Board. White on
 * screen too, so what you see is what prints. Every figure is from the data files; nothing is typed.
 */
export function PacketView({ zip, acct }: { zip: string; acct: string }) {
  const shard = useParcelShard(zip, acct);
  const meta = useMeta();
  if (shard.status !== "ready" || meta.status === "loading")
    return (
      <div role="status" className="mx-auto max-w-[820px] p-10 text-ink-3">
        {shard.status === "error" || shard.status === "building" ? "This home's data isn't available yet." : "Preparing your packet…"}
      </div>
    );
  const m = meta.status === "ready" ? meta.data : null;
  const p = shard.data.parcels.find((x) => x.acct === acct);
  if (!p) return <div className="mx-auto max-w-[820px] p-10 text-ink-3">No parcel {acct} in {zip}.</div>;
  const comps = p.comps.map((i) => shard.data.sales[i]).filter(Boolean);
  const ids = sdatIds(p.acct);
  const route = findRoute(m, routeKind(p));
  const g = gapPct(p);
  const bt = m?.backtest;
  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });

  return (
    <div className="min-h-dvh bg-page py-8 text-[#111214] print:bg-white print:py-0">
      {/* guide mount point (COORDINATION.md §8) */}
      <aside aria-label="What to do with this packet" className="no-print">
        <PacketGuide zip={zip} acct={acct} deadline={route?.deadline ? longDate(route.deadline) : null} />
      </aside>
      <nav aria-label="Packet actions" className="no-print mx-auto mb-5 flex max-w-[820px] items-center justify-between px-4">
        <Link href={`/home/${zip}/${acct}`} className="inline-flex items-center gap-1.5 text-[13.5px] text-[#444] hover:text-black">
          <ArrowLeft aria-hidden className="size-4" /> Back to the result
        </Link>
        <button type="button" onClick={() => window.print()} className="inline-flex h-10 items-center gap-2 rounded-lg bg-ink px-4 text-[14px] font-medium text-white shadow-card hover:bg-ink/85">
          <Printer aria-hidden className="size-4" /> Print or save as PDF
        </button>
      </nav>
      <main id="main" className="mx-auto max-w-[820px] bg-white px-10 py-10 text-[12.5px] leading-relaxed rounded-xl border border-line shadow-card print:max-w-none print:px-0 print:py-0 print:shadow-none">
        <header className="flex items-start justify-between gap-6 border-b border-[#dcdee1] pb-5">
          <div>
            <p className="text-[11px] font-medium text-[#555a61]">Assessment evidence summary · prepared {today}</p>
            <h1 className="mt-2 text-[26px] font-semibold leading-tight tracking-[-0.03em]">{displayAddr(p.addr)}</h1>
            <p className="mt-1 text-[#2e3135]">
              Prince George&apos;s County, MD {zip} · Account {p.acct}
              {ids ? ` (district ${ids.district}, account ${ids.account})` : ""}
            </p>
          </div>
          <span className="[&_.text-ink]:!text-[#111214]">
            <Logo />
          </span>
        </header>

        <section className="print-avoid-break mt-6">
          <h2 className="text-[14px] font-semibold text-[#111214]">1. Values at the state&apos;s valuation date ({longDate(p.val_date)})</h2>
          <table className="mt-2 w-full border-collapse">
            <tbody>
              {(
                [
                  ["State's full cash value (SDAT)", usd(p.assess_cur)],
                  ["Prior year assessment (phased in)", usd(p.assess_prior)],
                  ["Model estimate of market value", usd(p.model_value)],
                  [`Model ${bt?.interval?.nominal != null ? Math.round(bt.interval.nominal * 100) + "%" : ""} interval`, p.model_lo != null ? `${usd(p.model_lo)} – ${usd(p.model_hi)}` : "not measured"],
                  ["State's value relative to estimate", g != null ? `${g >= 0 ? "+" : "−"}${Math.abs(g).toFixed(1)}%` : "not measured"],
                  ["Screen result", VERDICT[verdictKey(p.flag)].label],
                  ["Last arm's-length sale of this home", p.last_sale_price != null ? `${usd(p.last_sale_price)} on ${shortDate(p.last_sale_date)}` : "none on file"],
                ] as const
              ).map(([k, v]) => (
                <tr key={k} className="border-b border-[#eceef0]">
                  <td className="py-1.5 pr-4 text-[#2e3135]">{k}</td>
                  <td className="tabular py-1.5 text-right font-medium">{v}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-2 text-[#2e3135]">
            Property record: {[p.use, p.dwelling, p.grade ? `grade ${p.grade}` : null, p.year_built ? `built ${p.year_built}` : null, p.sqft ? `${int(p.sqft)} sq ft living area` : null, p.land_sqft ? `${int(p.land_sqft)} sq ft lot` : null].filter(Boolean).join(" · ")}.
          </p>
        </section>

        <section className="print-avoid-break mt-6">
          <h2 className="text-[14px] font-semibold text-[#111214]">2. Comparable arm&apos;s-length sales</h2>
          {comps.length ? (
            <table className="tabular mt-2 w-full border-collapse text-[11.5px]">
              <thead>
                <tr className="border-b border-[#c9ccd1] text-left text-[#555a61]">
                  <th className="py-1.5 pr-2 font-medium">#</th>
                  <th className="py-1.5 pr-2 font-medium">Address</th>
                  <th className="py-1.5 pr-2 font-medium">Sale date</th>
                  <th className="py-1.5 pr-2 text-right font-medium">Price</th>
                  <th className="py-1.5 pr-2 text-right font-medium">Time-adjusted</th>
                  <th className="py-1.5 pr-2 text-right font-medium">Sq ft</th>
                  <th className="py-1.5 pr-2 text-right font-medium">Built</th>
                  <th className="py-1.5 text-right font-medium">Distance</th>
                </tr>
              </thead>
              <tbody>
                {comps.map((s, i) => (
                  <tr key={i} className="border-b border-[#eceef0]">
                    <td className="py-1.5 pr-2">{i + 1}</td>
                    <td className="py-1.5 pr-2">{displayAddr(s.addr)}</td>
                    <td className="py-1.5 pr-2">{shortDate(s.date)}</td>
                    <td className="py-1.5 pr-2 text-right">{usd(s.price)}</td>
                    <td className="py-1.5 pr-2 text-right font-medium">{usd(s.time_adj_price)}</td>
                    <td className="py-1.5 pr-2 text-right">{int(s.sqft)}</td>
                    <td className="py-1.5 pr-2 text-right">{s.year_built ?? "—"}</td>
                    <td className="py-1.5 text-right">{p.lat != null && p.lon != null && s.lat != null && s.lon != null ? `${km(p.lat, p.lon, s.lat, s.lon).toFixed(2)} km` : "—"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <p className="mt-2">No comparable sale met the selection rules.</p>
          )}
          {m?.comps && (
            <p className="mt-2 text-[11px] text-[#555a61]">
              Selection: {m.comps.rule}; within {m.comps.max_km} km and {m.comps.window_months} months. Prices adjusted to {longDate(m.comps.time_adjusted_to)} with a county-wide repeat-sales index.
            </p>
          )}
        </section>

        <section className="print-avoid-break mt-6">
          <h2 className="text-[14px] font-semibold text-[#111214]">3. How the estimate was made and tested</h2>
          <p className="mt-2 text-[#2e3135]">
            A gradient-boosted model trained on {int(bt?.train?.n)} arm&apos;s-length residential sales ({bt?.train?.label ?? "train window"}) from Maryland SDAT open data, without using the state&apos;s own value as an input. On {int(bt?.test?.n)} later sales it had not seen ({bt?.test?.label ?? "test window"}),
            it valued {pct(bt?.model?.within10)} within 10% of the sale price, against {pct(bt?.baseline?.within10)} for the state&apos;s value scaled to the market. Its {bt?.interval?.nominal != null ? Math.round(bt.interval.nominal * 100) + "%" : ""} interval ({bt?.interval?.method ?? "split conformal"}) covered {pct(bt?.interval?.empirical_coverage)} of those sales.
          </p>
          <p className="mt-2 text-[#2e3135]">
            This summary is <strong>not an appraisal</strong>. The model has not inspected the property. Full method, tests and limitations: second-look evidence and method pages.
          </p>
        </section>

        <section className="print-avoid-break mt-6">
          <h2 className="text-[14px] font-semibold text-[#111214]">4. Appeal route</h2>
          <p className="mt-2 text-[#2e3135] [overflow-wrap:anywhere]">
            {route ? (
              <>
                <strong>{route.name}</strong>
                {route.deadline ? `, deadline ${longDate(route.deadline)}` : ""}. “{route.deadline_rule}” Source: {route.url}
                {route.form_url ? `. Form: ${route.form_url}` : ""}
              </>
            ) : (
              <>See {m?.tax?.appeal?.source_url ?? "SDAT's Assessment Appeal Process page"}.</>
            )}
          </p>
        </section>

        <footer className="mt-8 border-t border-[#dcdee1] pt-3 text-[10.5px] text-[#555a61]">
          Data: {m?.vintage ?? "SDAT open data"}. Generated by Second Look, an independent hackathon project, not affiliated with SDAT or Prince George&apos;s County. Not legal, tax or appraisal advice.
        </footer>
      </main>
    </div>
  );
}
