# Second Look: data and model report

`pipeline/run.sh` rebuilds everything in `web/public/data/` from `pipeline/raw/` and runs the 13 tests. Two variants:
`run.sh pull` re-downloads the SDAT file first, and `run.sh test` runs the tests only. The environment is Python 3.9
in `pipeline/.venv`, pinned in `requirements.txt`. The run takes about 5 minutes and is seeded (`random_state=0`).
The numbers below come from the 2026-12-05 build. The source of truth is `web/public/data/meta.json` plus
`pipeline/out/*.json`.

## Data and vintage

| What | `raw/` file | Source | Vintage |
|---|---|---|---|
| PG parcels (316,039) | `sdat_pg2/pg_full.csv` | Md Open Data `w3eb-4mzd` (SDAT+MDP, owner names hidden), Public Domain, via `pull_sdat.py` | pulled 2026-12-05; rows updated 2026-12-04; sales to 2026-11-13 |
| SDAT 2026 Group 2 report | `sdat_press/ra2026.*` | SDAT press release, Tables R-1 and R-2 | 2025-12-30 |
| Tax rates and homestead caps | `sdat_rates/sdat_rates_2027.*` | SDAT "2026-2027 Tax Rates & Homestead Credit Caps" (0926-A) | FY2027 |
| PG special-area rates | `dls_rates/*` | DLS County & Municipal Tax Rates | FY2026 |
| Homestead revenue foregone | `dls_homestead/h2026.*` | DLS | FY2025-27 |
| Appeal rules | `sdat_appeal/*` | SDAT appeal page; Petition for Review form 0726-A | saved 2026-12-05 |
| IAAO standard | `iaao/ratio_standard.*` | IAAO Standard on Ratio Studies | approved Sept 2026 |
| ZCTAs and tracts | `tiger_zcta/`, `tiger_tract/` | Census TIGERweb 2020 | |
| ACS | `acs/` | ACS 2020-24 5-yr table-based summary files B19013, B03002 (keyless; api.census.gov now requires a key) | |

The pull never requests grantor names, legal descriptions or mortgages.

## 1. Verification

### 1a. Homestead codes: NOT verified
I found no official list of code values.
- The SDAT record layout (dat.maryland.gov/realproperty/pages/publicdata.aspx) lists field 259 without values.
- The open-data metadata has no column descriptions.
- The MD iMap layer aliases the field "Homestead Tax Credit Application" and defines no domain.
- MDP's user-guide zip returns 404.
- SDAT property pages require a login since April 2026.

`meta.homestead.code_meanings` therefore carries INFERRED meanings, each with its evidence (`analysis.py: code_profile`):

| Code | Residential accounts | Evidence | Inferred meaning |
|---|---|---|---|
| A | 125,628 | 99% owner-occupied, all dated 2008-26 | approved |
| X | 10,485 | 75% not owner-occupied | removed |
| P, Q | | owner-occupied, recent dates | in process |
| blank | | | no application |

`codes_verified: false`.

Re-derived and confirmed:
- 209,608 owner-occupied (OOI `H`) residential parcels; 80,822 of them (38.6%) have a blank code.
- Among 2020-23 buyers, 52.3% (23,318 of 44,555) have a blank code.
- The blank share rises from 43% among 2015 buyers to 60% among 2026 buyers.

Not reproduced: the scout's "$45 average credit". The open data has no per-account credit (Tax Roll fields are empty), so `avg_credit_usd` is null. For county context, the DLS FY2026 revenue foregone of $179,182,662 works out to $1,435 per A-coded account.

### 1b. Who can appeal now
`facts.py` asserts each quote below word for word against the saved page.

**Petition for Review.** For homes not being reassessed this winter: `Date Assessed` 2025.01 or 2026.01, 219,895 parcels.
- SDAT: "You may file a petition for review by the first working day following January 1, for the two years your property is not valued at reassessment."
- Form 0726-A: "...must be filed on or before the first business day following January 1, for the next upcoming taxable year starting July 1."
- Jan 1 2027 is a Friday, so the deadline is **2027-01-04**.
- Source: https://dat.maryland.gov/realproperty/Pages/Assessment-Appeal-Process.aspx

**Reassessment notice.** For Group 3: `Date Assessed` 2024.01, 96,134 parcels. "Appeals must be filed within 45 days of the notice date." Last cycle's notices were mailed 2025-12-30.

**New owner.** "...transferred after January 1 but before July 1, you may file an appeal within 60 days of the transfer."

**Group inference.** SDAT reassesses each group every three years. The history table runs 2024=G3, 2025=G1, 2026=G2, so 2027 is G3. There are no 2027.01 rows yet (asserted in `meta.py`), so Group 3's new values are not public. The file is already on cycle year 2027: Group 2 is two-thirds phased in.

### 1c. Rates (FY2027 SDAT table, parsed by `rates.py`)
PG County is $1.0000 per $100, the state is $0.1120, and the PG homestead cap is 3%.

