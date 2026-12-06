# V1 progress (Claude, branch `claude/second-look-v1`)

Continuity log. Anyone resuming: read this first, then `docs/CLAUDE_V1_HANDOFF.md`. Resume from **Next steps**. Don't redo **Done**.

Last updated: 2026-12-05 18:10 ET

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

## Frontend redesign: "the county at night" (a0d72c8 + docs)
- Owner asked for a full frontend redesign with Google Research's Language Explorer as a very tight inspiration (dark ground, particle body as the page, fly-to detail, bento cells, mono micro-labels), 3D, motion and better colours. Product truth, URLs, API, card renderer, fixtures and logic are unchanged (API untouched, so `/card` fixtures stay valid).
- New: `web/src/components/CountyScene.tsx` (three.js, dynamic-imported): 150k sampled modeled homes as additive point sprites from `/d/scene.bin` (5 bytes each, built by `scripts/build-data.mjs`). Height and ember/gold warmth = state value / model ratio (published flag thresholds); ZIP outlines from `zips.geojson`; percent loader; particles settle from above; slow orbit; mouse/pen drag (touch scrolls); zoom pill; pauses offscreen/hidden tab; reduced motion = static, instant camera; WebGL-absent fallback line.
- Home: full-bleed scene, light 5rem headline, pill search, verdict-dotted example chips, legend + mono county overview (4.0% well above, 11.3% worth a look, from the sample) + caption; below: "One home, start to finish" (A–F list beside a live Part A specimen of Whitehall Dr rendered from the real evidence) and three proof sentences.
- Result: sticky scene column (≥1180px) flown to the home with a beacon, pulse ring and lettered sales; row hover/focus lights its sale; right column of panels; breadcrumb; bento fact cells; sales table stacks by container width; the SVG comp map is hidden on wide screens (the scene places the sales) and kept on narrower ones.
- World: night #050608, panels #0b0d12, hairlines, Albert Sans light display + Red Hat Mono data, periwinkle #8fb0ff actions/focus, ember #ff7a45 / gold #f2c46b verdicts, beacon #ffd2b0. Brief is a white `.paper` sheet; print re-declares light tokens. DESIGN.md rewritten; surface brief direction contract updated (seed: none, pinned by the owner's words).
- Checks: typecheck, lint, 56 tests, build clean; Impeccable detector 0 findings on changed files; renders checked at 1440×900 and 390×844 (no horizontal overflow), search keyboard path (type → Enter opens the home), reduced motion, county/brief/method pages; live deploy verified at a0d72c8.
- Rubric pass on the redesign (owner: "the point has to be abundantly clear… prove how this can be genuinely useful… quickly as you open the website"): the hero lede now names the user first; the corner readout became "Why check" (209,608 owner-occupied homes; 1 in 3 2026 sales had a state value above the price; 75% of our flags confirmed by 2026 sales; 4.0% well above our estimate now; 45 days to appeal a notice: all from meta.json / SDAT quotes); the first scroll is "Who this is for, and where they get stuck" (user / stuck point / outcome), matching rubric slide 7 and "Problem & track fit".
- Finish review ran in this session (no separate reviewer agent), so it is not independent: a fresh judge pass on the new UI is still owed.

## In progress
- Nothing. Redesign deployed; ChatGPT integration is with Codex.

## Next steps
0. Independent judge pass on the redesigned UI (phone 360/390, keyboard, screen reader, low-end GPU).
1. Codex: build the ChatGPT integration on `docs/V1_CONTRACT.md` (+ independent read-only judge passes on the deployed URL).
2. Claude: fix whatever Codex's judge passes find, retest, redeploy; then judge the combined release again (brief §5, Plugin & Codex row).
3. Optional: a small timed usability comparison if testers are available (brief §5, Originality row).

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

