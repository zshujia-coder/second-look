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
}

export interface Evidence {
  contract: "second-look/evidence@1";
  model_version: string;
  data_vintage: string;
  parcel: Parcel & { display_addr: string };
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
function salesSentence(state: number, cc: CompCheck | null): { says: Verdict["sales_say"]; text: string } {
  if (!cc || cc.n === 0 || cc.median_price_at_val_date == null) return { says: "none", text: "" };
  const m = cc.median_price_at_val_date;
  if (cc.sparse) return { says: "sparse", text: ` Only ${cc.n} nearby sale${cc.n === 1 ? "" : "s"} could be found, too few to lean on.` };
  const gap = state - m;
  const close = Math.abs(gap) / m < 0.02;
  if (close) return { says: "agree", text: ` The ${cc.n} nearby sales (median ${money(m)}) land close to the state's value.` };
  if (gap > 0) return { says: "lower", text: ` The ${cc.n} nearby sales also come in lower: their median is ${money(m)}, ${money(gap)} under the state's value.` };
  return { says: "higher", text: ` But the ${cc.n} nearby sales point the other way: their median is ${money(m)}, ${money(-gap)} above the state's value.` };
}

export function verdictFor(p: Parcel, cc: CompCheck | null = null): Verdict {
  if (p.model_value == null || p.assess_cur == null || p.model_lo == null || p.model_hi == null) {
    return { level: "none", headline: "No independent estimate for this property", plain: "", position: null, sales_say: "none" };
  }
  const r = p.assess_cur / p.model_value;
  const pct = Math.round(Math.abs(r - 1) * 100);
  const pctTxt = pct === 0 ? "within 1% of" : `${pct}% ${r >= 1 ? "above" : "below"}`;
  const rangeTxt = `${money(p.model_lo)} to ${money(p.model_hi)}`;
  const s = salesSentence(p.assess_cur, cc);
  if (p.flag === 2) {
    return {
      level: p.assess_cur > p.model_hi ? "above_range" : "worth_a_look",
      headline: s.says === "higher" ? "Our model says high; the sales disagree" : "The state's value looks high",
      plain: `The state values this home at ${money(p.assess_cur)}, ${pct}% above Second Look's estimate of ${money(p.model_value)} (likely range ${rangeTxt}). Homes flagged this way in our 2026 test were over-assessed about 3 times in 4.${s.text}`,
      position: r,
      sales_say: s.says,
    };
  }
  if (p.flag === 1) {
    const against = s.says === "higher";
    return {
      level: "worth_a_look",
      headline: against ? "A close call, and the sales lean the state's way" : s.says === "lower" ? "Worth a closer look" : "A close call",
      plain: `The state's value, ${money(p.assess_cur)}, is ${pctTxt} Second Look's estimate of ${money(p.model_value)}, inside the likely range (${rangeTxt}). In our 2026 test, 59% of homes flagged at this level or higher had a state value above their sale price, against 32% of all homes.${s.text}${against ? " On value alone an appeal would be hard to argue; a wrong fact on the record (part D) is a stronger reason." : ""}`,
      position: r,
      sales_say: s.says,
    };
  }
  return {
    level: r < 1 ? "below" : "in_line",
    headline: r < 1 ? "The state's value is not above our estimate" : "The state's value looks in line",
    plain: `The state's value, ${money(p.assess_cur)}, is ${pctTxt} Second Look's estimate of ${money(p.model_value)} (likely range ${rangeTxt}).${s.text} That is not proof it is right: if a fact on the record is wrong, the routes below still apply.`,
    position: r,
    sales_say: s.says,
  };
}

export const FLAG_MEANING: Record<0 | 1 | 2, string> = {
  2: "Likely over-assessed: state value more than 7.3% above the model. In 2026 test sales, 75% of homes flagged this way had a state value above their sale price (base rate 32%). It finds only 17% of over-assessed homes.",
  1: "Worth a look: state value above 98.5% of the model. In 2026 test sales, 59% of homes flagged at this level or higher had a state value above their sale price (base rate 32%).",
  0: "In line: the state's value is not above the model by a margin that has predicted over-assessment in past sales.",
};

export function buildEvidence(
  sh: Shard,
  row: Shard["rows"][number],
  city: string | null,
  ix: IndexSeries,
  modelVersion: string,
  facts: RouteFacts = {},
  today?: string,
): Evidence {
  const p = toParcel(sh, row, city);
  const sales = (p.comps ?? []).map((i) => toSale(sh, i));
  const comps = buildComps(p, sales, ix);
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
          est_tax_per_year: p.est_excess_tax_yr,
          rate_per_100: Math.round((p.est_excess_tax_yr / p.est_excess_value) * 100 * 10000) / 10000,
          assumptions:
            "Difference between the state's value and our estimate × the FY2027 county + state (+ town) rate. Full phase-in, before any Homestead credit, without special-area rates. It is not a guaranteed saving and not a lower bound: the real bill depends on the phase-in, credits and any outcome of an appeal.",
        }
      : null;
  return {
    contract: "second-look/evidence@1",
    model_version: modelVersion,
    data_vintage: DATA_VINTAGE,
    parcel: { ...p, display_addr: titleAddr(p.addr) },
    unsupported: unsupportedReason(p),
    valuation: v,
    verdict: verdictFor(p, cc),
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
