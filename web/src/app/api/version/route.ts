import { DATA_VINTAGE } from "@/lib/evidence";
import { model } from "@/lib/server/store";

// GET /api/version: what is deployed. SL_COMMIT is set at deploy time (vercel deploy -e SL_COMMIT=$(git rev-parse --short HEAD)).
export function GET() {
  return Response.json(
    {
      ok: true,
      commit: process.env.SL_COMMIT || process.env.VERCEL_GIT_COMMIT_SHA?.slice(0, 7) || "dev",
      branch: "claude/second-look-v1",
      contracts: { evidence: "second-look/evidence@1", scenario: "second-look/scenario@1", card: "card@1" },
      model_version: model().version,
      data_vintage: DATA_VINTAGE,
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

// any other method: a JSON error, like every other error from this API
const methodNotAllowed = () =>
  Response.json({ ok: false, error: "method_not_allowed", message: "Use GET." }, { status: 405, headers: { Allow: "GET" } });
export { methodNotAllowed as PUT, methodNotAllowed as PATCH, methodNotAllowed as DELETE };
