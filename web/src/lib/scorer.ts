// The deterministic valuation scorer. It walks the production model's exported trees
// (web/scorer/avm-a.json, written by pipeline/export_scorer.py) and reproduces the published
// model value to the dollar. A scenario changes exactly one input, living area, and keeps every
// other input at the parcel's SDAT record. The site and the ChatGPT integration call this same code.
import { logAt } from "./indexSeries";
import type { IndexSeries, Parcel } from "./types";

export type Node = [number, number] | [number, number, number, number, number, number];

export interface Model {
  version: string;
  features: string[];
  living_area_feature: string;
  baseline: number;
  ref_date: string;
  q_log: number;
  interval_nominal: number;
  index: IndexSeries;
  trees: Node[][];
  bitsets: number[][][];
}

export type Features = (number | null)[];

export function predictLog(model: Model, x: Features): number {
  let s = model.baseline;
  const trees = model.trees;
  for (let t = 0; t < trees.length; t++) {
    const tree = trees[t];
    const bits = model.bitsets[t];
    let i = 0;
    for (;;) {
      const n = tree[i];
      if (n[0] === -1) {
        s += n[1];
        break;
      }
      const [f, thr, left, right, missLeft, isCat] = n as [number, number, number, number, number, number];
      const v = x[f];
      if (v === null || Number.isNaN(v)) {
        i = missLeft ? left : right;
      } else if (isCat) {
        const c = Math.trunc(v);
        const words = bits[thr];
        const inside = c >= 0 && c < 32 * words.length && ((words[c >> 5] >>> (c & 31)) & 1) === 1;
        i = inside ? left : right;
      } else {
        i = v <= thr ? left : right;
      }
    }
  }
  return s;
}

const round100 = (v: number) => Math.round(v / 100) * 100;

export interface Valuation {
  value: number;
  lo: number;
  hi: number;
  log_value: number;
}

export function valueAt(model: Model, x: Features, valDate: string): Valuation {
  const pl = predictLog(model, x) + logAt(model.index, valDate) - logAt(model.index, model.ref_date);
  return {
    value: round100(Math.exp(pl)),
    lo: round100(Math.exp(pl - model.q_log)),
    hi: round100(Math.exp(pl + model.q_log)),
    log_value: pl,
  };
}

export const LIVING_AREA_MIN = 300;
export const LIVING_AREA_MAX = 12000;

export interface ScenarioInput {
  acct: string;
  living_area_sqft: number;
}

export interface ScenarioResult {
  ok: true;
  model_version: string;
  acct: string;
  addr: string;
  val_date: string;
  changed_field: "living_area_sqft";
  record: { living_area_sqft: number; model_value: number; model_lo: number; model_hi: number };
  scenario: { living_area_sqft: number; model_value: number; model_lo: number; model_hi: number };
  change: { value: number; pct: number };
  baseline_matches_published: true;
  state_value: { full_cash_value: number; val_date: string; note: string };
  /** the state's value minus Second Look's estimate, before and after; positive = state is higher */
  gap: { state_minus_record: number; state_minus_scenario: number; state_above_record_range: boolean; state_above_scenario_range: boolean };
  /** one shared reading of the result, for every surface (site, brief, card, ChatGPT) */
  reading: { size: "none" | "small" | "material"; text: string; route_hint: "error_review" | null };
  warnings: string[];
  label: string;
}

export interface ScenarioError {
  ok: false;
  error: "not_found" | "no_model" | "invalid_living_area" | "baseline_mismatch" | "no_features";
  message: string;
}

