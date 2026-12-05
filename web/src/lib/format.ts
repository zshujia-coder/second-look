export const NM = "not measured";

export const usd = (x: number | null | undefined, digits = 0) =>
  x == null || !Number.isFinite(x) ? NM : x.toLocaleString("en-US", { style: "currency", currency: "USD", maximumFractionDigits: digits, minimumFractionDigits: digits });

export const usdCompact = (x: number | null | undefined) => {
  if (x == null || !Number.isFinite(x)) return NM;
  const a = Math.abs(x);
  if (a >= 1e9) return `${x < 0 ? "−" : ""}$${(a / 1e9).toFixed(2)}B`;
  if (a >= 1e6) return `${x < 0 ? "−" : ""}$${(a / 1e6).toFixed(1)}M`;
  if (a >= 1e4) return `${x < 0 ? "−" : ""}$${Math.round(a / 1e3)}k`;
  return usd(x);
};

export const int = (x: number | null | undefined) => (x == null || !Number.isFinite(x) ? NM : Math.round(x).toLocaleString("en-US"));

/** A share 0–1 shown as a percentage. */
export const pct = (x: number | null | undefined, digits = 1) => (x == null || !Number.isFinite(x) ? NM : `${(x * 100).toFixed(digits)}%`);

/** A value already in percent units. */
export const pctRaw = (x: number | null | undefined, digits = 2) => (x == null || !Number.isFinite(x) ? NM : `${x > 0 ? "+" : x < 0 ? "−" : ""}${Math.abs(x).toFixed(digits)}%`);

export const fixed = (x: number | null | undefined, digits = 3) => (x == null || !Number.isFinite(x) ? NM : x.toFixed(digits));

export const longDate = (iso: string | null | undefined) => {
  if (!iso) return NM;
  const m = iso.match(/^(\d{4})[-.](\d{2})[-.](\d{2})/);
  if (!m) return iso;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric", timeZone: "UTC" });
};

export const shortDate = (iso: string | null | undefined) => {
  if (!iso) return NM;
  const m = iso.match(/^(\d{4})[-.](\d{2})[-.](\d{2})/);
  if (!m) return iso;
  return new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])).toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric", timeZone: "UTC" });
};

export const isNum = (x: unknown): x is number => typeof x === "number" && Number.isFinite(x);
