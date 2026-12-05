# Second Look V1 integration contract (for Codex)

What the deployed site exposes, so the ChatGPT integration can be built on it without touching the numbers.
Claude owns everything here; Codex owns the ChatGPT app (MCP server, tool definitions, widget wiring, the OpenAI runbook).

- **Live site:** https://second-look-flax.vercel.app
- **Branch:** `claude/second-look-v1`. The deployed commit is whatever `GET /api/version` reports (also logged in `docs/V1_PROGRESS.md` under Deploy).
- **Contracts:** `second-look/evidence@1` (parcel), `second-look/scenario@1` (scenario), `card@1` (renderer). `GET /api/version` returns the deployed commit, contracts, model and data vintage.
- **Model:** `avm-a-2026-12-05` (the published `model_value`s in `web/public/data/parcels/*.json`)
- **Data:** SDAT open data (Maryland Open Data `w3eb-4mzd`) pulled 2026-12-05, rows updated 2026-12-04
- **Card renderer:** `web/public/card/second-look-card.js` → served at `/card/second-look-card.js` (`card@1`)

## Rules Codex must keep

1. **Never compute or round a value yourself.** Show the numbers from these endpoints as given. The scorer, the comps alignment and the deadlines are deterministic and tested; a model restating them can drift.
2. **The state's value never changes in a scenario.** Only Second Look's estimate is recomputed.
3. **The tax figure is not a saving and not a lower bound.** Show it only with `tax.assumptions`, and only when `tax` is non-null.
4. **No owner or grantor names, no notice control numbers, no per-parcel Homestead status** anywhere, in prompts, logs or output. The data has none; don't ask users for them.
5. **Deadlines come from `routes`.** Never say "the deadline is January 4" without the route; ask the question in `routes.ask` when it's set.
6. **Say what it is:** an independent estimate and the public record, not an appraisal and not legal or tax advice.

## Units, dates, IDs

