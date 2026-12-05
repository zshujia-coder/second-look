import { getScenario } from "@/lib/server/api";
import { ACCT_RE } from "@/lib/server/store";

// GET  /api/scenario?acct=17010004275&living_area_sqft=1200
// POST /api/scenario  {"acct":"17010004275","living_area_sqft":1200}
function handle(acct: unknown, sqft: unknown) {
  if (typeof acct !== "string" || !ACCT_RE.test(acct)) {
    return Response.json({ ok: false, error: "invalid_acct", message: "acct must be the 11-digit SDAT account number." }, { status: 400 });
  }
  const n = typeof sqft === "number" ? sqft : Number(String(sqft ?? "").replace(/,/g, ""));
  const r = getScenario(acct, n);
  const status = r.ok ? 200 : r.error === "not_found" ? 404 : r.error === "invalid_living_area" ? 400 : 422;
  return Response.json(r, { status, headers: { "Cache-Control": "no-store" } });
}
export function GET(req: Request) {
  const u = new URL(req.url);
  return handle(u.searchParams.get("acct"), u.searchParams.get("living_area_sqft"));
}
export async function POST(req: Request) {
  let body: { acct?: unknown; living_area_sqft?: unknown } = {};
  try {
    body = await req.json();
  } catch {
    return Response.json({ ok: false, error: "invalid_json", message: "Send JSON: {\"acct\": \"...\", \"living_area_sqft\": 1200}." }, { status: 400 });
  }
  return handle(body.acct, body.living_area_sqft);
}
export function OPTIONS() {
  return new Response(null, { status: 204 });
}