## Scorecard (internal practice score, not official), after round 3 on 8f365d8 + fixes to 1a8ce0e
| Priority | Score | Evidence | Next move toward 10 |
|---|---|---|---|
| Problem & track fit | 9 | Round 3: both judges 9. Every result opens with "Your next step" + date; routes correct for Areas 1/2/3 across the January rollover; one-question asks for missing dates; condo, typo, unit+ZIP, account-number search all work | A first-time tester narrating the value unaided (not yet run) |
| Originality & impact | 8 | Real model re-run in the browser and API (249,113/249,145 exact baselines); 13% overstatement still points to a record correction; opposite-direction moves warned; two independent synthetic sources for the material case | Timed usability comparison with real testers (none available) |
| Execution | 9 | Round 3: 8 and 9. Cold loads 0.1–0.6 s; deep links, wrong-ZIP redirects, 404s, JSON errors on every route; 56 tests, lint, typecheck, build clean; no overflow at 360; print brief deadline on page 1 | Brief to exactly one Letter page for the full case (now ~1.2–2 pages) |
| Plugin & Codex use | 8 readiness / demo pending | Contract matches live API field for field (judge 3 R3); card renders evidence, scenario reading/gap/warnings, search, conflicts and errors; fixtures byte-identical to live; `/api/version`; CORS; runbook defers to contract | Codex builds and records the ChatGPT run; combined release re-judged |
| Responsible design & clarity | 9 | Round 3: both 9. SDAT quotes verbatim; stale SDAT sentence annotated; tax labeled neither saving nor lower bound with exact arithmetic; Homestead aggregate-only; parcel output whitelisted (test); privacy text matches behavior | Opt-in benefit measure that respects privacy |

## Deploy
- **Current:** https://second-look-flax.vercel.app, redesign deployed at a0d72c8 (`GET /api/version`); this docs commit adds DESIGN.md and the log only. Deploy command: `cd web && vercel deploy --prod --yes -e SL_COMMIT=$(git rev-parse --short HEAD)`.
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

### Round 3: confirmation on 8f365d8, two cold judges
| Judge | P1 | P2 | P3 | P4 | P5 | Retests |
|---|---|---|---|---|---|---|
| UI (Playwright, 360/390/1440, print PDF) | 9 | 9 | 8 | 8 | 9 | 9/9 fixed |
| API & evidence (curl + card in node) | 9 | 8 | 9 | 8 demo / 8 readiness | 9 | 10/10 fixed |