| Thing | Format |
|---|---|
| Money | integer US dollars. Model values are rounded to $100. |
| Living area | integer square feet, above-grade finished living area (SDAT's definition) |
| Dates | ISO `YYYY-MM-DD`, calendar dates in America/New_York |
| `acct` | 11-digit SDAT account string, county `17` + district (2) + account (7), e.g. `17010004275`. Keep it a string. |
| `zip` | 5-digit string. Optional on `/api/parcel` (it's found from `acct`, ~3 s on a cold server); pass it when you have it. |
| `val_date` | the date the state valued the home (2024-01-01, 2025-01-01 or 2026-01-01 by reassessment area). Every comp price and model value is stated at this date. |

## Endpoints

All are `GET` (scenario also `POST`), JSON, no auth, `Cache-Control: no-store`, CORS `*`. Errors are always `{ "ok": false, "error": "<code>", "message": "<plain English, show to the user>" }`.

### 1. `GET /api/search?q=<text>`

Address lookup. `q` is free text (≥ 3 chars, ≤ 120): house number, street, optional unit and ZIP.

```http
GET /api/search?q=5010%20edgewood
```
```json
{"ok":true,"query":"5010 edgewood","parsed":{"number":"5010","unit":null,"tokens":["EDGEWOOD"],"zip":null},
 "streets":[{"street":"EDGEWOOD RD","zip":"20740","city":"COLLEGE PARK","parcels":93},{"street":"EDGEWOOD DR","zip":"20748","city":"TEMPLE HILLS","parcels":8}],
 "candidates":[{"acct":"17010004275","addr":"5010 EDGEWOOD RD","zip":"20740","use":"Residential (R)","city":"COLLEGE PARK"}],
 "outside":false,"more":false,"note":null}
```
- **Exactly one candidate:** confirm it with the user ("Is this 7113 Sunrise Dr, Lanham 20706?") before calling `/api/parcel`. Several `streets` with one candidate is normal; don't ask about streets then.
- **More than one candidate:** ask which one (show `addr`, `city`, `zip`). Don't pick.
- **No candidates:** show `note` as given. It distinguishes a missing house number, a number not found on the matched streets, and no matching street. `outside: true` means the address looks outside Prince George's County (out-of-county ZIP or a place word like DC/VA).
- Street matching tolerates one typo per word of four letters or more ("sunrse" → SUNRISE DR). A trailing number after the street, `#507`, `apt 507` or `unit 507` is read as a unit, and an exact unit match wins across ZIPs.
- **Several units, no unit given** (a condo building): `note` asks for the unit number; numbered homes are listed before parking/storage units; `more: true` when there were more matches than shown.
- **An 11-digit SDAT account number** as `q` returns that home as the one candidate.
- **Unit + a mailing ZIP SDAT files differently** ("6100 westchester park dr #507 20740"): the unit is found under its SDAT ZIP (20770) and `note` says so.
- `more: true` whenever there were more matches than the 10 shown.
- Errors: `400 too_short`.

### 2. `GET /api/parcel?acct=<acct>[&zip=][&notice_date=][&purchase_date=][&today=]`

The full evidence result. `notice_date` (date printed on an assessment notice) and `purchase_date` (the date the deed was recorded, or the transfer date another instrument sets; the key name is unchanged) pick and date the appeal route. `today` pins the clock for tests and demos; leave it out in production. An invalid `today` is ignored (`routes.as_of` shows the date used). A malformed, future, or more-than-a-year-old `notice_date` (or a malformed or future `purchase_date`) is not used, and `routes.conflicts[]` says why: show it, so the person knows why you ask again.

Top-level fields (full example: `web/public/card/fixtures/sunrise-evidence.json`):

| Field | Meaning |
|---|---|
| `contract`, `model_version`, `data_vintage` | versions; show `data_vintage` with any number |
| `parcel` | public record: `acct, addr, display_addr, city, zip, use, year_built, sqft, land_sqft, assess_cur` (state full cash value), `assess_prior` (phased-in assessment last tax year), `val_date, model_value, model_lo, model_hi, ratio, flag, lat, lon, sdat_url` |
| `unsupported` | `null`, or a sentence when the parcel isn't a modeled home (then `valuation` is `null`) |
| `valuation` | `state_full_cash_value, val_date, model_value, model_lo, model_hi` (80% interval), `interval` (how it was tested), `ratio` (state ÷ model), `flag` 0/1/2, `flag_meaning`, `prior_phased_in_assessment` |
| `verdict` | `level` (`above_range` \| `worth_a_look` \| `in_line` \| `below` \| `none`), `headline`, `plain` (one paragraph you may quote), `position`, `sales_say` (`lower` \| `higher` \| `agree` \| `sparse` \| `none`: what the nearby sales median says about the state's value), `caveats[]` (very large lot; sales of a different property type), already included in `plain` |
| `comps[]` | up to 5 sales, one per address (a home that sold twice counts once, latest sale): `letter` A–E, `addr, lat, lon, sale_price, sale_date, price_at_val_date` (moved to `val_date` with the county repeat-sales index), `index_factor, sqft, year_built, distance_km, sqft_diff_pct, year_diff, months_from_val_date, use` (the sold home's land use, if found), `reasons[]` (distances in miles; "Different type: …" when the use differs) |
| `comp_check` | `used[], excluded[], n, median_price_at_val_date, state_minus_median, sparse` (n < 3), `note` |
| `routes` | `as_of, cycle {reassessed_for` (this home's own reassessment January 1, this season or next), `season_reassessment` (the January 1 this season's notices are for), `area, area_quote` (SDAT's sentence verbatim), `area_quote_note` (set when SDAT's sentence is out of date, as for Area 2: then quote `reassessed_for`, not the sentence's dates)`}`, `primary` (route id), `steps[]`, `ask {fact, question}`, `conflicts[]`, `office {name, address, phone, hours, source}` |
| `routes.steps[]` | `id` (`notice_appeal` \| `petition_for_review` \| `new_owner_appeal` \| `error_review`), `name`, `status` (`applies` \| `possible` \| `needs_fact` \| `closed` \| `not_applicable`), `deadline` (ISO or null), `deadline_label`, `days_left`, `rule_quote` (SDAT's words, verbatim), `rule_source`, `how`, `form_url`, `file_url`, `caution` |
| `tax` | `null` unless flagged; else `excess_value, est_tax_per_year, rate_per_100` (the published FY2027 county or in-town rate + state), `assumptions`. `est_tax_per_year` = `excess_value` × `rate_per_100` ÷ 100, rounded to the dollar. Never call it a saving or a lower bound. |
| `sources[]` | `{label, url}` |

Deadline behavior (tested in `web/tests/routes.test.ts`): `primary` is the applicable route with the soonest deadline, and never a closed one. Petition for Review is due the first working day after January 1 (Jan 4, 2027; Jan 3, 2028), rolling to next year once passed; a home reassessed for the coming January 1 (Area 3 for 2027) gets the following year's petition (Jan 3, 2028), because its notice appeal covers 2027; the notice appeal is 45 days from `notice_date` and the new-owner appeal 60 days from `purchase_date`; either deadline that lands on a Saturday, Sunday or legal holiday rolls to the next business day under Tax-Property §1-303, before status, `days_left` and `primary` are computed, and the step's `caution` names the rule; error review has no stated deadline. When a needed date is missing, the step is `needs_fact` and `routes.ask.question` is the one question to ask.

`parcel` carries only the fields listed above; nothing else about the parcel leaves the server.

Errors: `400 invalid_acct`, `404 not_found`, `404 not_covered` (ZIP outside the county). Any route: other HTTP methods → `405 method_not_allowed` (JSON).

### 3. `GET /api/scenario?acct=<acct>&living_area_sqft=<n>` or `POST /api/scenario {"acct","living_area_sqft"}`

Re-runs the production model for one parcel with **one input changed: above-grade living area**. Everything else stays at the record.

```http
GET /api/scenario?acct=17020093997&living_area_sqft=1100
```
```json
{"contract":"second-look/scenario@1","data_vintage":"SDAT open data pulled 2026-12-05 (rows updated 2026-12-04)",
 "ok":true,"model_version":"avm-a-2026-12-05","acct":"17020093997","addr":"7113 SUNRISE DR","val_date":"2024-01-01",
 "changed_field":"living_area_sqft",
 "record":{"living_area_sqft":1364,"model_value":443500,"model_lo":379700,"model_hi":517900},
 "scenario":{"living_area_sqft":1100,"model_value":417300,"model_lo":357300,"model_hi":487300},
 "change":{"value":-26200,"pct":-5.9},
 "baseline_matches_published":true,
 "state_value":{"full_cash_value":446900,"val_date":"2024-01-01","note":"The state's assessment does not change in a scenario. Only Second Look's estimate is recomputed."},
 "gap":{"state_minus_record":3400,"state_minus_scenario":29600,"state_above_record_range":false,"state_above_scenario_range":false},
 "reading":{"size":"material","text":"A material move. If your measurement is right, the record overstates this home: that belongs in your appeal and in a request to correct the record.","route_hint":"error_review"},
 "warnings":[],
 "label":"Scenario: Second Look's model re-run with one input changed. Not an appraisal and not a new assessment."}
```
Little-change example: `acct=17010004275&living_area_sqft=760` → $422,100 → $422,900 (+$800, +0.2%), `reading.size: "small"`, `route_hint: null`, and a warning that the estimate moved the other way. Both are on `/demo` with labeled synthetic documents.

`reading.route_hint` is `error_review` when the move is material and downward, or when the entered area is 10% or more below the record (a gap that size is worth correcting whatever this model does; smaller gaps are often interior vs exterior measuring).

- Always show `label` and `reading.text` with a scenario result. Quote `gap` instead of subtracting. When `reading.route_hint` is `error_review`, point to that route from `/api/parcel`.
- `warnings[]`: shown verbatim (input far from the record, same as the record, or the estimate moved opposite to the size change, as at 5010 Edgewood Rd).
- `living_area_sqft` must be digits (commas allowed): `1e3` or `1100.5` are rejected.
- Errors: `400 invalid_acct`, `400 invalid_living_area` (whole number 300–12,000), `400 invalid_json`, `404 not_found`, `422 no_model` (not a modeled home, e.g. `17010000695`, commercial), `422 no_features`, `422 baseline_mismatch` (32 parcels whose record changed after the published build; listed in `web/scorer/baseline-mismatch.json`).

## Baseline proof

The scenario is only offered when re-running the model on the unchanged record reproduces the published estimate.

- `pipeline/export_scorer.py` exports the trained trees to `web/scorer/avm-a.json`; `web/src/lib/scorer.ts` walks them.
- `verify/scorer_check.json`: tree walk vs scikit-learn `predict` max difference 2.8e-14; **249,113 of 249,145** published `model_value`s reproduced exactly at $100 precision.
- `web/tests/scorer.test.ts` re-checks parity for every parcel in four ZIPs on each test run. Every scenario response carries `baseline_matches_published: true`.

## Calling it from the ChatGPT app

Two ways, pick one:

1. **HTTP (recommended).** The MCP server calls the three endpoints above on the live site and returns `{ evidence, scenario }` as the tool's `structuredContent`. No shared code, same numbers as the site.
2. **In-process.** `web/src/lib/server/api.ts` exports `search(q)`, `getEvidence(acct, zip, facts, today?)` and `getScenario(acct, sqft)`. They read `web/public/data/` and `web/scorer/` from the working directory and are pure apart from file reads.

Suggested tools (Codex decides the final shape): `find_home(q)` → `/api/search`; `check_home(acct, zip?, notice_date?, purchase_date?)` → `/api/parcel`; `test_living_area(acct, living_area_sqft)` → `/api/scenario` plus `/api/parcel` for the card.

## ChatGPT app specifics (Codex's side, so the card shows and its links work)

- **Widget resource:** serve an HTML template with MIME `text/html+skybridge` and point each tool's `_meta["openai/outputTemplate"]` at it. Return `{ evidence, scenario }` (or `{ search }` for `find_home`) as the tool's `structuredContent`, and keep `content` text short; the numbers live in `structuredContent`.
- **Loading the card:** inline `second-look-card.js` into the template (it has no dependencies), or allow `https://second-look-flax.vercel.app` in the widget CSP `resource_domains`. If the widget fetches the API itself, add the same origin to `connect_domains` (the API already sends CORS `*`).
- **Links:** the card calls `window.openai.openExternal({ href })` when it exists, so "Open the full check" and "Open" work inside the sandbox.
- **Timing:** warm calls take 0.1–0.6 s. The first `/api/parcel` without `zip` on a cold server can take ~3 s, so pass `zip` from the search result.
- **Pin the date in demos:** fixtures were captured with `today=2026-12-05`; pass `today` when comparing against them, otherwise `days_left` moves daily.
- **The document-reading step** (a homeowner's measurement or appraisal): extract only `{ living_area_sqft: integer, measured_what: "above-grade finished" | "includes below-grade" | "interior" | "unknown", source_label: string }`. Show the competing figures (record vs document) and ask the user to confirm before calling `/api/scenario`. Demo sources (all synthetic and labeled so, index at `/demo-docs/`): for 7113 Sunrise Dr, two independent documents that agree with each other and not with the record: `/demo-docs/sunrise-dr-measurement.html` (owner's worksheet) and `/demo-docs/sunrise-dr-appraisal-excerpt.html` (appraisal excerpt), both 1,100 sq ft above grade + 264 below grade vs the record's 1,364. For 5010 Edgewood Rd, one interior measurement (760 vs 816).

## Card renderer

`/card/second-look-card.js`, plain JS, no dependencies, styles injected once.

```js
SecondLookCard.render(container, { evidence, scenario /* optional */, siteUrl /* optional */ });
SecondLookCard.render(container, { search, siteUrl });   // a /api/search result: lists candidate homes
SecondLookCard.fromOpenAI(container); // reads window.openai.toolOutput = { evidence, scenario }, re-renders on "openai:set_globals"
```

It draws the address, verdict headline, a small value line (state value vs model range, sales median, scenario range), the three key numbers, the scenario before/after with `reading.text`, the gap to the state's value, every warning, the route named by `route_hint`, and its label; the primary route with its deadline or the one question to ask, SDAT's quoted rule, and a link to the full check. `routes.conflicts[]` show above the question. Error objects (as `evidence`, as `scenario`, or passed on their own) render as their `message`; a scenario without evidence renders on its own. The chart is drawn at the card's real width, so labels stay 12px on a phone.

Fixture page: https://second-look-flax.vercel.app/card/index.html (saved real responses in `/card/fixtures/`; add `?live=1` to fetch live). Fixtures (captured with `today=2026-12-05`) cover material change, little change, above range without scenario (12404 Whitehall Dr), a condo-unit search, not covered, and an invalid scenario input.

## Pages Codex can link to

| Page | URL |
|---|---|
| Result for a home (a wrong `<zip>` redirects to the right one) | `/home/<zip>/<acct>` (+ `?notice=YYYY-MM-DD`, `?purchase=YYYY-MM-DD`, `?sqft=<n>` to open with a scenario, `?excl=AC` (sales left out), `?tight=1`) |
| Printable one-page brief | `/brief/<zip>/<acct>` (same query parameters) |
| Method, tests and limits | `/method` |
| County map (aggregates only) | `/county` |
| Demo cases | `/demo` |

Unknown parcels return a real 404 page with address search.

## If this contract and `docs/OPENAI_RUNBOOK.md` disagree

This contract wins for anything about numbers, deadlines, wording rules and privacy. It is newer and matches the deployed API. In particular: call `/api/search` rather than re-implementing address lookup; the tax figure is **not** a lower bound; route logic comes from `/api/parcel`, not from `val_date` alone; and keep the MCP server outside `web/` unless the owner says otherwise.