| Municipality | Municipal rate | County rate in town | Cap |
|---|---|---|---|
| College Park | 0.3350 | 0.968 | 0% |
| Hyattsville | 0.6300 | 0.884 | 6% |
| Greenbelt | 0.8275 | 0.875 | 10% |
| Bowie | 0.5800 | 0.878 | 5% |
| Laurel | 0.7100 | 0.867 | 10% |

All 27 municipalities are in `meta.tax.rates`. Special-area rates appear only in the FY2026 DLS table ($0.374 unincorporated); they are reported but not included in the estimate.

## 2. Replication (`analysis.py: replicate`)
Definitions: Group 2 = Date Assessed 2026.01; residential = land use R/TH/U; base = Base Cycle land+improvements; new = Current Cycle.

| Published figure (Table R-1 p.3, R-2 p.4) | Published | Ours | Diff |
|---|---|---|---|
| PG G2 residential FCV, 2023-01-01 | 46,944,132,800 | 46,815,573,138 | -0.27% |
| PG G2 residential FCV, 2026-01-01 | 51,757,154,800 | 51,534,868,800 | -0.43% |
| Change | 10.3% | 10.08% | -0.22 pp |
| G2 taxable properties that increased | 110,157 | 110,265 | +0.10% |

Both dollar rows are within 0.5%, and a test enforces that. Our file is 11 months newer than the report (appeals, splits, new construction).

## 3. Model (`sales.py`, `model.py`)

**Sales filters:**
1. Residential land use.
2. Conveyance "(1) Private arms-length, Improved".
3. Price at least $50k.
4. Year built no later than the sale year.
5. One sale per account and date, using sales segments 1 and 2.

**Index:** Bailey-Muth-Nourse repeat sales, quarterly.
- Built from 10,244 same-account pairs: both sales at least $50k, at least 180 days apart, with an annualised change within ±40%.
- No look-ahead: it is fitted only on pairs closed before the cutoff, and a test proves it.
- It is held flat after the last quarter.

**Features:** log sqft, log land, year built, lat/lon, units and waterfront. Categoricals: land use, dwelling, style, construction, district, town, grade, zip. No price or date feature. The model is HistGradientBoosting.

**Strict temporal split:**

| Window | Dates | Sales |
|---|---|---|
| Train | 2021-07..2025-06 | 32,919 |
| Calibration | 2025-07..2025-12 | 3,779 |
| Test | 2026-01..2026-11-13 | 6,229 |

The configuration was the best of 8 tried, chosen on calibration only.

**Test results:**

| Model | median abs log error | mean | within 10% | within 20% |
|---|---|---|---|---|
| Baseline: SDAT × market factor | 0.087 | 0.140 | 55.0% | 81.7% |
| **A: no SDAT value (shipped)** | **0.067** | 0.129 | **66.6%** | 85.0% |
| B: + SDAT value | 0.072 | 0.131 | 63.3% | 85.7% |

**80% conformal interval:** q = 0.174, test coverage **82.9%**. Production model: trained 2021-07..2026-06, calibrated on 2026-07+ (n = 2,492): q = 0.155, mdae 0.069.

**Spatial-block CV** (about 2 km cells, 290 cells): mdae is 0.052 with random folds and 0.068 with spatial blocks. The spatial-block figure is close to the temporal test, so location does not flatter the headline. Excluding the 586 test parcels that also sold in train gives mdae 0.068.

**Why the SDAT value is not in the shipped model:**
- The SDAT values were set after the assessor saw the training sales (in-sample COD 3.9), so B learns "price ≈ SDAT" where SDAT chased sales.
- B's interval under-covers: 72.9%.
- At its calibration-chosen threshold, B ranks over-assessment far worse: 31% precision against 75%.
- A is also more accurate.

**Flag:**
- Score: log(SDAT value / model value), both at the parcel's own valuation date.
- Truth: SDAT value is above the sale price moved to the valuation date. This is the appeal standard.
- Calibration uses only sales after the valuation date.
- Thresholds are the smallest giving 75% precision (flag 2) and 60% (flag 1) on calibration: flag 2 at ratio > 1.073, flag 1 at > 0.985.

| On 2026 test sales | Precision | Recall | Base rate | Flagged | P(more than 10% over) |
|---|---|---|---|---|---|
| Flag 2 | **75.1%** | 17.3% | 32.3% | 462 | 45.2% (base 13.8%) |
| Flag 1 or 2 | 59.1% | 44.4% | 32.3% | 1,510 | 22.9% |

Median sale ratio is 1.082 for flagged homes and 0.937 for unflagged ones. Across the 249,171 modelled homes, 3.9% get flag 2 and 11.8% flag 1.

**Per-parcel fields:**
- `ratio` = FCV / model value at `val_date`.
- `est_excess_value` = FCV − model value, if flagged.
- `est_excess_tax_yr` = that × (county + state + municipal FY2027 rate) / 100, at full phase-in, before the homestead cap, without special-area rates. The median for flag 2 is about $754.
- Comps: 5 arm's-length sales from the last 24 months within 1.5 km, excluding the home's own sale. Prices are adjusted to 2026-01-01.
- `sdat_url`: SDAT's own deep link. It shows a login page when opened anonymously (tested), so `meta.sdat_link` gives the public search route instead.

