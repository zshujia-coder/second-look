// The shared evidence result: one object the result page, the print brief, the API and the
// ChatGPT card all render. Pure function of the static data; no network, no clock except `today`.
import { buildComps, compCheck, type CompCheck } from "./comps";
import { titleAddr, toParcel, toSale, unsupportedReason } from "./parcel";
import { routesFor, type RouteFacts } from "./routes";
import type { Comp, IndexSeries, Parcel, RouteResult, Shard } from "./types";

export const DATA_VINTAGE = "SDAT open data pulled 2026-12-05 (rows updated 2026-12-04)";

export interface Verdict {
  level: "above_range" | "worth_a_look" | "in_line" | "below" | "none";
  headline: string;
  plain: string;
  position: number | null; // state value / model value
  /** what the default nearby sales say about the state's value: lower / higher / agree (within 2%) / sparse (<3) / none */
  sales_say: "lower" | "higher" | "agree" | "sparse" | "none";
  /** reasons to trust the comparison less (very large lot, sales of a different property type) */
  caveats?: string[];
}

export interface Evidence {
  contract: "second-look/evidence@1";
  model_version: string;
  data_vintage: string;
  parcel: PublicParcel & { display_addr: string };
  unsupported: string | null;
  valuation: null | {
    state_full_cash_value: number;
    val_date: string;
    model_value: number;
    model_lo: number;
    model_hi: number;
    interval: string;
    ratio: number;
    flag: 0 | 1 | 2;
    flag_meaning: string;
    prior_phased_in_assessment: number | null;
  };
  verdict: Verdict;
  comps: Comp[];
  comp_check: CompCheck;
  routes: RouteResult;
  tax: null | {
    excess_value: number;
    est_tax_per_year: number;
    rate_per_100: number | null;
    assumptions: string;
  };
  sources: { label: string; url: string }[];
}

const money = (n: number) => "$" + Math.round(n).toLocaleString("en-US");

/** What the default set of nearby sales says, in one sentence, so the headline never contradicts part C. */
function salesSentence(state: number, cc: CompCheck | null, modelSaysHigh: boolean): { says: Verdict["sales_say"]; text: string } {
  if (!cc || cc.n === 0 || cc.median_price_at_val_date == null) return { says: "none", text: "" };
  const m = cc.median_price_at_val_date;
  if (cc.sparse) return { says: "sparse", text: ` Only ${cc.n} nearby sale${cc.n === 1 ? "" : "s"} could be found, too few to lean on.` };
  const gap = state - m;
  const close = Math.abs(gap) / m < 0.02;
  if (close) return { says: "agree", text: ` The ${cc.n} nearby sales (median ${money(m)}) land close to the state's value.` };
  // "also" only when the sales agree with what the model said; otherwise say plainly that they disagree
  if (gap > 0)
    return modelSaysHigh
      ? { says: "lower", text: ` The ${cc.n} nearby sales also come in lower: their median is ${money(m)}, ${money(gap)} under the state's value.` }
      : { says: "lower", text: ` But the ${cc.n} nearby sales come in lower: their median is ${money(m)}, ${money(gap)} under the state's value. Look at them in part C: if they are good matches for your home, that is evidence for an appeal.` };
  return modelSaysHigh
    ? { says: "higher", text: ` But the ${cc.n} nearby sales point the other way: their median is ${money(m)}, ${money(-gap)} above the state's value.` }
    : { says: "higher", text: ` The ${cc.n} nearby sales also come in higher: their median is ${money(m)}, ${money(-gap)} above the state's value.` };
}

function shortUse(u: string) {
  return u.replace(/\s*\([A-Z]+\)$/, "").toLowerCase();
}

