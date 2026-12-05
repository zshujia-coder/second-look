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
  }, today && /^\d{4}-\d{2}-\d{2}$/.test(today) ? today : undefined);
  return Response.json(r, { status: r.ok ? 200 : 404, headers: { "Cache-Control": "no-store" } });
}