export function runScenario(
  model: Model,
  parcel: Parcel,
  features: Features | undefined,
  livingArea: number,
  mismatch: Set<string>,
): ScenarioResult | ScenarioError {
  if (parcel.model_value == null || parcel.val_date == null || parcel.sqft == null) {
    return { ok: false, error: "no_model", message: "Second Look has no model estimate for this parcel (not a modeled residential property)." };
  }
  if (!features) return { ok: false, error: "no_features", message: "Model inputs for this parcel are missing." };
  if (mismatch.has(parcel.acct)) {
    return {
      ok: false,
      error: "baseline_mismatch",
      message: "This parcel's record changed after the published build, so the scenario cannot reproduce the published estimate. It is not offered.",
    };
  }
  if (!Number.isFinite(livingArea) || !Number.isInteger(livingArea) || livingArea < LIVING_AREA_MIN || livingArea > LIVING_AREA_MAX) {
    return {
      ok: false,
      error: "invalid_living_area",
      message: `Enter a whole number of square feet between ${LIVING_AREA_MIN} and ${LIVING_AREA_MAX.toLocaleString("en-US")}.`,
    };
  }
  const fi = model.features.indexOf(model.living_area_feature);
  const base = valueAt(model, features, parcel.val_date);
  if (base.value !== parcel.model_value) {
    return { ok: false, error: "baseline_mismatch", message: "The scorer did not reproduce the published estimate for this parcel; the scenario is withheld." };
  }
  const x2 = features.slice();
  x2[fi] = Math.log(livingArea);
  const alt = valueAt(model, x2, parcel.val_date);
  const warnings: string[] = [];
  const r = livingArea / parcel.sqft;
  if (r < 0.6 || r > 1.6) warnings.push("This is far from the record. Check that both numbers measure the same thing: above-grade finished living area, not a basement, garage or porch.");
  if (livingArea === parcel.sqft) warnings.push("Same as the record: nothing changed.");
  const state = parcel.assess_cur ?? 0;
  const dv = alt.value - base.value;
  const pct = Math.round((dv / base.value) * 1000) / 10;
  if (dv !== 0 && Math.sign(dv) !== Math.sign(livingArea - parcel.sqft))
    warnings.push(
      `The estimate moved the other way from the size change (${livingArea < parcel.sqft ? "smaller home, higher estimate" : "larger home, lower estimate"}). The model is built from many homes at once, so a change this size can land on either side; don't read the direction as evidence.`,
    );
  const size: "none" | "small" | "material" = dv === 0 ? "none" : Math.abs(pct) < 2 ? "small" : "material";
  // a record that overstates the area by 10% or more is worth correcting whatever this model does: SDAT values
  // the home with its own method, which may weigh living area differently. Below 10% the gap is often just
  // interior versus exterior measuring (SDAT measures outside walls), so it isn't treated as an error.
  const overstated = livingArea <= parcel.sqft * 0.9;
  const flipped = dv !== 0 && Math.sign(dv) !== Math.sign(livingArea - parcel.sqft);
  const stepNote = flipped
    ? ""
    : " Second Look's model works in steps: it groups similar homes, so nearby sizes can give the same estimate and a small change can land on either side.";
  const text =
    size !== "material" && overstated
      ? `Second Look's model ${size === "none" ? "doesn't move" : "barely moves"} for this change.${stepNote} That doesn't settle it: SDAT values your home its own way, and a record that overstates your living area by ${Math.round((1 - livingArea / parcel.sqft) * 100)}% is still worth asking SDAT to correct.`
      : size === "none"
      ? `The model's estimate doesn't move for this change.${stepNote}`
      : size === "small"
        ? `A small move: on its own, this fact is unlikely to change the picture.${stepNote}`
        : dv < 0
          ? `A material move. If your measurement is right, the record overstates this home: that belongs in your appeal and in a request to correct the record.${alt.hi < state ? " The state's value would sit above the whole scenario range." : ""}`
          : "A material move upward. If the record understates your home, correcting it would raise the estimate, not lower it.";
  return {
    ok: true,
    model_version: model.version,
    acct: parcel.acct,
    addr: parcel.addr,
    val_date: parcel.val_date,
    changed_field: "living_area_sqft",
    record: { living_area_sqft: parcel.sqft, model_value: base.value, model_lo: base.lo, model_hi: base.hi },
    scenario: { living_area_sqft: livingArea, model_value: alt.value, model_lo: alt.lo, model_hi: alt.hi },
    change: { value: dv, pct },
    baseline_matches_published: true,
    state_value: {
      full_cash_value: parcel.assess_cur ?? 0,
      val_date: parcel.val_date,
      note: "The state's assessment does not change in a scenario. Only Second Look's estimate is recomputed.",
    },
    gap: {
      state_minus_record: state - base.value,
      state_minus_scenario: state - alt.value,
      state_above_record_range: state > base.hi,
      state_above_scenario_range: state > alt.hi,
    },
    reading: { size, text, route_hint: (size === "material" && dv < 0) || overstated ? "error_review" : null },
    warnings,
    label: "Scenario: Second Look's model re-run with one input changed. Not an appraisal and not a new assessment.",
  };
}
