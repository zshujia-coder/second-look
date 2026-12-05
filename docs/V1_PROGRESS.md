# V1 progress (Claude, branch `claude/second-look-v1`)

Continuity log. Anyone resuming: read this first, then `docs/CLAUDE_V1_HANDOFF.md`. Resume from **Next steps**. Don't redo **Done**.

Last updated: 2026-12-05 15:30 ET

## Done
- Repo cloned, branch tracked, push dry-run OK, Vercel CLI logged in.
- Read the brief, README, CONTRACT, CHANGES, OPENAI_RUNBOOK, deck (text extracted; slides 5, 7, 12, 13).
- Inventory: the repo has **no web app code**. `web/` held only `public/data/` (109 MB, 47 ZIP shards). README §3.8 describes a Next.js app that was never committed. Teammate branches `shrub`/`shugga` are older than `main` and have no frontend.
- Re-pulled SDAT open data (316,039 rows, 2026-12-05 15:13 ET) into `pipeline/raw/` (gitignored).
- `pipeline/export_scorer.py`: retrains production model A with the pipeline's own code, exports the trees to `web/scorer/avm-a.json` (362 trees, 1.3 MB) and encoded per-parcel inputs to `web/scorer/features/<zip>.json`. Proof in `pipeline/out/scorer_check.json`: tree walk = sklearn predict to 3e-14; **249,113 of 249,145** published `model_value`s reproduced exactly at $100 precision. The 32 that differ (records changed between builds) are listed in `web/scorer/baseline-mismatch.json`; the scenario is not offered for them.
- Skills: Frontend Design and Impeccable loaded. PRODUCT.md written (owner confirmed). Visual direction chosen by owner: **Drop-out ink form** (Impeccable concept-seed, seed:4ee6b798ac5bb77a).
- Next.js 16.5 + TS scaffold in `web/` (no Tailwind; plain CSS tokens), vitest, maplibre-gl.

## In progress
- Building the app: search → result (value line, comps map/table, routes/deadline, living-area scenario, comp stress test) → print brief; methods page; county map.

## Next steps
1. Data build script: split ZIP shards into small street buckets for phones.
2. TS scorer (`web/src/lib/scorer.ts`) + `/api/parcel`, `/api/scenario` routes + vitest parity tests against `scorer_check`.
3. Decision tree for official routes (`web/src/lib/routes.ts`) from `pipeline/facts.py` + meta.
4. UI, deploy to Vercel, judge passes.

## Decisions and why
- Scenario = walk the exported trees in TypeScript (no Python hosting): deterministic, same code for site and Codex, exact parity proven.
- Features stored post-encoder so the TS scorer needs no sklearn preprocessing logic.
- Owner-only skills not installed in this session: UI UX Pro Max, Design Taste (need `/plugin` + reload). Their upstream SKILL.md read as checklists instead (pending).

## Scorecard (internal practice score, not official)
| Priority | Score | Evidence | Next move |
|---|---|---|---|
| Problem & track fit | 4 | Strong research + data; no usable product yet | Ship search→result→next step |
| Originality & impact | 4 | Scenario engine proven exact offline | Expose it in UI |
| Execution | 2 | No app yet | Build + deploy |
| Plugin & Codex use | 2 | Contract not yet published | Publish contract + card renderer |
| Responsible design & clarity | 5 | Pipeline honesty, privacy tests | Carry into UI |

## Deploy
- URL: not yet deployed.

## Open issues
- Deadline conflict: slide 5 says Sun Dec 6 12:30 PM ET; slide 13 says 12:30 AM ET Saturday night. Plan for the earlier.
- Ceremony recording (Drive) not yet reviewed; video files not in repo (gitignored `video/raw`, `video/out`).
