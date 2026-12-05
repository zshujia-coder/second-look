import type { IndexSeries } from "./types";

/** ISO date (YYYY-MM-DD) -> epoch ms at UTC midnight, the same instant pandas uses for a naive date. */
export function dateMs(iso: string): number {
  const [y, m, d] = iso.slice(0, 10).split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

/** log index at a date: linear interpolation between quarter midpoints, held flat outside (np.interp). */
export function logAt(ix: IndexSeries, iso: string): number {
  const t = dateMs(iso);
  const x = ix.mid_ms;
  const y = ix.logq;
  if (t <= x[0]) return y[0];
  if (t >= x[x.length - 1]) return y[y.length - 1];
  let lo = 0;
  let hi = x.length - 1;
  while (hi - lo > 1) {
    const mid = (lo + hi) >> 1;
    if (x[mid] <= t) lo = mid;
    else hi = mid;
  }
  return y[lo] + ((t - x[lo]) * (y[hi] - y[lo])) / (x[hi] - x[lo]);
}

/** Multiply a price observed at `from` by this to state it at `to`. */
export function indexFactor(ix: IndexSeries, to: string, from: string): number {
  return Math.exp(logAt(ix, to) - logAt(ix, from));
}
