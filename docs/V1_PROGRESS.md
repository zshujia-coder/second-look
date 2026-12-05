# V1 progress (Claude, branch `claude/second-look-v1`)

Continuity log. Anyone resuming: read this first, then `docs/CLAUDE_V1_HANDOFF.md`. Resume from **Next steps**. Don't redo **Done**.

Last updated: 2026-12-05 15:50 ET

## Done
- Repo cloned, branch tracked, push dry-run OK, Vercel CLI logged in.
- Read the brief, README, CONTRACT, CHANGES, OPENAI_RUNBOOK, deck (text extracted; slides 5, 7, 12, 13).
- Inventory: the repo has **no web app code**. `web/` held only `public/data/` (109 MB, 47 ZIP shards). README §3.8 describes a Next.js app that was never committed. Teammate branches `shrub`/`shugga` are older than `main` and have no frontend.
- Re-pulled SDAT open data (316,039 rows, 2026-12-05 15:13 ET) into `pipeline/raw/` (gitignored).
- `pipeline/export_scorer.py`: retrains production model A with the pipeline's own code, exports the trees to `web/scorer/avm-a.json` (362 trees, 1.3 MB) and encoded per-parcel inputs to `web/scorer/features/<zip>.json`. Proof in `pipeline/out/scorer_check.json`: tree walk = sklearn predict to 3e-14; **249,113 of 249,145** published `model_value`s reproduced exactly at $100 precision. The 32 that differ (records changed between builds) are listed in `web/scorer/baseline-mismatch.json`; the scenario is not offered for them.
- Skills: Frontend Design and Impeccable loaded. PRODUCT.md written (owner confirmed). Visual direction chosen by owner: **Drop-out ink form** (Impeccable concept-seed, seed:4ee6b798ac5bb77a).
- Next.js 16.5 + TS scaffold in `web/` (no Tailwind; plain CSS tokens), vitest.
- Data build (`web/scripts/build-data.mjs`, runs before dev/build): ZIP shards split into ~120 KB street buckets under `public/d/` (generated, not committed) so a phone loads one small file, plus the county dot field (`field.bin`).
- Deterministic logic in `web/src/lib/`: `scorer.ts` (tree walk + index), `comps.ts` (sales moved to the valuation date; stress test), `routes.ts` (decision tree: notice appeal, Petition for Review with rollover, new-owner appeal, error review; MD holidays; weekend roll; asks the smallest missing fact), `evidence.ts` (one contract object `second-look/evidence@1`), `address.ts`.
- API: `/api/search`, `/api/parcel`, `/api/scenario` (server reads the same static files + scorer).
- UI: home (search + county dot field + three example homes), result page (value line, next step with deadline, sales table + tile-free map + stress test, living-area scenario, tax secondary), print brief `/brief/...`, `/method`, `/county` (two choropleths, Homestead aggregate with disclosure + official self-check link), not-found with search.
- Tests: 33 passing (scorer parity in 4 ZIPs, comps alignment, official quotes word-for-word, deadline cases incl. Jan 4 2027 / Jan 3 2028 / holidays / rollover, privacy keys). Lint + typecheck clean. Production build clean (fs reads marked `turbopackIgnore`; data included explicitly via `outputFileTracingIncludes`).

## In progress
- Deploying to Vercel (project root `web/`).

## Next steps
1. Deploy, smoke-test signed-out, reload deep route, record URL + commit here.
2. `docs/V1_CONTRACT.md` for Codex + standalone card renderer (`web/public/card/`) + fixture from real scenario output.
3. Scenario demo pair (material change / little change) + clearly labeled synthetic supporting documents.
4. Responsive / keyboard / print / reduced-motion review; Impeccable finish (detector, DESIGN.md).
5. Five judge passes on the deployed URL, fix, redeploy, second round; audit log below.

## Decisions and why
- Scenario = walk the exported trees in TypeScript (no Python hosting): deterministic, same code for site and Codex, exact parity proven.
- Features stored post-encoder so the TS scorer needs no sklearn preprocessing logic.
- Tile-free SVG comp map instead of MapLibre: no tile server, no key, no WebGL failure mode, prints cleanly; the 'WebGL fallback' requirement becomes moot.
- Visual world: paper + drop-out green form furniture + black mono ink for data; blue only for things you press; vermilion only for 'above range'. One signature element: the value line (state tick vs model range vs comps vs scenario on one axis).
- Owner-only skills not installed in this session: UI UX Pro Max, Design Taste (need `/plugin` + reload). Their upstream SKILL.md read as checklists instead (pending).

## Scorecard (internal practice score, not official)
| Priority | Score | Evidence | Next move |
|---|---|---|---|
| Problem & track fit | 4 | Search → result → dated next step works locally | Deploy; judge pass |
| Originality & impact | 4 | Scenario live in UI (816→1150 sq ft: $422,100 → $454,800) | Demo pair + docs |
| Execution | 3 | Local build/tests green; not deployed | Deploy + device review |
| Plugin & Codex use | 2 | Contract not yet published | Publish contract + card renderer |
| Responsible design & clarity | 5 | Pipeline honesty, privacy tests | Carry into UI |

## Deploy
- URL: https://second-look-flax.vercel.app (Vercel project `second-look`, root `web/`, deployed with the local CLI from branch `claude/second-look-v1`). The bare `second-look.vercel.app` belongs to someone else.
- First deploy (668a615) served static pages but every server route 500'd: the trace exclude `@swc/**` also removed `@swc/helpers`, which Next loads at boot. Fixed by excluding only `@swc/core*`.
- Smoke test signed-out (curl, no cookies): `/`, `/method`, `/county`, `/home/...` deep links, `/brief/...`, `/api/search|parcel|scenario` all 200; invalid inputs 400.

## Open issues
- Deadline conflict: slide 5 says Sun Dec 6 12:30 PM ET; slide 13 says 12:30 AM ET Saturday night. Plan for the earlier.
- Ceremony recording (Drive) not yet reviewed; video files not in repo (gitignored `video/raw`, `video/out`).
