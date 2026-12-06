# Second Look

**Is Prince George's County over-assessing your home? Check it in ten seconds, before the January 4 appeal deadline.**

Second Look takes one address and tells a Prince George's County homeowner four things:

1. **Whether the state's assessment looks too high.** It compares the assessment with an independent valuation model and
   an honest 80% range, then shows five real comparable sales nearby.
2. **What the gap might cost** in property tax each year.
3. **Which appeal route applies to this home, and the exact deadline.** Each route is quoted from the state's own pages.
4. **Whether many neighbours have left a free tax credit unclaimed.** This is shown as county and zip-code totals, never
   house by house.

The model, the ratio statistics and the replication are public and reproducible, and each is tested. Every number on
the site comes from a file this repo downloads from the State of Maryland. None of it was typed in by hand.

Built for the UMD × Startup Shell Hackathon (OpenAI Student Collective), December 2026. Track: **AI for Social Good**.

**Live site:** https://web-pi-plum-12.vercel.app

**ChatGPT plugin:** add `https://second-look-chatgpt.vercel.app/mcp` in ChatGPT (Settings → Apps & Connectors → Advanced →
Developer mode → create a connector, no authentication), then type `@Second Look` in a chat. It's a server address for
ChatGPT, not a web page, so opening it in a browser shows a protocol error.

---

## Built with OpenAI: what Codex and ChatGPT did

### 1. Codex built Second Look into ChatGPT ([`chatgpt-app/`](chatgpt-app/))
Codex wrote the ChatGPT plugin end to end on branch `codex/chatgpt-integration` (commits `4f8681b`, `668d7e4`, `525eddb`,
`e8f6c2b`, `dbe74db`), against the contract in [`docs/V1_CONTRACT.md`](docs/V1_CONTRACT.md):
- **A read-only MCP server** with three tools: `find_home` (address search), `check_home` (the state's value, our estimate
  and range, five comparable sales, the official appeal route and deadline) and `test_living_area` (re-runs the
  valuation model with a corrected living area).
- **A guarded scenario:** `test_living_area` only runs after the homeowner confirms a value in the card. A short-lived
  signed receipt ties the run to that home, so ChatGPT can't run it on its own.