export function verdictFor(p: Parcel, cc: CompCheck | null = null, caveats: string[] = []): Verdict {
  const cav = caveats.length ? " " + caveats.join(" ") : "";
  if (p.model_value == null || p.assess_cur == null || p.model_lo == null || p.model_hi == null) {
    return { level: "none", headline: "No independent estimate for this property", plain: "", position: null, sales_say: "none" };
  }
  const r = p.assess_cur / p.model_value;
  const pct = Math.round(Math.abs(r - 1) * 100);
  const pctTxt = pct === 0 ? "within 1% of" : `${pct}% ${r >= 1 ? "above" : "below"}`;
  const rangeTxt = `${money(p.model_lo)} to ${money(p.model_hi)}`;
  const s = salesSentence(p.assess_cur, cc, p.flag != null && p.flag >= 1);
  if (p.flag === 2) {
    return {
      level: p.assess_cur > p.model_hi ? "above_range" : "worth_a_look",
      headline: s.says === "higher" ? "Our model says high; the sales disagree" : caveats.length ? "Our model says high, with caveats" : "The state's value looks high",
      plain: `The state values this home at ${money(p.assess_cur)}, ${pct}% above Second Look's estimate of ${money(p.model_value)} (likely range ${rangeTxt}). In our 2026 test, 75% of homes flagged this way had a state value above their sale price, and 45% were more than 10% above it.${s.text}${cav}`,
      position: r,
      sales_say: s.says,
    caveats,
    };
  }
  if (p.flag === 1) {
    const against = s.says === "higher";
    return {
      level: "worth_a_look",
      headline: against ? "A close call, and the sales lean the state's way" : s.says === "lower" ? "Worth a closer look" : "A close call",
      plain: `The state's value, ${money(p.assess_cur)}, is ${pctTxt} Second Look's estimate of ${money(p.model_value)}, inside the likely range (${rangeTxt}). In our 2026 test, 59% of homes flagged at this level or higher had a state value above their sale price, against 32% of all homes.${s.text}${against ? " On value alone an appeal would be hard to argue; a wrong fact on the record (test it with your own living area, and ask the assessor to correct it) is a stronger reason." : ""}${cav}`,
      position: r,
      sales_say: s.says,
    caveats,
    };
  }
  return {
    level: r < 1 ? "below" : "in_line",
    headline:
      s.says === "lower"
        ? "Our model says in line; the sales come in lower"
        : r < 1
          ? "The state's value is not above our estimate"
          : "The state's value looks in line",
    plain: `The state's value, ${money(p.assess_cur)}, is ${pctTxt} Second Look's estimate of ${money(p.model_value)} (likely range ${rangeTxt}).${s.text}${cav} That is not proof it is right: if a fact on the record is wrong, the routes below still apply.`,
    position: r,
    sales_say: s.says,
    caveats,
  };
}

export const FLAG_MEANING: Record<0 | 1 | 2, string> = {
  2: "Likely over-assessed: state value more than 7.3% above the model. In 2026 test sales, 75% of homes flagged this way had a state value above their sale price (base rate 32%). It finds only 17% of over-assessed homes.",
  1: "Worth a look: state value above 98.5% of the model. In 2026 test sales, 59% of homes flagged at this level or higher had a state value above their sale price (base rate 32%).",
  0: "In line: the state's value is not above the model by a margin that has predicted over-assessment in past sales.",
};

/**
 * The published FY2027 rate (county or in-town county + town, plus state) that this home's tax figure used.
 * The figure itself was computed in the pipeline with the exact rate; working it back from rounded dollars
 * drifts, so pick the closest published combination.
 */
export type TaxRate = { name: string; rate_per_100: number; county_rate_in_town?: number };
function officialRate(derived: number, rates: TaxRate[] | undefined): number {
  if (!rates?.length) return Math.round(derived * 1000) / 1000;
  const state = rates.find((r) => r.name.startsWith("State"))?.rate_per_100 ?? 0;
  const county = rates.find((r) => r.name.startsWith("Prince George"))?.rate_per_100 ?? 0;
  const combos = [county + state, ...rates.filter((r) => r.county_rate_in_town != null).map((r) => (r.county_rate_in_town as number) + r.rate_per_100 + state)];
  const best = combos.reduce((a, b) => (Math.abs(b - derived) < Math.abs(a - derived) ? b : a));
  return Math.round(best * 10000) / 10000;
}

/**
 * Only the documented, public parcel fields leave the server. The raw excess-tax figure (shown only in `tax`,
 * with its assumptions), the last recorded sale and internal comp indexes stay inside.
 */
export type PublicParcel = Omit<Parcel, "est_excess_value" | "est_excess_tax_yr" | "last_sale_price" | "last_sale_date" | "comps" | "dwelling" | "grade">;
function publicParcel(p: Parcel): PublicParcel {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  const { est_excess_value, est_excess_tax_yr, last_sale_price, last_sale_date, comps, dwelling, grade, ...pub } = p;
  return pub;
}

