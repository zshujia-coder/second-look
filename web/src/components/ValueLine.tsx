// The value line: one printed scale. The model's 80% range is the bracket, its estimate the
// diamond, the state's value the tick. The comparable sales (each at the valuation date) sit on
// the same scale below, so the evidence and the verdict share one axis. A scenario adds a second,
// dashed bracket and diamond in the action color.
import type { Comp } from "@/lib/types";

const $ = (n: number) => "$" + Math.round(n).toLocaleString("en-US");
const $k = (n: number) => (n >= 1e6 ? `$${(n / 1e6).toFixed(2)}M` : `$${Math.round(n / 1000)}k`);

export interface ValueLineProps {
  state: number;
  model: number;
  lo: number;
  hi: number;
  valDate: string;
  level: string;
  comps?: Comp[];
  excluded?: Set<string>;
  scenario?: { value: number; lo: number; hi: number; sqft: number } | null;
  compact?: boolean;
}

function niceStep(span: number) {
  const raw = span / 5;
  const p = Math.pow(10, Math.floor(Math.log10(raw)));
  const m = raw / p;
  return (m < 1.5 ? 1 : m < 3.5 ? 2.5 : m < 7.5 ? 5 : 10) * p;
}

export default function ValueLine(props: ValueLineProps) {
  const { model, valDate } = props;
  const date = new Date(valDate + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  return (
    <div className="vline">
      {/* two drawings of the same scale: wide for tablets and up, narrow (larger type per pixel) for phones */}
      <div className="vl-wide">
        <Scale {...props} W={760} id="w" />
      </div>
      <div className="vl-narrow">
        <Scale {...props} W={380} id="n" />
      </div>
      <p className="def" style={{ marginTop: 4 }}>
        <svg width="12" height="12" viewBox="0 0 14 14" aria-hidden="true" style={{ display: "inline", verticalAlign: "-1px", marginRight: 4 }}>
          <path d="M7 0l7 7-7 7-7-7z" fill="var(--green)" />
        </svg>
        Second Look estimate {$(model)}. Bracket: our likely range, built to hold 80% of sale prices; on 2026 test sales it held 83%.
        Everything on this line is stated at {date}, the date the state valued this home.
      </p>
    </div>
  );
}

function Scale({ state, model, lo, hi, valDate, level, comps = [], excluded, scenario, compact, W, id }: ValueLineProps & { W: number; id: string }) {
  const narrow = W < 500;
  const L = 18;
  const R = W - 18;
  const vals = [state, lo, hi, ...comps.map((c) => c.price_at_val_date), ...(scenario ? [scenario.lo, scenario.hi] : [])];
  let min = Math.min(...vals);
  let max = Math.max(...vals);
  const padV = (max - min) * 0.08 || max * 0.1;
  min -= padV;
  max += padV;
  const x = (v: number) => L + ((v - min) / (max - min)) * (R - L);
  const step = niceStep((max - min) * (narrow ? 1.8 : 1));
  const ticks: number[] = [];
  for (let t = Math.ceil(min / step) * step; t <= max; t += step) ticks.push(t);

  const above = level === "above_range" || state > hi;
  const stateColor = above ? "var(--high)" : level === "worth_a_look" ? "var(--look)" : "var(--ink)";
  const yAxis = 92;
  const yBracket = 70;
  const hasComps = comps.length > 0 && !compact;
  const yComps = 156;
  // pins that would overlap drop to a lower row, keeping their exact x (no sale is ever hidden)
  const rowOf = new Map<string, number>();
  const rowEnds: number[] = [];
  [...comps]
    .sort((a, b) => a.price_at_val_date - b.price_at_val_date)
    .forEach((c) => {
      const cx = x(c.price_at_val_date);
      let r = rowEnds.findIndex((end) => cx - end >= 23);
      if (r < 0) r = rowEnds.length;
      rowEnds[r] = cx;
      rowOf.set(c.letter, r);
    });
  const rows = hasComps ? Math.max(1, rowEnds.length) : 0;
  const H = hasComps ? 178 + (rows - 1) * 24 : 128;
  // label placement: the state label above, the model label below the axis
  const edge = narrow ? 70 : 90;
  const anchor = (v: number) => (x(v) < L + edge ? "start" : x(v) > R - edge ? "end" : "middle");
  const date = new Date(valDate + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  // the scenario label must not be crossed by the state's tick: if it would be, set it on the far side of the tick
  const scenLabel = (): { x: number; textAnchor: "start" | "middle" | "end" } => {
    if (!scenario) return { x: 0, textAnchor: "middle" };
    const sx = x(scenario.value);
    const a = anchor(scenario.value);
    const w = (`Scenario ${$(scenario.value)}`.length * 13 * 0.6);
    const [l, r] = a === "start" ? [sx, sx + w] : a === "end" ? [sx - w, sx] : [sx - w / 2, sx + w / 2];
    const tx = x(state);
    if (tx < l - 4 || tx > r + 4) return { x: sx, textAnchor: a };
    return sx <= tx ? (tx - w - 6 >= L ? { x: tx - 6, textAnchor: "end" } : { x: tx + 6, textAnchor: "start" }) : tx + w + 6 <= R ? { x: tx + 6, textAnchor: "start" } : { x: tx - 6, textAnchor: "end" };
  };

  const desc =
    `On a scale from ${$k(min)} to ${$k(max)}: the state's value ${$(state)}; Second Look's estimate ${$(model)}, likely range ${$(lo)} to ${$(hi)}, all as of ${date}.` +
    (scenario ? ` Scenario at ${scenario.sqft.toLocaleString()} sq ft: estimate ${$(scenario.value)}, range ${$(scenario.lo)} to ${$(scenario.hi)}.` : "") +
    (hasComps ? ` Sales at the valuation date: ${comps.map((c) => `${c.letter} ${$(c.price_at_val_date)}${excluded?.has(c.letter) ? " (excluded)" : ""}`).join(", ")}.` : "");

  return (
      <svg viewBox={`0 0 ${W} ${H}`} role="img" aria-labelledby={`vl-t-${id} vl-d-${id}`}>
        <title id={`vl-t-${id}`}>The state&rsquo;s value against Second Look&rsquo;s range</title>
        <desc id={`vl-d-${id}`}>{desc}</desc>
        {/* axis */}
        <line x1={L} x2={R} y1={yAxis} y2={yAxis} stroke="var(--green)" strokeWidth={1.5} />
        {ticks.map((t) => (
          <g key={t}>
            <line x1={x(t)} x2={x(t)} y1={yAxis} y2={yAxis + 6} stroke="var(--green)" />
            <text x={x(t)} y={yAxis + 20} textAnchor="middle" fontSize={12} fill="var(--green)">
              {$k(t)}
            </text>
          </g>
        ))}
        {/* model range bracket */}
        <rect x={x(lo)} y={yBracket} width={x(hi) - x(lo)} height={yAxis - yBracket} fill="var(--field)" />
        <path d={`M${x(lo)} ${yAxis} V${yBracket} H${x(hi)} V${yAxis}`} fill="none" stroke="var(--green)" strokeWidth={2} />
        <text x={x(lo) + 6} y={yBracket + 15} fontSize={12} fill="var(--green)" fontWeight={600}>
          {x(hi) - x(lo) > 150 ? "Our likely range" : x(hi) - x(lo) > 70 ? "Likely range" : ""}
        </text>
        {/* the estimate named on the line itself (the caption that explains it is not printed) */}
        {!narrow && x(hi) - x(lo) > 330 && (
          <text x={x(hi) - 6} y={yBracket + 15} textAnchor="end" fontSize={12} fill="var(--green)" fontWeight={600}>
            Our estimate {$k(model)} &#9670;
          </text>
        )}
        {/* model estimate */}
        <path d={`M${x(model)} ${yAxis - 7} l7 7 l-7 7 l-7 -7 z`} fill="var(--green)" />
        {/* scenario */}
        {scenario && (
          <g className="stamp" key={`${scenario.sqft}-${scenario.value}`}>
            <path
              d={`M${x(scenario.lo)} ${yAxis} V${yBracket - 14} H${x(scenario.hi)} V${yAxis}`}
              fill="none"
              stroke="var(--press)"
              strokeWidth={2}
              strokeDasharray="5 4"
            />
            <path d={`M${x(scenario.value)} ${yAxis - 7} l7 7 l-7 7 l-7 -7 z`} fill="var(--press)" />
            <text {...scenLabel()} y={yBracket - 20} fontSize={13} fill="var(--press)" fontWeight={700} className="t-ink">
              Scenario {$(scenario.value)}
            </text>
          </g>
        )}
        {/* state value tick */}
        <g className="stamp">
          <line x1={x(state)} x2={x(state)} y1={scenario ? 18 : 24} y2={yAxis + 4} stroke={stateColor} strokeWidth={3} />
          <text x={x(state)} y={scenario ? 12 : 16} textAnchor={anchor(state)} fontSize={14} fill={stateColor} fontWeight={700} className="t-ink">
            State {$(state)}
          </text>
        </g>
        {/* comps */}
        {hasComps && (
          <g>
            <text x={L} y={yComps - 20} fontSize={12} fill="var(--green)" fontWeight={600}>
              {narrow ? "Nearby sales" : `Nearby sales, stated at ${date}`}
            </text>
            {comps.map((c) => {
              const off = excluded?.has(c.letter);
              const cy = yComps + (rowOf.get(c.letter) ?? 0) * 24;
              return (
                <g key={c.letter} opacity={off ? 0.35 : 1}>
                  {cy > yComps && <line x1={x(c.price_at_val_date)} x2={x(c.price_at_val_date)} y1={yComps - 6} y2={cy - 10} stroke="var(--ink)" strokeWidth={1} />}
                  <circle cx={x(c.price_at_val_date)} cy={cy} r={10} fill={off ? "#fff" : "var(--ink)"} stroke="var(--ink)" strokeWidth={1.5} />
                  <text x={x(c.price_at_val_date)} y={cy + 4} textAnchor="middle" fontSize={11} fontWeight={700} fill={off ? "var(--ink)" : "#fff"}>
                    {c.letter}
                  </text>
                </g>
              );
            })}
          </g>
        )}
      </svg>
  );
}