- **A ChatGPT card widget** (it reuses the website's card renderer) **and an evidence explorer:** a 2D view of the two
  value ranges and a rotatable 3D view of the nearby sales.
- **Deployment:** its own Vercel project, registered in ChatGPT as the Second Look plugin.

**Prompt → output (a real ChatGPT run, [`chatgpt-app/evidence/NATIVE.md`](chatgpt-app/evidence/NATIVE.md)):**
- A homeowner asks `@Second Look` about 7113 Sunrise Dr and shares a sample (synthetic) measurement sheet.
- ChatGPT cites the sheet: 1,100 sq ft above grade, against 1,364 sq ft on the state's record. It asks before using
  that number.
- After the homeowner confirms, the card shows the estimate moving from $443,500 to $417,300 (−$26,200).
- The exact prompts are in [`chatgpt-app/evidence/PROMPTS.md`](chatgpt-app/evidence/PROMPTS.md).

**How we verified it:** 12 live MCP calls over HTTPS each returned exactly what the site's own API returns for the same
request ([`chatgpt-app/evidence/mcp-http-parity.json`](chatgpt-app/evidence/mcp-http-parity.json)). The plugin's tests
are in `chatgpt-app/test/`.

### 2. Codex reviewed the live site as independent judges
Codex ran cold, read-only review passes on the deployed site, each from a different perspective: a homeowner, a
designer, an engineer, Maryland tax rules, and OpenAI integration. They reported 11 findings (J1–J11), each with steps
and evidence ([`docs/CODEX_INTEGRATION_REPORT.md`](docs/CODEX_INTEGRATION_REPORT.md) §6). The blocker, J7, was that
appeal deadlines falling on a weekend or state holiday were not rolled to the next working day as Tax–Property
§1-303 requires. We fixed it, along with J1, J2, J4, J5, J10 and J11, in `fc71a49`, with regression tests.

### 3. ChatGPT is the product's second front door
Inside ChatGPT, a homeowner gets the same verdict, range, comparable sales and deadline as on the website. ChatGPT words
the answer, but every figure comes from the tools' output, and it asks before using any number taken from a document.

*How the rest was built:* the data pipeline, the valuation model, the website and the demo film were built by our team
with AI coding assistants, Codex and Claude Code. The commit history shows which tool helped where.

---

## 1. The problem

Maryland reassesses every property once every three years. The state then sets a value, the county multiplies it by a
tax rate, and the homeowner gets a bill. A homeowner who thinks the value is wrong can appeal for free. Few do, for
three reasons:

- **They can't tell whether the number is wrong.** The notice shows one figure with no comparison and no range.
- **The routes and deadlines are confusing.** There are three routes with different clocks: 45 days from a
  reassessment notice; a Petition for Review due by the first working day after January 1 in the other two years; and
  60 days for new owners. For about 220,000 PG homes this cycle, the date that matters is **January 4, 2027**.
- **Free money is left unclaimed.** The Homestead Tax Credit caps how fast a home's taxable value can rise
  (3% a year at the county level in PG). It needs a one-time application. In the state's own file, **38.6% of
  owner-occupied PG homes (80,822)** have no application on file, and among people who bought in 2020–2023 the figure
  is **52.3%**. The code meanings behind these figures are inferred; see Limitations.

**Our user** is a Prince George's County homeowner, often a first-time buyer, who gets a tax bill they can't evaluate.
They need a fast, honest answer to "is this number right, and what do I do next?"

**Why PG, and why now?** This is a majority-Black county. Research on US
property taxation finds systematic assessment gaps that fall on minority homeowners (Avenancio-León & Howard, *"The
Assessment Gap"*, QJE 2022). Assessment equity is an active policy argument, and the appeal window for most of the
county closes in four weeks.

---

## 2. What we found

All figures are from the 2026-12-05 build. They are recomputed by `pipeline/run.sh` and stored in
`web/public/data/meta.json`.

| Claim | Number | How it was checked |
|---|---|---|
| Our pipeline reads the state's data faithfully | PG Group 2 residential value **$51.53B vs SDAT's published $51.76B (−0.43%)**; base year −0.27%; count of increased properties +0.10% | Parsed straight from SDAT's 2026 reassessment report, Tables R-1/R-2. A test fails if the gap goes over 0.5% |
| A simple, transparent model prices PG homes better than the state's value | On **6,229 unseen 2026 sales**: median absolute log error **0.067 vs 0.087**; within ±10% of the sale price **66.6% vs 55.0%** | A strict temporal split: trained ≤ Jun 2025, calibrated Jul–Dec 2025, tested Jan–Nov 2026 |
| Our ranges are honest | The 80% conformal interval covers **82.9%** of test sales | Split-conformal, calibrated only on the calibration window |
| "Likely over-assessed" means something | When we flag a home, the state's value is above its time-adjusted sale price **75.1%** of the time, against a **32.3%** base rate | Thresholds chosen on calibration and reported on test. Recall is 17%: it is a careful screen, not a dragnet |
| The state's accuracy looks best on the sales it already saw | IAAO coefficient of dispersion **3.9** on 2025 sales vs **8.9** on 2026 sales | IAAO treats a COD below 5.0 as suspect and a possible sign of "sales chasing" (*Standard on Ratio Studies*, p. 32) |
| A claim we tested and **dropped** | We expected cheap homes to be over-assessed (regressivity). **They are not** in Group 2: PRB +0.013 [0.004, 0.022], within IAAO limits | Using IAAO's value proxy instead of sale price removes a known measurement-error artefact |
| A claim we tested and **could not support** | Assessment ratio by tract share of Black residents: +0.020 [−0.004, 0.045], **not significant** | Cluster bootstrap over 209 tracts. Descriptive, not causal |
| Gaps that *are* there (descriptive) | Top vs bottom tract quintile: by income **+0.030 [0.002, 0.066]**; by Hispanic share **−0.041 [−0.068, −0.016]** | Same bootstrap. These are significant, but we make no causal claim and the product doesn't act on them |

We report the claims that failed as prominently as the ones that held. A homeowner tool that overclaims is worse than
none.

---

## 3. How it works (technical)

```
SDAT open data (316,039 PG parcels) ─┐
SDAT reassessment report (PDF) ──────┤
SDAT tax-rate table (PDF) ───────────┤   pipeline/  (Python, 13 tests)
SDAT appeal page + petition form ────┼──► replicate → sales → repeat-sales index → AVM + conformal
IAAO Standard on Ratio Studies ──────┤     → flag calibration → ratio study → homestead → rates/appeal rules
Census TIGER ZCTAs/tracts, ACS ──────┘     → web/public/data/*.json  (+ the county dot field)
                                                        │
                                                        ▼
                                        web/  (Next.js 16, static data, no server-side state)
```

### 3.1 Data
- **Parcels:** Maryland Open Data `w3eb-4mzd` (SDAT + Maryland Department of Planning), Public Domain. It has every PG
  account's land use, structure, current and prior assessment cycle, the last two sales, coordinates and the homestead
  code.
- **The pull never requests owner names, grantor names, legal descriptions or mortgages.** A test uses an earlier pull
  that did contain grantor names as a canary: none of those names may appear in any output.
- Full source and vintage table: `pipeline/REPORT.md`.

### 3.2 Replication first
Before modelling anything, we rebuild a number the state published. That shows we read the file the way the state
does. Group 2 is the parcels with "Date Assessed" 2026.01, and residential means land use R/TH/U. Base and new values
are the base-cycle and current-cycle land plus improvements. Our file is 11 months newer than the report, because
appeals, splits and new construction happened in between, so an exact match is not expected. Under 0.5% is.

### 3.3 Sales and the market index
- **Arm's-length sales only:** conveyance code "Private arms-length, Improved", price ≥ $50k, built no later than the
  sale year, one sale per account and date.
- **Prices are moved to each parcel's valuation date** with a quarterly Bailey–Muth–Nourse repeat-sales index. It is
  built from 10,244 same-home sale pairs, fitted only on pairs that closed before the cutoff. A test proves there is no
  look-ahead.

### 3.4 The valuation model (AVM)
- **Model:** histogram gradient boosting on structure and location: log living area, log land area, year built,
  lat/lon, units, waterfront, land use, dwelling type, style, construction, district, town, grade and zip. It has
  **no price, date or sale feature**.
- **Strict temporal split:**

  | Window | Dates | Sales | Use |
  |---|---|---|---|
  | Train | 2021-07 → 2025-06 | 32,919 | fitting |
  | Calibration | 2025-07 → 2025-12 | 3,779 | choosing the model, intervals and flag thresholds |
  | Test | 2026-01 → 2026-11-13 | 6,229 | touched once |

  We tried 8 configurations and chose one on calibration only.
- **Leakage checks:**
  - Spatial-block cross-validation over about 2 km cells gives median absolute log error 0.068, so location doesn't
    flatter the result.
  - Excluding test homes that also sold during training gives the same 0.068.
- **Why the state's own value is NOT a model input:**
  - We tested it (variant B). B learns "price ≈ assessment" from sales the assessor had already chased.
  - B under-covers its interval, 72.9% against a nominal 80%.
  - At its chosen threshold B flags over-assessment with 31% precision against our 75%.
  - The independent model is both more honest and more accurate.
- **Intervals:** split-conformal on log residuals, with q = 0.155 in production. That is about ±17%, shown on every
  result page.

### 3.5 The flag
- **Score:** log(state value ÷ model value), both at the parcel's own valuation date.
- **Ground truth for calibration:** the state's value is above the sale price, time-adjusted to the valuation date.
  That is the standard an appeal argues.
- **Thresholds:** the smallest giving 75% precision on calibration ("likely over-assessed", ratio > 1.073) and 60%
  ("worth a look", ratio > 0.985).
- **Test results:** flag 2 is right 75.1% of the time with 17.3% recall; among flagged homes, 45.2% are more than 10%
  over, against a 13.8% base rate.
- **Coverage:** across 249,171 modelled homes, 3.9% get flag 2 and 11.8% get flag 1.
- **Estimated excess tax:** (state value − model value) × (county + state + municipal FY2027 rate) per $100. It assumes full
  phase-in, before any Homestead credit and without special-area rates, so it is neither a guaranteed saving nor a lower
  bound. The median for flag-2 homes is about $754 a year. The site shows it last, with the rate and assumptions.

### 3.6 Ratio study (IAAO)
- **Code:** `pipeline/ratio_stats.py` holds textbook implementations of median ratio, COD, PRD, PRB (Gloudemans) and
  VEI (IAAO 2026, App. E.3), with the IAAO 3×IQR trim.
- **The comparison:** we run them on the sales the assessor could see (2025) and on sales it could not (2026, time-adjusted back to the
  valuation date).
- **Cross-check:** `verify/ratio_sample_*.csv` are the exact untrimmed samples, without addresses or account numbers.
  An independent implementation must reproduce `meta.json` from them (see §5).

### 3.7 Appeal routes and rates
- **Appeal rules:** `pipeline/facts.py` checks every quoted rule word for word against the saved SDAT page and the
  petition form, and computes the deadline: the first working day after Jan 1, 2027 is **Monday, January 4**.
- **Which route applies:** the site's decision tree (`web/src/lib/routes.ts`, tested in `web/tests/routes.test.ts`)
  uses the reassessment area as a hint and the homeowner's confirmed dates as facts. It branches among the notice appeal
  (45 days from the notice date), the Petition for Review (first working day after Jan 1; a home reassessed for Jan 1,
  2027 gets the Jan 3, 2028 petition because its notice appeal covers 2027), the new-owner appeal (60 days from the
  purchase) and a request to review a possible record error. A missing date becomes one question, never a guessed
  deadline. Weekends and Maryland holidays roll the date.
- **Rates:** county, state and all 27 municipal rates are parsed from SDAT's FY2027 table by `rates.py`.

### 3.8 The web app (`web/`)
- **Live:** https://web-pi-plum-12.vercel.app (`GET /api/version` reports the deployed commit). API contract for the
  ChatGPT integration: `docs/V1_CONTRACT.md`.
- **Stack:** Next.js 16 (App Router), TypeScript, Tailwind v4 and shadcn components on Base UI, Inter. No map tiles: the
  comp map and value line are SVG, and the county view is a WebGL scene of real parcels.
- **Live guide:** first-time visitors get a step-by-step guide (`web/src/components/guide/`) that points at the next
  thing to type or click and advances on what they actually do.
- **Static data:** the app reads only the static files in `web/public/data/` and the exported model in `web/scorer/`.
  There is no database, no accounts and no stored user data. Addresses and dates typed into the site go into the page URL
  and the API request, and nowhere else.
- **Data loading:** `web/scripts/build-data.mjs` splits ZIP shards into ~120 KB street buckets at build time, so a phone
  loads one small file.
- **Same numbers everywhere:** the site, the printable brief, `/demo`, the card renderer and the API all use
  `web/src/lib/` (`evidence.ts`, `comps.ts`, `routes.ts`, `scorer.ts`). The living-area scenario walks the exported
  trees in TypeScript and reproduces 249,113 of 249,145 published values exactly.

---

## 4. Responsible design

- **Not an appraisal.** The model never sees the inside of a house. Every result shows the range, the comps and the
  method, and says so.
- **No owner names anywhere,** enforced by tests.
- **No per-home homestead status.** It is public record on SDAT, but a downloadable list of "homes that haven't
  applied" is a ready-made target list for "we'll file it for you, for a fee" mailers. We ship county and zip totals,
  and each person checks their own record on SDAT.
- **High precision over high recall.** We'd rather flag fewer homes and be right three times in four than send
  thousands of people into appeals they'll lose.
- **Claims we couldn't support are published as failures,** not quietly dropped (§2).

### Limitations
1. Not an appraisal. The 80% interval is about ±17%.
2. Validation covers sold homes only. Homes that rarely sell may be valued worse.
3. One county-wide time index. Neighbourhood swings are not captured, and the index is held flat after Nov 2026.
4. Appeal outcomes are not observable: only 231 parcels carry an Appeal Board date. We can't say who would *win*.
5. 82.9% is coverage across all homes, not a guarantee for any single home.
6. **Homestead code meanings are inferred** from the data, because no official code list was reachable: SDAT's layout
   lists the field without values, and property pages need a login since April 2026. So the 38.6% figure assumes a
   blank code means "no application".
7. Group 3's new values (notices due this winter) are not public yet, so those homes are compared with their 2024 value.
8. Property characteristics are today's record and can post-date a sale.
9. The tax estimate excludes special-area rates and the homestead cap.
10. Flag 2 misses most over-assessed homes (17% recall). An unflagged home is not proof of a fair value.

---

## 5. OpenAI tools: what they did, and how we checked

See [**Built with OpenAI**](#built-with-openai-what-codex-and-chatgpt-did) at the top: Codex built the ChatGPT plugin
and reviewed the live site, and every plugin answer is checked against the site's API.

| Tool | Job | What it changed | How we verified it |
|---|---|---|---|
| **Codex** → ChatGPT plugin | Built the MCP server, the card widget and the evidence explorer in `chatgpt-app/` | The product works inside ChatGPT | 12 live MCP calls returned exactly what the site's API returns ([parity JSON](chatgpt-app/evidence/mcp-http-parity.json)); real ChatGPT runs in [NATIVE.md](chatgpt-app/evidence/NATIVE.md) |
| **Codex** as reviewer | Ran independent review passes on the deployed site (homeowner, design, engineering, Maryland rules, OpenAI) | 11 findings, including a deadline-rollover blocker, fixed in `fc71a49` | Findings, steps and evidence in [CODEX_INTEGRATION_REPORT.md](docs/CODEX_INTEGRATION_REPORT.md) §6; regression tests |
| **ChatGPT** | Reads a homeowner's document, asks before using a figure, and words the answer | A homeowner never has to leave ChatGPT | Every number in the answer comes from the tool output, not from ChatGPT |

---

## 6. Run it

```bash
# data: rebuild everything from the raw state files, then run the tests (~5 min)
pipeline/run.sh            # 'pipeline/run.sh pull' re-downloads SDAT first; 'pipeline/run.sh test' = tests only

# web
cd web && npm install && npm run dev      # http://localhost:3417
npm test && npm run typecheck && npm run lint && npm run build
# print: open /brief/<zip>/<acct> (e.g. /brief/20715/17141671882) and use the browser's Print or Save as PDF
```

`pipeline/raw/` (the 153 MB state download) is gitignored. `pipeline/run.sh pull` fetches it.

## 7. Repo map

| Path | What |
|---|---|
| `pipeline/` | Python: pull, replicate, index, model, flags, ratio study, homestead, rates, appeal rules, export. `REPORT.md` = every number with its script |
| `pipeline/tests/` | Tests: replication, no leakage, no look-ahead, no names, shard integrity, appeal quotes |
| `web/` | Next.js site and API; data lives in `web/public/data/`, the exported model in `web/scorer/`; `web/tests/` has unit and end-to-end tests |
| `chatgpt-app/` | The ChatGPT plugin Codex built: MCP server, widget, tests, and `evidence/` from real ChatGPT runs |
| `docs/V1_CONTRACT.md` | The API contract the ChatGPT integration builds on |
| `docs/CONTRACT.md` | The data contract between the pipeline and the site |
| `docs/CODEX_INTEGRATION_REPORT.md` | Codex's integration report: parity results, live ChatGPT runs, judge findings |
| `verify/` | The SDAT appeal pages the route tests quote word for word, and the scorer parity check |

## 8. Sources

- SDAT Real Property, Maryland Open Data `w3eb-4mzd`: https://opendata.maryland.gov/resource/w3eb-4mzd.csv (Public Domain)
- SDAT, January 1, 2026 Reassessment Report: https://dat.maryland.gov/Documents/Accessible%20Documents/Real%20Property%20Reports/Reassessment%20Reports/January%201%2c%202026%20Press%20Release%20and%20Report_0326-A.pdf
- SDAT 2026-2027 Tax Rates & Homestead Credit Caps: https://dat.maryland.gov/SiteAssets/Pages/Tax-Rates/Tax%20Rates%202026-2027%20-%20Tax%20Table%20%26%20Homestead%20Credit%20Caps_July%202026_0926-A.pdf
- SDAT Assessment Appeal Process: https://dat.maryland.gov/realproperty/Pages/Assessment-Appeal-Process.aspx
- SDAT Petition for Review form (0726-A): https://dat.maryland.gov/Documents/Accessible%20Documents/Real%20Property%20Miscellaneous%20Forms/Petition%20for%20Review%20or%20New%20Owner%20Appeal%20of%20Real%20Property_0726-A.pdf
- DLS Homestead Property Tax Credit FY2026: https://dls.maryland.gov/pubs/prod/NoPblTabPDF/2026HomesteadPropertyTaxCredit.pdf
- IAAO Standard on Ratio Studies: https://www.iaao.org/wp-content/uploads/Standard_on_Ratio_Studies.pdf
- Avenancio-León, C. & Howard, T. (2022). "The Assessment Gap: Racial Inequalities in Property Taxation." *Quarterly Journal of Economics* 137(3).
- U.S. Census Bureau TIGER/Line ZCTAs and tracts; ACS 2020–24 5-year estimates.

*Second Look is not legal or tax advice and is not an appraisal. It is affiliated with no government agency.*
