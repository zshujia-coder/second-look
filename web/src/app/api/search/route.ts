import { search } from "@/lib/server/api";

// GET /api/search?q=5010 edgewood rd 20740
export function GET(req: Request) {
  const q = (new URL(req.url).searchParams.get("q") || "").slice(0, 120);
  if (q.trim().length < 3) return Response.json({ ok: false, error: "too_short", message: "Type at least a street name." }, { status: 400 });
  return Response.json(search(q), { headers: { "Cache-Control": "no-store" } });
}
