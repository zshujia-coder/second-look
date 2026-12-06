/**
 * Plain definitions for the jargon on the result, packet and evidence pages. One source, so the
 * same word means the same thing everywhere it appears (Term popovers, the glossary sheet).
 *
 * Every figure is read from meta.json; when meta is missing the sentence drops the figure rather
 * than guess one. Rules are quoted from meta (SDAT's own wording), never paraphrased into new ones.
 */
import type { Meta } from "@/lib/types";

export type TermKey =
  | "assessment"
  | "full-cash-value"
  | "valuation-date"
  | "model-estimate"
  | "range"
  | "ratio"
  | "comps"
  | "arms-length"
  | "time-adjusted"
  | "taxing-area"
  | "homestead"
  | "petition"
  | "reassessment-appeal"
  | "cod";

export interface Definition {
  term: string;
  def: string;
  more?: { href: string; label: string };
}

const pct0 = (x: number | null | undefined) => (x == null ? null : `${Math.round(x * 100)}%`);
const int = (x: number | null | undefined) => (x == null ? null : Math.round(x).toLocaleString("en-US"));
const longDate = (iso: string | null | undefined) => {
  const m = iso?.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return null;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
};
const has = <T,>(x: T | null | undefined): x is T => x != null;

export function define(key: TermKey, m: Meta | null): Definition {
  const bt = m?.backtest;
  const iv = bt?.interval;
  const appeal = m?.tax?.appeal;
  const petition = appeal?.routes?.find((r) => /petition/i.test(r.name)) ?? null;
  const reassess = appeal?.routes?.find((r) => /reassessment/i.test(r.name)) ?? null;
  switch (key) {
    case "assessment":
      return {
        term: "Assessment",
        def: "The value Maryland's Department of Assessments and Taxation (SDAT) puts on your home. Your property tax is a rate per $100 of it, so a value that is too high means a bill that is too high.",
        more: { href: "/method", label: "Method" },
      };
    case "full-cash-value":
      return {
        term: "Full cash value",
        def: "SDAT's name for its estimate of your home's market value at the valuation date. On this site it is called “the state's value”. It is the number an appeal asks SDAT to lower.",
      };
    case "valuation-date":
      return {
        term: "Valuation date",
        def: "The date SDAT valued your home: January 1 of 2024, 2025 or 2026, depending on its assessment group. Every comparison here, including the sale prices, is moved to that date.",
      };
    case "model-estimate":
      return {
        term: "Our estimate",
        def: [
          "What our model expects the home would have sold for at the valuation date, from public parcel records",
          bt?.train?.n != null ? ` and ${int(bt.train.n)} arm's-length sales` : "",
          ". It never sees the state's value, and it has never seen inside your home: it is not an appraisal.",
        ].join(""),
        more: { href: "/evidence", label: "How it was tested" },
      };
    case "range": {
      const nominal = pct0(iv?.nominal);
      const cov = pct0(iv?.empirical_coverage);
      return {
        term: nominal ? `${nominal} range` : "The range",
        def: [
          `The span the model expects the sale price to fall inside${nominal ? ` ${nominal} of the time` : ""}.`,
          cov && bt?.test?.n != null ? ` On ${int(bt.test.n)} later sales it had not seen, ${cov} landed inside.` : "",
          " A state's value above the top of the range is the strongest signal on this page.",
        ].join(""),
        more: { href: "/evidence#interval", label: "Coverage test" },
      };
    }
    case "ratio": {
      const f2 = bt?.flag?.threshold_flag2;
      const f1 = bt?.flag?.threshold_flag1;
      return {
        term: "Ratio",
        def: [
          "The state's value divided by our estimate. 1.000 means they agree; above 1 means the state's value is higher.",
          has(f2) && has(f1) ? ` Above ${f2.toFixed(3)} we say “Likely over-assessed”; above ${f1.toFixed(3)}, “Worth a look”.` : "",
          " Both cut-offs were set on 2025 sales, before the 2026 test.",
        ].join(""),
        more: { href: "/method", label: "The flag rule" },
      };
    }
    case "comps": {
      const c = m?.comps;
      return {
        term: "Comparable sales",
        def: c
          ? `Recent sales of similar homes nearby: ${c.rule}, within ${c.max_km} km and ${c.window_months} months. Assessors and appeal boards weigh these more than any model.`
          : "Recent sales of similar homes nearby. Assessors and appeal boards weigh these more than any model.",
      };
    }
    case "arms-length":
      return {
        term: "Arm's-length sale",
        def: "A sale between unrelated buyer and seller on the open market, the kind that reflects market value. Only these are used as comparables and to test the model.",
      };
    case "time-adjusted": {
      const d = longDate(m?.comps?.time_adjusted_to);
      return {
        term: "Time-adjusted price",
        def: `Each sale price moved${d ? ` to ${d}` : " to the valuation date"} with a county-wide repeat-sales index, so a sale from last spring and one from two years ago compare fairly.`,
      };
    }
    case "taxing-area":
      return {
        term: "Taxing area",
        def: "Where your home is taxed: the county outside any town, or a town with its own rate on top. Rates are dollars per $100 of value, from SDAT's published rate table.",
      };
    case "homestead": {
      const cap = m?.tax?.homestead_cap_pct;
      return {
        term: "Homestead credit",
        def: `If you live in the home, Maryland's homestead credit limits how fast its taxable value can rise${cap != null ? ` (${cap}% a year for the county)` : ""}. You have to apply once. It is separate from an appeal: you can do both.`,
        more: { href: "#homestead", label: "Check yours" },
      };
    }
    case "petition": {
      const d = longDate(petition?.deadline ?? appeal?.deadline);
      return {
        term: "Petition for Review",
        def: [
          "The appeal for homes that are not being reassessed this year. Free to file.",
          petition?.deadline_rule ? ` SDAT: “${petition.deadline_rule}”` : "",
          d ? ` This cycle that is ${d}.` : "",
        ].join(""),
        more: petition?.url ? { href: petition.url, label: "SDAT appeal process" } : undefined,
      };
    }
    case "reassessment-appeal":
      return {
        term: "Reassessment appeal",
        def: ["For homes in the group being reassessed: you appeal the new value on the notice SDAT mails you.", reassess?.deadline_rule ? ` SDAT: “${reassess.deadline_rule}”` : ""].join(""),
        more: reassess?.url ? { href: reassess.url, label: "SDAT online appeal" } : undefined,
      };
    case "cod": {
      const r = (m?.ratio_study?.iaao_targets as { cod_range_residential?: [number, number] } | null | undefined)?.cod_range_residential;
      return {
        term: "COD",
        def: [
          "Coefficient of dispersion: how far, on average, each home's assessment-to-sale ratio sits from the typical ratio, as a percent. Lower means more uniform values.",
          r ? ` The assessors' standard (IAAO) asks for ${r[0]}–${r[1]} for homes.` : "",
        ].join(""),
        more: { href: "/evidence", label: "The ratio study" },
      };
    }
  }
}

export const GLOSSARY_ORDER: TermKey[] = [
  "assessment",
  "full-cash-value",
  "valuation-date",
  "model-estimate",
  "range",
  "ratio",
  "comps",
  "arms-length",
  "time-adjusted",
  "taxing-area",
  "homestead",
  "petition",
  "reassessment-appeal",
  "cod",
];
