import { getScenario } from "@/lib/server/api";
import { ACCT_RE } from "@/lib/server/store";

// GET  /api/scenario?acct=17010004275&living_area_sqft=1200
// POST /api/scenario  {"acct":"17010004275","living_area_sqft":1200}
function handle(acct: unknown, sqft: unknown) {
  if (typeof acct !== "string" || !ACCT_RE.test(acct)) {
    return Response.json({ ok: false, error: "invalid_acct", message: "acct must be the 11-digit SDAT account number." }, { status: 400 });
  }
  // a whole number of square feet: digits only (thousands commas allowed), no exponents or decimals
  const raw = typeof sqft === "number" ? String(sqft) : String(sqft ?? "").trim();
  const n = /^\d{1,3}(,\d{3})*$|^\d+$/.test(raw) ? Number(raw.replace(/,/g, "")) : NaN;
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
    const j: unknown = await req.json();
    if (j === null || typeof j !== "object" || Array.isArray(j)) throw new Error("not an object");
    body = j as typeof body;
  } catch {
    return Response.json({ ok: false, error: "invalid_json", message: "Send JSON: {\"acct\": \"...\", \"living_area_sqft\": 1200}." }, { status: 400 });
  }
  return handle(body.acct, body.living_area_sqft);
}
export function OPTIONS() {
  return new Response(null, { status: 204 });
}

// any other method: a JSON error, like every other error from this API
const methodNotAllowed = () =>
  Response.json({ ok: false, error: "method_not_allowed", message: "Use GET, POST." }, { status: 405, headers: { Allow: "GET, POST, OPTIONS" } });
export { methodNotAllowed as PUT, methodNotAllowed as PATCH, methodNotAllowed as DELETE };
