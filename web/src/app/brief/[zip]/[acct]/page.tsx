import { notFound, redirect } from "next/navigation";
import type { Metadata } from "next";
import Link from "next/link";
import PrintButton from "@/components/PrintButton";
import ValueLine from "@/components/ValueLine";
import { compCheck } from "@/lib/comps";
import { titleAddr } from "@/lib/parcel";
import { formatDeadline } from "@/lib/routes";
import { getEvidence, getScenario } from "@/lib/server/api";
import { readInitial } from "@/lib/server/params";
import { zipOfAcct } from "@/lib/server/store";

type Props = { params: Promise<{ zip: string; acct: string }>; searchParams: Promise<Record<string, string | string[] | undefined>> };
const $ = (n: number | null | undefined) => (n == null ? "not recorded" : "$" + Math.round(n).toLocaleString("en-US"));
const d = (s: string) => new Date(s + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { zip, acct } = await params;
  const r = /^\d{11}$/.test(acct) ? getEvidence(acct, zip, {}) : null;
  return { title: r && r.ok ? `Second Look brief, ${titleAddr(r.parcel.addr)}` : "Second Look brief" };
}

export default async function Brief({ params, searchParams }: Props) {
  const { zip, acct } = await params;
  const init = readInitial(await searchParams);
  const r = /^\d{11}$/.test(acct) ? getEvidence(acct, zip, { notice_date: init.notice, purchase_date: init.purchase }) : null;
  if (!r || !r.ok) {
    // right account, wrong ZIP in the link: same behavior as the result page
    const z = /^\d{11}$/.test(acct) ? zipOfAcct(acct) : null;
    if (z && z !== zip) {
      const sp = new URLSearchParams(Object.entries(await searchParams).flatMap(([k, v]) => (typeof v === "string" ? [[k, v]] : []))).toString();
      redirect(`/brief/${z}/${acct}${sp ? "?" + sp : ""}`);
    }
    notFound();
  }

  const p = r.parcel;
  const v = r.valuation;
  const ex = new Set(init.excl);
  const check = compCheck(p, r.comps, ex, init.tight);
  const off = new Set(check.excluded);
  const scen = init.sqft && v ? getScenario(acct, init.sqft) : null;
  const primary = r.routes.steps.find((s) => s.id === r.routes.primary) ?? r.routes.steps[0];
  const back = `/home/${zip}/${acct}${Object.keys(await searchParams).length ? "?" + new URLSearchParams(Object.entries(await searchParams).flatMap(([k, val]) => (typeof val === "string" ? [[k, val]] : []))).toString() : ""}`;
  return (
    <div className="brief-sheet">
    <div className="brief paper">
      <div className="noprint actions">
        <PrintButton />
        <Link className="btn secondary" href={back}>Back to my results</Link>
        <Link className="btn secondary" href="/">Check another home</Link>
      </div>
      <p className="label">Second Look brief, prepared {d(r.routes.as_of)}</p>
      <h1>{titleAddr(p.addr)}</h1>
      <p>
        {p.city ? p.city.toLowerCase().replace(/\b\w/g, (m) => m.toUpperCase()) : ""}, MD {p.zip}. SDAT account <span className="ink">{p.acct}</span> (district{" "}
        {p.acct.slice(2, 4)}, account {p.acct.slice(4)}).
      </p>

      <p className="brief-next">
        <span className="label">Next official step</span>
        <br />
        <b>{primary.name}</b>:{" "}
        {primary.status === "closed" ? "closed" : primary.deadline ? <b className="ink">{formatDeadline(primary.deadline)}</b> : primary.deadline_label}
        {primary.days_left != null && primary.days_left >= 0 ? ` (${primary.days_left} days from ${d(r.routes.as_of)})` : ""}. Details in part{" "}
        {scen && scen.ok ? "5" : "4"}.
      </p>

      <h2>1. Facts on the SDAT record</h2>
      <p>
        {p.use}; built {p.year_built ?? "n/a"}; living area {p.sqft?.toLocaleString() ?? "n/a"} sq ft; land {p.land_sqft?.toLocaleString() ?? "n/a"} sq ft.
        State full cash value <b className="ink">{$(p.assess_cur)}</b>
        {p.val_date ? ` as of ${d(p.val_date)}` : ""}. Last tax year&rsquo;s phased-in assessment {$(p.assess_prior)}.
      </p>

      {v && (
        <>
          <h2>2. Independent estimate</h2>
          <p>
            Second Look&rsquo;s model estimate is <b className="ink">{$(v.model_value)}</b>, 80% range {$(v.model_lo)} to {$(v.model_hi)}, at the same date. {r.verdict.plain}
            {(ex.size > 0 || init.tight) && r.comps.length > 0
              ? ` That paragraph uses all ${r.comps.length} sales; part 3 shows the sales kept for this brief.`
              : ""}
          </p>
          <ValueLine
            state={v.state_full_cash_value}
            model={v.model_value}
            lo={v.model_lo}
            hi={v.model_hi}
            valDate={v.val_date}
            level={r.verdict.level}
            comps={r.comps}
            excluded={off}
            scenario={scen && scen.ok ? { value: scen.scenario.model_value, lo: scen.scenario.model_lo, hi: scen.scenario.model_hi, sqft: scen.scenario.living_area_sqft } : null}
            compact={false}
          />
        </>
      )}

      {r.comps.length > 0 && v && (
        <>
          <h2>3. Comparable sales</h2>
          {off.size > 0 && (
            <p>
              {[
                [...off].filter((l) => ex.has(l)).length ? `Left out by you: ${[...off].filter((l) => ex.has(l)).join(", ")}.` : "",
                [...off].filter((l) => !ex.has(l)).length ? `Outside the 15% size match: ${[...off].filter((l) => !ex.has(l)).join(", ")}.` : "",
              ]
                .filter(Boolean)
                .join(" ")}
            </p>
          )}
          <table className="data">
            <thead>
              <tr>
                <th></th>
                <th>Address</th>
                <th>Sold</th>
                <th className="num">Price paid</th>
                <th className="num">At {d(v.val_date)}</th>
                <th className="num">Living area</th>
                <th className="num">Distance</th>
              </tr>
            </thead>
            <tbody>
              {r.comps.map((c) => (
                <tr key={c.letter} style={off.has(c.letter) ? { color: "var(--fg-3)", textDecoration: "line-through" } : undefined}>
                  <td>
                    {c.letter}
                    {off.has(c.letter) && <span className="visually-hidden"> (left out)</span>}
                  </td>
                  <td className="ink">{titleAddr(c.addr)}</td>
                  <td>{d(c.sale_date)}</td>
                  <td className="num">{$(c.sale_price)}</td>
                  <td className="num">{$(c.price_at_val_date)}</td>
                  <td className="num">{c.sqft?.toLocaleString() ?? "n/a"}</td>
                  <td className="num">{c.distance_km / 1.609344 < 0.05 ? "under 0.1" : (c.distance_km / 1.609344).toFixed(1)} mi</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p style={{ marginTop: 8 }}>
            Comparable-sales check: median of the {check.n} sale{check.n === 1 ? "" : "s"} kept{init.tight ? " (within 15% of this home's size)" : ""} ={" "}
            <b className="ink">{check.median_price_at_val_date != null ? $(check.median_price_at_val_date) : "none left"}</b>
            {check.state_minus_median != null && (
              <>
                ; the state&rsquo;s value is {$(Math.abs(check.state_minus_median))} {check.state_minus_median >= 0 ? "above" : "below"} it
              </>
            )}
            . Prices moved to the valuation date with the county repeat-sales index. Sales picked by location, size, age and recency, not price.
          </p>
        </>
      )}

      {scen && scen.ok && (
        <>
          <h2>4. Living-area scenario (not an appraisal)</h2>
          <p>
            Record: {scen.record.living_area_sqft.toLocaleString()} sq ft, estimate {$(scen.record.model_value)}. Owner&rsquo;s figure:{" "}
            <b className="ink">{scen.scenario.living_area_sqft.toLocaleString()} sq ft</b>, estimate <b className="ink">{$(scen.scenario.model_value)}</b> (range{" "}
            {$(scen.scenario.model_lo)} to {$(scen.scenario.model_hi)}), a change of {scen.change.value >= 0 ? "+" : "−"}
            {$(Math.abs(scen.change.value))}. Only living area changed. The state&rsquo;s value ({$(scen.state_value.full_cash_value)}) is unchanged by a scenario; it sits{" "}
            {$(Math.abs(scen.gap.state_minus_scenario))} {scen.gap.state_minus_scenario >= 0 ? "above" : "below"} the scenario estimate. Model {scen.model_version}.
          </p>
          <p>{scen.reading.text}</p>
          {scen.warnings.map((w) => (
            <p key={w} className="conflict">
              {w}
            </p>
          ))}
        </>
      )}
      {scen && !scen.ok && <p className="conflict">Scenario not available: {scen.message}</p>}

      <h2>{scen && scen.ok ? "5" : "4"}. Next official step</h2>
      <p>
        <b>{primary.name}</b>: {primary.deadline ? <b className="ink">{formatDeadline(primary.deadline)}</b> : primary.deadline_label}
        {primary.days_left != null && primary.days_left >= 0 ? ` (${primary.days_left} days from ${d(r.routes.as_of)})` : ""}.
      </p>
      <p style={{ marginTop: 6 }}>
        SDAT: &ldquo;{primary.rule_quote}&rdquo; {primary.rule_source}
      </p>
      {primary.caution && <p style={{ marginTop: 6 }}><b>Note:</b> {primary.caution}</p>}
      <p style={{ marginTop: 6 }}>{primary.how}</p>
      {primary.form_url && (
        <p style={{ marginTop: 6 }}>
          Form 0726-A (Petition for Review or New Owner Appeal): <a href={primary.form_url}>dat.maryland.gov, &ldquo;Real Property Miscellaneous Forms&rdquo;</a>
        </p>
      )}
      {r.routes.steps
        .filter((s) => s.id !== primary.id && s.id !== "error_review")
        .map((s) => (
          <p key={s.id} style={{ marginTop: 6 }}>
            Other route: <b>{s.name}</b>:{" "}
            {s.status === "closed"
              ? `closed${s.deadline ? ` on ${formatDeadline(s.deadline)}` : ""}.`
              : s.status === "not_applicable"
                ? "does not apply."
                : s.deadline
                  ? `${formatDeadline(s.deadline)}${s.status === "possible" ? " (if it applies)" : ""}.`
                  : `${s.deadline_label}.`}{" "}
            <span className={s.status === "applies" ? undefined : "print-hide"}>
              {/* a closed route already says when it closed; don't repeat it */}
              {s.status === "closed" ? s.caution?.replace(/^The \d+-day window (for that notice )?closed on [^.]+\.\s*/, "") : s.caution}
            </span>
          </p>
        ))}
      {r.routes.conflicts.map((c) => (
        <p key={c} style={{ marginTop: 6 }}>
          To confirm: {c}
        </p>
      ))}
      <p style={{ marginTop: 6 }}>
        Possible record error? SDAT&rsquo;s Bill of Rights: &ldquo;{r.routes.steps.find((s) => s.id === "error_review")?.rule_quote}&rdquo;
      </p>
      <p style={{ marginTop: 6 }}>
        {r.routes.office.name}: {r.routes.office.address}, {r.routes.office.phone}.
      </p>

      <h2>Limits</h2>
      <p>
        Not an appraisal, not legal or tax advice, not affiliated with the State. The model estimates typical market value from public records and has never
        seen the inside of this home; in a backtest on 6,229 later 2026 sales, its 80% range held the price 83% of the time. Data: SDAT open data pulled December 5,
        2026. Every rule above is quoted from SDAT&rsquo;s own pages; check the official page before filing.
      </p>
    </div>
    </div>
  );
}