export function buildEvidence(
  sh: Shard,
  row: Shard["rows"][number],
  city: string | null,
  ix: IndexSeries,
  modelVersion: string,
  facts: RouteFacts = {},
  today?: string,
  taxRates?: TaxRate[],
): Evidence {
  const p = toParcel(sh, row, city);
  // one home counts once: when the same address sold twice, keep its latest sale
  const byAddr = new Map<string, ReturnType<typeof toSale>>();
  for (const s of (p.comps ?? []).map((i) => toSale(sh, i))) {
    const prev = byAddr.get(s.addr);
    if (!prev || s.date > prev.date) byAddr.set(s.addr, s);
  }
  const sales = [...byAddr.values()];
  const comps = buildComps(p, sales, ix);
  // property type of each sold home, from the same ZIP's records
  const ia = sh.cols.indexOf("addr");
  const iu = sh.cols.indexOf("use");
  const useOf = new Map<string, string | null>();
  for (const r of sh.rows) if (!useOf.has(r[ia] as string)) useOf.set(r[ia] as string, r[iu] as string | null);
  for (const c of comps) {
    c.use = useOf.get(c.addr) ?? null;
    if (c.use && p.use && c.use !== p.use) c.reasons.push(`Different type: ${shortUse(c.use)}`);
  }
  const caveats: string[] = [];
  const acres = p.land_sqft ? p.land_sqft / 43560 : 0;
  if (acres >= 2)
    caveats.push(`This home sits on about ${Math.round(acres)} acres. The model and the nearby sales say little about land that size, so treat the gap with caution.`);
  const diffType = comps.filter((c) => c.use && p.use && c.use !== p.use);
  if (diffType.length)
    caveats.push(
      `${diffType.length === comps.length ? "All" : `${diffType.length} of the`} ${comps.length} nearby sales ${diffType.length === 1 ? "is a" : "are a"} different property type (${[...new Set(diffType.map((c) => shortUse(c.use as string)))].join(", ")}), which weakens the comparison.`,
    );
  const routes = routesFor(p.val_date, facts, today);
  const cc = compCheck(p, comps, new Set(), false);
  const v =
    p.model_value != null && p.assess_cur != null && p.model_lo != null && p.model_hi != null && p.val_date && p.flag != null && p.ratio != null
      ? {
          state_full_cash_value: p.assess_cur,
          val_date: p.val_date,
          model_value: p.model_value,
          model_lo: p.model_lo,
          model_hi: p.model_hi,
          interval: "80% split-conformal interval; covered 82.9% of 2026 test sales",
          ratio: p.ratio,
          flag: p.flag,
          flag_meaning: FLAG_MEANING[p.flag],
          prior_phased_in_assessment: p.assess_prior,
        }
      : null;
  const tax =
    p.flag != null && p.flag >= 1 && p.est_excess_value && p.est_excess_tax_yr
      ? {
          excess_value: p.est_excess_value,
          // excess × the published rate, so the arithmetic shown on the page checks out to the dollar
          est_tax_per_year: Math.round((p.est_excess_value * officialRate((p.est_excess_tax_yr / p.est_excess_value) * 100, taxRates)) / 100),
          rate_per_100: officialRate((p.est_excess_tax_yr / p.est_excess_value) * 100, taxRates),
          assumptions:
            "Difference between the state's value and our estimate × the FY2027 county + state (+ town) rate. Full phase-in, before any Homestead credit, without special-area rates. It is not a guaranteed saving and not a lower bound: the real bill depends on the phase-in, credits and any outcome of an appeal.",
        }
      : null;
  return {
    contract: "second-look/evidence@1",
    model_version: modelVersion,
    data_vintage: DATA_VINTAGE,
    parcel: { ...publicParcel(p), display_addr: titleAddr(p.addr) },
    unsupported: unsupportedReason(p),
    valuation: v,
    verdict: verdictFor(p, cc, caveats),
    comps,
    comp_check: cc,
    routes,
    tax,
    sources: [
      { label: "SDAT Real Property data, Maryland Open Data w3eb-4mzd", url: "https://opendata.maryland.gov/resource/w3eb-4mzd.csv" },
      { label: "SDAT Assessment Appeal Process", url: "https://dat.maryland.gov/realproperty/Pages/Assessment-Appeal-Process.aspx" },
      { label: "SDAT Property Owner's Bill of Rights", url: "https://dat.maryland.gov/realproperty/pages/bill-of-rights.aspx" },
      { label: "SDAT Prince George's County reassessment areas", url: "https://dat.maryland.gov/realproperty/Pages/Prince-Georges-County-Reassessment-Areas.aspx" },
    ],
  };
}
