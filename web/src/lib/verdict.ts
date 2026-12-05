import { pct, usd } from "./format";
import type { Flag, Meta, Parcel } from "./types";

export type VerdictKey = "in_line" | "worth_a_look" | "over" | "unknown";

export const VERDICT: Record<VerdictKey, { label: string; short: string; tone: "cool" | "flare" | "amber" | "neutral" }> = {
  in_line: { label: "In line", short: "In line with the market", tone: "cool" },
  worth_a_look: { label: "Worth a look", short: "Worth a second look", tone: "flare" },
  over: { label: "Likely over-assessed", short: "Likely over-assessed", tone: "amber" },
  unknown: { label: "Not modelled", short: "Not modelled", tone: "neutral" },
};

export function verdictKey(flag: Flag | null): VerdictKey {
  return flag === 2 ? "over" : flag === 1 ? "worth_a_look" : flag === 0 ? "in_line" : "unknown";
}

/** Where the assessment sits against the model's interval. */
export function position(p: Parcel): "above" | "within" | "below" | null {
  if (p.assess_cur == null || p.model_lo == null || p.model_hi == null) return null;
  if (p.assess_cur > p.model_hi) return "above";
  if (p.assess_cur < p.model_lo) return "below";
  return "within";
}

/** Percent the assessment is above (+) or below (−) the model value. */
export function gapPct(p: Parcel): number | null {
  if (p.assess_cur == null || p.model_value == null || p.model_value <= 0) return null;
  return (p.assess_cur / p.model_value - 1) * 100;
}

/**
 * Plain-English reasoning, built only from this parcel's own figures and the backtest's measured
 * precision for its flag level. It says what the numbers show and what they do not.
 */
export function reasoning(p: Parcel, meta: Meta | null): string[] {
  const k = verdictKey(p.flag);
  if (k === "unknown" || p.assess_cur == null || p.model_value == null) {
    return ["We only model residential homes with a size and a location on file. This property has no model estimate, so we can't say whether its assessment is in line."];
  }
  const flag = meta?.backtest?.flag;
  const nominal = meta?.backtest?.interval?.nominal ?? null;
  const g = gapPct(p);
  const pos = position(p);
  const cover = nominal != null ? `${Math.round(nominal * 100)}%` : "the";
  const out: string[] = [];
  const gapText = g == null ? "" : Math.abs(g) < 0.5 ? "about the same as" : `${Math.abs(g).toFixed(1)}% ${g > 0 ? "above" : "below"}`;
  out.push(`The state values this home at ${usd(p.assess_cur)}. Our model, trained on arm's-length sales, estimates ${usd(p.model_value)} at the same date: the state's value is ${gapText} that estimate.`);
  if (pos && p.model_lo != null && p.model_hi != null) {
    const range = `${usd(p.model_lo)} to ${usd(p.model_hi)}`;
    if (pos === "above") out.push(`It is also above the model's ${cover} range of ${range}, so the gap is larger than the model's usual error.`);
    else if (pos === "within") out.push(`It falls inside the model's ${cover} range of ${range}, so the gap is within the model's usual error.`);
    else out.push(`It is below the model's ${cover} range of ${range}: if anything, the state's value looks low.`);
  }
  const lv = k === "over" ? flag?.levels?.flag2 : k === "worth_a_look" ? flag?.levels?.flag1_or_higher : null;
  const base = flag?.base_rate;
  if (k === "over") {
    out.push(
      lv?.precision != null && base != null
        ? `When we tested this screen on 2026 sales the state had never seen, homes scoring like this one were valued by the state above their actual sale price ${pct(lv.precision, 0)} of the time, against ${pct(base, 0)} for homes in general. That makes it a reasonable case to bring to an appeal, with the comparable sales below as evidence.`
        : "Comparable sales nearby support a lower value, which makes this a reasonable case to bring to an appeal.",
    );
  } else if (k === "worth_a_look") {
    out.push(
      lv?.precision != null && base != null
        ? `This is a weaker signal: on 2026 test sales, homes flagged “worth a look” or higher were valued above their sale price ${pct(lv.precision, 0)} of the time (${pct(base, 0)} for all homes). Look at the comparable sales below; if they look like your home and sold for less, an appeal may be worth filing.`
        : "The signal is weaker. Check the comparable sales below before deciding.",
    );
  } else {
    out.push(
      flag?.recall != null
        ? `Nothing here suggests an appeal would lower the value. But this screen is built to be right when it flags, so it misses many over-assessed homes (it caught ${pct(flag.recall, 0)} of them in testing). If you know your home is worth less, the what-if below shows what that would cost you.`
        : "Nothing here suggests an appeal would lower the value.",
    );
  }
  return out;
}
