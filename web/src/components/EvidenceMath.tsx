// The evidence math from the Second Look ChatGPT app, on the site: the gap as an equation, and the model's
// 80% ranges side by side with their exact endpoints. Every figure is an API figure; the only arithmetic here
// is the baseline gap (state value minus model value, both from the evidence) and placement on a track.

const usd = (n: number) => `$${Math.round(Math.abs(n)).toLocaleString("en-US")}`;
const signed = (n: number) => (n > 0 ? `+${usd(n)}` : n < 0 ? `−${usd(n)}` : "$0");

export interface RangeRow {
  name: string;
  value: number;
  lo: number;
  hi: number;
  alt?: boolean;
}

export function GapEquation({
  state,
  model,
  scenarioGap,
  compact = false,
}: {
  state: number;
  model: number;
  /** the scenario API's own gap fields, when a scenario has run */
  scenarioGap?: { before: number; after: number; label: string } | null;
  compact?: boolean;
}) {
  const gap = state - model;
  return (
    <div className={compact ? "eq compact" : "eq"}>
      <div className="eq-row" role="group" aria-label={`State's value ${usd(state)} minus Second Look's estimate ${usd(model)} equals a gap of ${signed(gap)}`}>
        <div className="eq-term">
          <span className="ink">State&rsquo;s value</span>
          <b className="ink">{usd(state)}</b>
        </div>
        <span className="eq-op" aria-hidden="true">
          −
        </span>
        <div className="eq-term">
          <span className="ink">Our estimate</span>
          <b className="ink">{usd(model)}</b>
        </div>
        <span className="eq-op" aria-hidden="true">
          =
        </span>
        <div className="eq-term gap" data-sign={gap > 0 ? "pos" : gap < 0 ? "neg" : "zero"}>
          <span className="ink">Gap</span>
          <b className="ink">{signed(gap)}</b>
        </div>
      </div>
      {scenarioGap && (
        <p className="eq-after ink">
          <span>{scenarioGap.label}</span>
          <b>{signed(scenarioGap.before)}</b>
          <svg viewBox="0 0 24 12" aria-hidden="true">
            <path d="M1 6h20m-5-4 5 4-5 4" />
          </svg>
          <b>{signed(scenarioGap.after)}</b>
        </p>
      )}
    </div>
  );
}

export function RangeCompare({ state, rows, median, date }: { state: number; rows: RangeRow[]; median?: number | null; date: string }) {
  const all = [state, ...rows.flatMap((r) => [r.lo, r.hi, r.value]), ...(median != null ? [median] : [])];
  const lo = Math.min(...all);
  const span = Math.max(Math.max(...all) - lo, 1);
  const at = (n: number) => `${(3 + ((n - lo) / span) * 94).toFixed(2)}%`;
  const inside = rows.every((r) => r.lo <= state && state <= r.hi);
  return (
    <figure className="ranges">
      <figcaption className="ink">
        Values as of {date}. The dashed line is the state&rsquo;s value, {usd(state)}.
      </figcaption>
      {rows.map((r) => (
        <div key={r.name} className={r.alt ? "rg alt" : "rg"}>
          <div className="rg-top">
            <b>{r.name}</b>
            <span className="ink">{usd(r.value)}</span>
          </div>
          <div className="rg-track" aria-hidden="true">
            <i className="rg-band" style={{ left: at(r.lo), right: `calc(100% - ${at(r.hi)})` }} />
            <i className="rg-dot" style={{ left: at(r.value) }} />
            <i className="rg-state" style={{ left: at(state) }} />
            {median != null && <i className="rg-med" style={{ left: at(median) }} />}
          </div>
          <div className="rg-ends ink">
            <span>80% range</span>
            <span>
              {usd(r.lo)} to {usd(r.hi)}
            </span>
          </div>
        </div>
      ))}
      {median != null && (
        <p className="rg-note ink">
          <i aria-hidden="true" /> Nearby sales median at the valuation date: {usd(median)}
        </p>
      )}
      {rows.length > 1 && inside && <p className="rg-note">The state&rsquo;s value sits inside both ranges.</p>}
    </figure>
  );
}