New round-3 findings and dispositions:
- Unit + mailing ZIP (`... #507 20740`) returned parking units: search retries without the ZIP and says where SDAT files the unit (site + API) [dd10d2e].
- `more` wrong for long streets: now true whenever matches exceed the 10 shown [dd10d2e].
- Old notice (2025-10-01) took over the primary route: a notice > 1 year old is flagged and not used; the step keeps asking for the current date. Tested [dd10d2e].
- Area 3 in Jan 2027 told "this season's window closed": now "Not for 2027 ...". Tested [dd10d2e].
- SDAT's Area 2 sentence says "reassessed again January 1, 2026": verbatim quote kept, `cycle.area_quote_note` explains it is out of date. Tested [dd10d2e].
- Notice-date box re-routed on every keystroke and accepted year 0202: date boxes commit only a complete date from 2000 to today (verified in a browser: typing 12/01/2026 changes the URL once); the route API rejects years before 2000. Tested [1a8ce0e].
- Printed value line had an unlabeled estimate diamond: labeled on the wide drawing [1a8ce0e]. Repeated "Second Look's model" wording trimmed [1a8ce0e].
- Not changed: "59% of homes flagged at this level or higher" wording (accurate; nit); duplicate building under two ZIPs and "Unit Tr 7 7" (SDAT's own records); 5px clearance between scenario label and state tick at 360 (no overlap).

Zero known blocking defects on the demo paths. Every judge finding across three rounds has a disposition above.

## 2026-12-05: county clarity, scroll story, evidence math (in progress)
- 3D scene: the county now sits on a slab with a glowing rim, traced from the modeled homes in build-data.mjs and written to public/d/outline.json. It is not a legal boundary, and the page says so. Town labels come from ZIP centroids, and neighbouring counties, DC and Virginia are labelled too. A north marker turns with the camera, and ZIP lines are clipped to the land.
- Home page: one fixed scene behind a scroll story (Story.tsx). Each chapter sets a camera shot: orbit, plan, ember emphasis, a fly-in to Whitehall, and that home's sale prices as heights. The page also has a chapter rail and reveal-on-scroll motion, and reduced motion is respected.
- Codex's evidence math is now on the site (EvidenceMath.tsx): the GapEquation and RangeCompare. Part A of a result shows the gap equation plus "Sale prices as heights" and "Top-down" scene toggles. Part D shows the two ranges with exact endpoints.
- Still to do: an /about page (the home page links /about#chatgpt); restyling method, county, demo, demo-docs, card/index.html and not-found; screenshots at 1440 and 390; the detector; a deploy.

## 2026-12-05 (later): every page in the new world, local help pages
- New pages:
  - **/about:** what Second Look is, who it's for (Bowie, College Park, Fort Washington, housing counselors), what it isn't, and how to add the ChatGPT app.
  - **/appeal:** the four official routes in SDAT's words, a notice or transfer deadline calculator with §1-303 rollover, the three-area reassessment calendar, what to bring, and the office.
  - **/county/[zip]:** 32 static ZIP pages with comparison bars against the county, the ZIP highlighted on the county silhouette, a search box and nearby ZIPs.
- **Restyled:** /method (header figures, a model-vs-state bar, sticky contents), /county (ZIP tiles), /demo (side-by-side cases with the gap equation and range comparison), the 404 page, the card fixtures page, and the demo documents (white sheets on the night ground). The card renderer and the ChatGPT evidence explorer now use the same night palette; the data contract is unchanged.
- **Home scene:**
  - The plan view pulls back far enough to show the whole county.
  - Lift and the edge wall ease off near a home.
  - Place labels show in plan view and on result pages.
- **Checks:**
  - **Tests:** 60/60 web tests and 4/4 chatgpt-app tests pass.
  - **Lint and types:** tsc and eslint are clean.
  - **Detector:** impeccable detect returns [] on every changed file.
  - **Screens:** checked at 1440×900 and 390×844 with no horizontal overflow.

## 2026-12-05 (night): deployed, branches joined
- **Deployed:**
  - **Website:** f818528 to https://second-look-flax.vercel.app (`/api/version` reports it). /about, /appeal, /county/20740 and /card all return 200.
  - **ChatGPT app:** redeployed to https://second-look-chatgpt.vercel.app, with the night-palette card and explorer. tools/list returns find_home, check_home and test_living_area. The bare address now redirects to /about#chatgpt instead of a 404.
- **codex/chatgpt-integration:** merged. Its last commit, f850708, is a docs note about the in-website workflow.
- **origin/main:** merged. Main carries a second website that Shujia Zhang built separately in web/: a light, shadcn and Tailwind client app that reads static shards. It has /map, /evidence, a guided "journey" stepper, a glossary, a tour and a value slider. Both branches created web/ from scratch, so the two apps can't share the folder. This branch keeps its own web/; main's site stays whole at 7dc0b87 and on origin/shugga.
  - Brought over from main:
    - video/ (film v2 and capture tools);
    - the pipeline change that drops sdat_url from shards (unused here: the store reads columns by name);
    - CONTRACT.md and CHANGES.md.
  - Main's yearly excess-tax figure already exists here as part E of the result. It is shown only for flagged homes, because for an unflagged home the gap is within model error.
  - The film's capture script (video/tools/capture.mjs) targets main's site: the cmdk search, the "If my home is really worth" slider and /evidence. To re-capture, run main's site from 7dc0b87, or adapt the selectors to this site.
