# V1 progress (Claude, branch `claude/second-look-v1`)

Continuity log. Anyone resuming: read this first, then `docs/CLAUDE_V1_HANDOFF.md`. Resume from **Next steps**. Don't redo **Done**.

Last updated: 2026-12-05 17:25 ET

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

- Verdict now cites the nearby-sales median (`verdict.sales_say`) so the headline never contradicts part C (found on the deployed site: 7113 Sunrise Dr said "Worth a closer look" while its sales median was $12,100 above the state value). Unknown parcels return a real 404.
- `/demo`: two living-area cases computed live (material: 7113 Sunrise Dr 1,364→1,100 sq ft, $443,500→$417,300, −5.9%; little: 5010 Edgewood Rd 816→760, $422,100→$422,900, +0.2%) with synthetic worksheets in `web/public/demo-docs/`, labeled synthetic on every page.
- Card renderer `web/public/card/second-look-card.js` + fixture page `/card/index.html` (real API responses saved in `/card/fixtures/`).
- `docs/V1_CONTRACT.md`: endpoints, units, dates, versions, error codes, baseline proof, card renderer, rules Codex must keep. API sends CORS `*` (public read-only data).

- Phone review at 360: fixed 14px horizontal overflow (sales grid items forced to 100% width), squeezed table caption, masthead now two rows under 420px, overlapping map pins fanned out with a caption saying so (5cf184a).
- Impeccable finish: detector run on `web/src/app`, `web/src/components`, `web/public/card`, `web/public/demo-docs`: **0 findings on the app and card**; 4 on the synthetic worksheets (decorative aria-hidden "SYNTHETIC" watermark flagged low-contrast — intentional; table padding — minor). DESIGN.md + `.impeccable/design.json` written from the shipped CSS (scan mode; qualitative language taken from the owner's chosen direction instead of asking again).

## In progress
- Round-1 fixes all landed (05bb2e8, e5ee230, 68795fa, 06f751f, 4c2b08a). **Deployed 4c2b08a** (`/api/version` confirms); cold smoke test passed on the live origin (all pages 200, wrong ZIP → 307, unknown acct → 404, `null` POST → 400, `1e3` → 400).
- Judge round 2 done on 4c2b08a; fixes landed in 6e4e626, 18e1ca5, 8f365d8. **Deployed 8f365d8.** Round 3 (short confirmation retest, two cold judges) running.

## Next steps
1. (done) Deploy with `cd web && vercel deploy --prod --yes -e SL_COMMIT=$(git rev-parse --short HEAD)`.
2. Judge round 2 (shorter, same five assignments, cold) on the new build; fix, redeploy; log scores below.
3. Final: scorecard, deploy URL + commit, contract check, handoff sentence.

## Decisions and why
- Scenario = walk the exported trees in TypeScript (no Python hosting): deterministic, same code for site and Codex, exact parity proven.
- Features stored post-encoder so the TS scorer needs no sklearn preprocessing logic.
- Tile-free SVG comp map instead of MapLibre: no tile server, no key, no WebGL failure mode, prints cleanly; the 'WebGL fallback' requirement becomes moot.
- Visual world: paper + drop-out green form furniture + black mono ink for data; blue only for things you press; vermilion only for 'above range'. One signature element: the value line (state tick vs model range vs comps vs scenario on one axis).
- Owner-only skills not installed in this session: UI UX Pro Max, Design Taste (need `/plugin` + reload). Their upstream SKILL.md read as checklists instead (pending).

## Design skills: what each one changed
- **Impeccable** (loaded, used end to end): PRODUCT.md with the owner; concept seed → owner picked "Drop-out ink form"; surface brief with a direction contract (`.impeccable/surfaces/`); craft floor applied (44px targets, focus ring, reduced motion); detector at finish; DESIGN.md + sidecar. Concrete change: the green/ink/blue split ("if it's structure it's green, a fact is black ink, pressable is blue") and the single value-line signature came from the direction contract, replacing a generic card dashboard.
- **Frontend Design** (loaded): pushed the hero away from a big-number-plus-stat-tiles default to the live county dot field, banned tracked caps labels and "01/02/03" markers unless a real sequence (the A–F parts are kept because the result page is a sequence).
- **UI UX Pro Max** and **Design Taste**: not installed in this session (owner-only plugin install). Their upstream SKILL.md checklists were read instead and applied as checks: 44px targets, 4.5:1 text contrast (text colors on paper measured 5.8:1 to 9.7:1: green 6.2, ink-3 5.9, amber 5.8, vermilion 6.2, blue 7.7), no scroll fade-ins, skip link, breakpoints at 360/390/768/1440, no violet, boxes at most two deep. Change they drove: the phone sales table became stacked rows instead of a horizontally scrolling table.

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
- Measuring benefit (J1): no analytics by design. Proposed: an opt-in, anonymous "I filed / outcome" tally on the brief page, or a moderated usability test (time to state the value and next step) once testers are available. Not built.
- Deadline conflict: slide 5 says Sun Dec 6 12:30 PM ET; slide 13 says 12:30 AM ET Saturday night. Plan for the earlier.
- Ceremony recording (Drive) not yet reviewed; video files not in repo (gitignored `video/raw`, `video/out`).

## Judge audit log

### Round 1: build 5cf184a (deployed 2026-12-05 ~15:57 ET), five independent subagents, cold, separate browsers
| Judge | P1 fit | P2 originality | P3 execution | P4 plugin/Codex | P5 responsible | Top finding |
|---|---|---|---|---|---|---|
| 1 Homeowner (Playwright, phone) | 5 | 4 | 3 | 2 | 4 | Flagship Mill Branch comps: townhouses vs a 5-acre lot, one house counted twice |
| 2 Design & a11y (built-in browser) | 5 | 4 | 3 | 2 | 4 | **Blocker:** /county maps blank (NaN viewBox) |
| 3 Engineering (Chrome DevTools) | 5 | 4 | 4 | 4 | 4 | /county maps blank; `null` POST body → 500 |
| 4 Maryland evidence (curl + SDAT text) | 5 | 4 | 4 | 2 | 4 | Brief prints an expired deadline as the next step |
| 5 OpenAI & demo (contract + API) | 4 | 3 | 4 | 1 demo / 4 readiness | 4 | Runbook contradicts the contract; scenario API lacks the gap the site shows |

Arithmetic independently verified by judge 3: comps median and state−median (3 homes), price_at_val_date rounding (24 homes), scenario change/pct (16 homes), baseline = published (16 homes), deadlines (3 cases), tax (1).

Dispositions (fix commit in brackets once landed):
- /county maps NaN (J2 blocker, J1, J3): `flat(2)` gave point pairs. Fixed: bounds computed by walking rings.
- Area 3 petition offered for 2027 (J4, J5, J1): fixed: home reassessed for the coming Jan 1 → petition points at the following year (Jan 3 2028) with "Not for 2027" note; test added.
- Brief prints expired step, drops cautions (J4): fixed: primary never a closed route; brief prints the note and every other route with its status.
- Primary route by fixed order (J4): fixed: soonest applicable deadline leads; test added.
- Hard-coded "Area 3" (J4): fixed; test. New-owner deed-recording requirement quoted verbatim (J4); test checks quote.
- Holidays: Dec 31 observed New Year, General Election Day (J4 nit): added; test.
- `null` POST → 500 (J3): fixed → 400 invalid_json. Sqft parse now digits only (rejects `1e3`). `today` must be a real date 2020–2035 (J3 nits).
- Value line unreadable on phones (J2, J1): a second narrow drawing (380 units wide) under 560px.
- Scenario API lacked the gap the site shows (J5): added `gap` and a shared `reading` (text + `route_hint`), plus `contract: second-look/scenario@1` and `data_vintage`. The site and /demo now render `reading.text` from the API.
- Smaller area → higher estimate without warning (J3, J5): warning added when the estimate moves opposite to the size change.
- No-sales homes: note no longer blames the user (J3).
- Flagship (J1, J5): Mill Branch dropped (repeat sale of one house, townhouse comps vs a 5-acre lot). New above-range flagship **12404 Whitehall Dr, Bowie 20715** (state $604,000 vs estimate $501,000; clean single-family comps). Comps now one per address (latest sale), each carries the sold home's `use`; `verdict.caveats[]` for very large lots and different property types [e5ee230].
- Search (J1, J3): condo unit 507 found across ZIP files; bare trailing unit number; one-typo tolerance per word; street suggestions when the number is missing; out-of-county hint; clear no-match note; `/api/search` mirrors it [e5ee230].
- Brief (J2, J4): deadline box at the top of page 1, sales choices spelled out, URLs wrap, per-home title, tighter print. Full case prints ~1.4 Letter pages; home page now says "printable brief" rather than "one page" [e5ee230, 68795fa].
- Sales table cut off at 1440 (J2): fixed; table region is focusable with a label [e5ee230, 68795fa].
- Distances in miles (J1) [e5ee230]. Tax rate shown is the matching published FY2027 rate, not a back-computed one (J4) [68795fa].
- County dots color-blind (J2): "likely over-assessed" drawn 1.8× larger; "worth a look" lighter amber, so classes differ in size and lightness [68795fa].
- Home page four-up strip (J2 "template-made"): restyled as the lettered form parts the result page uses [68795fa].
- Online appeal link → https (J4); `/api/version` (J5); wrong-ZIP deep link redirects (J3); card renders `/api/search` results and routes links through `window.openai.openExternal` (J5); contract gained ChatGPT widget specifics and "contract wins over runbook" (J5) [68795fa].
- Own phone/desktop pass after deploy: value-line pins hid each other (A under B) → stacked rows; range label "80%" vs caption "83%" → "built to hold 80%, held 83%"; map pin A covered "This home" → label picks the clearest side; empty cell in phone facts grid [4c2b08a].
- README contradicted shipped behavior (tax "lower bound", §3.8 Tailwind/shadcn/WebGL, val_date-only routing): corrected.
- Not changed, with reason: one-page brief for the full case (kept 1.4 pages; deadline is on page 1, the rest is evidence the brief requires); real ChatGPT run (Codex's part, stays pending).

### Round 2: build 4c2b08a (deployed 2026-12-05 ~16:50 ET), same five roles and tools, cold
| Judge | P1 fit | P2 originality | P3 execution | P4 plugin/Codex | P5 responsible | Top finding |
|---|---|---|---|---|---|---|
| 1 Homeowner (Playwright, 390/360) | 8 | 7 | 8 | 6 | 8 | Condo verdict says sales "also" come in lower when they disagree; Edgewood 760 and 900 both +$800 |
| 2 Design & a11y (built-in browser) | 9 | 8 | 8 | 7 | 8 | /county weakest screen (titles below maps, unordered ramp, suspect ZIPs lead); home dot field overstates 4% red |
| 3 Engineering (Chrome DevTools + curl) | 8 | 8 | 8 | 7 | 8 | Card drops `reading.text` + warnings; API silently drops bad dates |
| 4 Maryland evidence (curl + SDAT pages) | 9 | 8 | 8 | 6 | 8 | **Area 1 at today=2027-01-05 offered a petition for its own reassessment year (2028)** |
| 5 OpenAI & demo (contract + API) | 8 | 7 | 8 | 2 demo / 7 readiness | 8 | Card drops scenario interpretation; parcel leaks raw tax figure/last sale; runbook Task 3 prompt contradicts contract |

All round-1 findings retested fixed by their judges (J3 "headline vs selection" fixed by disclosure). Arithmetic re-verified by J3 (comps median, scenario change/pct/gap, deadlines for 5 notice/purchase cases, tax), J4 (all three tax rates against the SDAT PDF; five rule quotes character for character), J5 (8 card fixtures = live API field for field).

Round-2 dispositions (commit in brackets once landed):
- Area 1 January rollover (J4 major): petition year now skips any year the home is reassessed for; an Area 1 home in January 2027 leads with "Appeal your next reassessment notice" (Jan 1, 2028) and its petition is Jan 2, 2029 "Not for 2028". The old test had encoded the bug; replaced; 4 tests added.
- `cycle.reassessed_for` mislabeled (J4): now the home's own reassessment Jan 1; new `season_reassessment` for the season's. Tested.
- Old notice treated as current (J1 F4): conflict when the notice date is over a year old. Tested.
- New-owner caution wording (J4 nit): fixed.
- Card drops `reading.text`, `gap`, warnings, route hint (J5 F1, J3 #1): card renders all of them from the API; /demo and /brief show warnings and the reading.
- Card "No result to show" for bare errors / scenario-only (J5 F3): fixed; `routes.conflicts` shown on the card.
- `parcel` leaked `est_excess_tax_yr`, last sale, internal comp indexes (J5 F2): only documented fields leave the server; privacy test added.
- Verdict said sales "also" come in lower when the model said in line (J1 F1, condo 17213562279): sales sentence now depends on what the model said; headline "Our model says in line; the sales come in lower". Tested [18e1ca5].
- Scenario reading could talk people out of a correction (J1 F3): an entered area 10%+ below the record reads "still worth asking SDAT to correct" and `route_hint: error_review`, whatever the model does. Threshold 10% (not 5%) because a 5–8% gap is typically interior vs exterior measuring (the Edgewood demo). Model "steps" explained; Edgewood keeps its opposite-direction warning. Tested [18e1ca5].
- /county weakest screen (J2 major): titles above maps, single-hue ramps ordered light→dark (vermilion for flags, green for Homestead), ZIPs with < 500 homes or median value < $50,000 hatched as "too little data" and listed last with a "thin" tag, one-decimal percentages, keyboard-scrollable table, map height capped [18e1ca5].
- Home dot field overstated red (J2 major): over-assessed dots 1.15× (was 1.8×); class still darkest, so it reads without hue [18e1ca5].
- Deadline two screens down on phones (J1, J2, J3 nits): "Your next step" strip under the address links to part B with route + date or "needs one date from you" [18e1ca5].
- Search (J1 F6, J3 #3, #10): "#507" parsed; condo buildings list numbered units before parking/storage and ask for the unit; `more` flag; 11-digit account number finds the home (site + API). Tested [18e1ca5].
- /brief wrong ZIP 404 (J3 #4): redirects like /home. "(part D)" (J3, J4) and "part C" cross-references removed from API text. "0.0 mi" → "under 0.1 mi" (J1, J2). Duplicate "closed on" in brief (J1). Print chart 70% → 100% width, form link printed as a short label (J2) [18e1ca5, 8f365d8].
- PUT etc. returned empty 405 (J3 #8): JSON `method_not_allowed` on every API route [18e1ca5].
- Tax $1,618 vs $103,000 × 1.57 = $1,617 (J2, J3): `est_tax_per_year` = excess × published rate, rounded [18e1ca5].
- Label collisions (J2): scenario label flips to the far side of the state tick; ring labels on the diagonal farthest from pins; "This home" avoids ring labels [18e1ca5].
- Card not phone-ready (J1 F5): rows wrap, chart drawn at the card's real width (12px labels at 360); fixture page states capture date for "days left" [18e1ca5].
- Privacy wording (J4 F3): method page and date form now say dates go into the page address, are sent when the page or brief loads, are not stored, and host logs include page addresses [18e1ca5].
- One demo document, `/demo-docs/` 404 (J5 F4): second independent synthetic source for Sunrise (appraisal excerpt, 1,100 above grade) + `/demo-docs/` index; contract lists both [18e1ca5].
- Contract (J5 F5 + all of the above): `outside`, `more`, account search, cycle fields, date conflicts, tax formula, parcel field whitelist, 405s, reading threshold, card behavior. Runbook Task 3 gets a "contract wins" banner (J5) [18e1ca5].
- J3 #2 "API silently drops bad dates": verified it doesn't: `routes.conflicts[]` explains malformed and future dates; now documented and shown on the card. Invalid `today` is ignored and visible via `routes.as_of` (documented).
- Not changed, with reason: J3 #7 (URL briefly loses `&sqft=` on reload while the scenario re-runs; harmless, restored in < 1 s). J1 "measure real benefit": no tracking by design (privacy); proposed measure in Open issues. J5 demo score for P4 stays low until Codex records the ChatGPT run (out of Claude's scope).
