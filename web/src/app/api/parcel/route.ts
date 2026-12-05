import { getEvidence } from "@/lib/server/api";
import { ACCT_RE } from "@/lib/server/store";

// GET /api/parcel?acct=17010004275[&zip=20740][&notice_date=YYYY-MM-DD][&purchase_date=YYYY-MM-DD][&today=YYYY-MM-DD]
export function GET(req: Request) {
  const u = new URL(req.url);
  const acct = (u.searchParams.get("acct") || "").trim();
  if (!ACCT_RE.test(acct)) {
    return Response.json({ ok: false, error: "invalid_acct", message: "acct must be the 11-digit SDAT account number, e.g. 17010004275." }, { status: 400 });
  }
  const today = u.searchParams.get("today");
  const r = getEvidence(acct, u.searchParams.get("zip"), {
    notice_date: u.searchParams.get("notice_date"),
    purchase_date: u.searchParams.get("purchase_date"),
  }, validToday(today));
  return Response.json(r, { status: r.ok ? 200 : 404, headers: { "Cache-Control": "no-store" } });
}

/** `today` pins the clock for demos and tests: a real calendar date between 2020 and 2035, else the real date. */
function validToday(t: string | null): string | undefined {
  if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(t)) return undefined;
  const d = new Date(t + "T00:00:00Z");
  if (Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== t) return undefined;
  const y = d.getUTCFullYear();
  return y >= 2020 && y <= 2035 ? t : undefined;
}

// any other method: a JSON error, like every other error from this API
const methodNotAllowed = () =>
  Response.json({ ok: false, error: "method_not_allowed", message: "Use GET." }, { status: 405, headers: { Allow: "GET" } });
export { methodNotAllowed as PUT, methodNotAllowed as PATCH, methodNotAllowed as DELETE };