## 4. Ratio study (`ratio_stats.py`, `analysis.py`)
Method:
- Textbook IAAO functions, with the 3×IQR trim.
- Ratio = FCV / sale price time-adjusted to the valuation date.
- VEI per IAAO 2026 Appendix E.3, with a bootstrap CI.

Targets (https://www.iaao.org/wp-content/uploads/Standard_on_Ratio_Studies.pdf):
- COD 5-15: Table 11.1, p.33.
- PRD 0.98-1.03, PRB ±0.05, VEI ±10%: pp.35-36.

| Sample | n | Median | COD | PRD | PRB [CI] | VEI [CI] |
|---|---|---|---|---|---|---|
| G2 in-sample (2025 sales, assessor saw them) | 3,341 | 0.969 | **3.9** | 1.000 | +0.014 [.009,.018] | +1.8 [1.1,2.3] |
| G2 out-of-sample (2026 sales) | 2,937 | 0.961 | **8.9** | 1.004 | +0.013 [.004,.022] | +3.7 [1.1,5.5] |
| G1 (valued 2025) | 3,556 | 0.921 | 12.1 | 1.019 | -0.039 [-.046,-.031] | -3.7 [-6.2,-1.3] |
| G3 (valued 2024) | 5,153 | 0.905 | 11.8 | 1.006 | +0.010 [.002,.018] | +3.9 [1.2,5.7] |

- **Sales chasing confirmed.** The in-sample COD of 3.9 is below IAAO's 5.0 floor. IAAO calls a COD that low suspect and possibly a sign of selective reappraisal of sold parcels (p.32). On sales the assessor had not seen, COD more than doubles.
- **Correction to the scout.** I do not find the Group 2 regressivity the scout reported (PRB -0.074).
  - Sorting by sale price makes decile 1 look over-assessed (1.005 against ~0.95). That is the known measurement-error artefact.
  - Sorting by IAAO's market-value proxy, decile 1 is 0.960 and decile 10 is 0.995.
  - PRB and VEI are mildly progressive and within the standards.
- Group 1 is mildly regressive, still within the limits.

## 5. Equity (M3, `equity.py`): descriptive, not causal
This follows Avenancio-León & Howard (QJE 2022). Sample: 11,226 out-of-sample sales in 209 tracts, ACS 2020-24. CIs are cluster-bootstrapped over tracts.

| Tract quintiles by | Median ratio, bottom → top | Top − bottom [95% CI] |
|---|---|---|
| Share non-Hispanic Black | 0.912 → 0.932 | +0.020 [-0.004, 0.045] (not significant) |
| Income | 0.907 → 0.937 | +0.030 [0.002, 0.066] |
| Share Hispanic | 0.937 → 0.896 | -0.041 [-0.068, -0.016] |

Within sale-price terciles, the Black-share gap flips sign: -0.082 in the low tercile and +0.058 in the high tercile. I do not reproduce the paper's national pattern in PG, and I claim no causation.

## 6. Tests (13 passing: `pipeline/run.sh test`)
- Replication within 0.5%.
- No sale in two windows, and the windows are ordered.
- No price, date or sale features; no look-ahead in the index.
- No owner or grantor fields anywhere.
- The scout's first pull, which did contain grantor names, is used as a canary: none of its personal names appears in any output.
- No per-parcel homestead field.
- Every shard row length matches `cols`; comps indices are in range.
- `points.bin` size matches `points.json`.
- `ratio_stats` matches hand-computed examples.
- The appeal quotes and the 2027-01-04 deadline.

## 7. Limitations
1. **Not an appraisal.** The model never sees the house. The 80% interval is about ±17%.
2. **Validation covers sold homes only.** Rarely-sold homes may do worse. Residential parcels without sqft or coordinates get null model fields.
3. **Valuation date.** Values are moved with one county-wide index and held flat after Nov 2026. Neighbourhood swings are ignored.
4. **Appeal outcomes are not observed.** Appeal Board Date is set on only 231 parcels.
5. **Coverage.** The measured 82.9% is marginal coverage, not a guarantee for each home.
6. **Homestead codes are inferred.** The 38.6% "no application" figure assumes a blank code means no application.
7. **Group 3's new values are not public.** Those homes are compared against their Jan 2024 value.
8. **Characteristics** are today's record, which can post-date a sale.
9. **Tax estimate** excludes special-area rates and the homestead cap. Capped homes may save less this year.
10. **Flag 2** is right about 3 times in 4 but has 17% recall: most over-assessed homes are not flagged.

## Script map
| Output | Script |
|---|---|
| Replication | `analysis.py: replicate` (run by `meta.py`) |
| Backtest, interval, flag, spatial block, production | `model.py: run` (via `export.py`) → `out/model_results.json` |
| Ratio study | `analysis.py: ratio_study` → `out/analysis.json` |
| Homestead | `analysis.py: homestead` |
| Rates | `rates.py` |
| Appeal rules | `facts.py` |
| Shards, streets, points | `export.py` |
| zips.json | `meta.py` |
| zips.geojson | `geo.py` |
| Equity | `equity.py` |
