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

## 3b. Candidate model v2 (NOT shipped; evaluated 2026-12-05 22:36 ET)

Script: `research_scripts/model_v2_compare.py` → `out/model_v2_compare.json`. Same windows as §3 (train
2021-07..2025-06, calibrate 2025-H2, test 2026 sales run once). The site, scorer and film still use `avm-a-2026-12-05`.

**What v2 changes.** Each was chosen on the 2025-H2 calibration window and an inner fold (train 2021-07..2024-06,
validate 2024-H2), never on test:
1. **Sales rule F6** (`sales.bulk_keys`, opt-in via `drop_bulk=True`, default off so tonight's outputs are unchanged).
   It drops multi-parcel bulk deeds: the same (date, consideration) on another account in the same subdivision, or on
   3+ accounts in one ZIP. Example: 250 townhouses in one 20772 subdivision each recorded as "sold" for $8,500,000 on
   2025-11-24, coded (1) arm's-length; 210 parcels at $8,000,000 on 2025-04-11 sit in the training window. Train
   32,919 → 32,597, calibration 3,779 → 3,499, test 6,229 → 6,200, repeat pairs 10,244 → 10,179.
2. **Absolute-error loss** (median of log price). Calibration mdae 0.0582 → 0.0561; inner fold 0.0521 → 0.0494.
3. **Recency weights**, with a 1.5-year half-life before the cutoff. Calibration 0.0561 → 0.0550; inner 0.0494 → 0.0465.

**Tried and dropped (no validation gain):**
- Leakage-safe neighbour features: k nearest same-use prior sales, time-adjusted price per sq ft, a subdivision mean,
  all strictly before each sale. They cut the calibration MAE but raised the mdae on both folds.
- A second-stage kNN smoothing of out-of-fold residuals: no gain at any k ∈ {10, 20, 50} or shrinkage λ ∈ {2, 5, 10, 20}.
- Lat/lon rotations: neutral.
- Monotone constraints on living area and land: neutral on calibration, worse on the inner fold (0.0465 → 0.0497).
- Leaf and learning-rate variants: within noise.

Not reached in the time box: submarket repeat-sales indices, adaptive (CQR or normalised) intervals, extra data layers.

**Test results** on the 2026 sales. 95% CIs come from a paired cluster bootstrap with 2,000 draws over 290 cells of
about 2 km each.

| Test set | Metric | Old (shipped) | v2 | v2 − old [95% CI] |
|---|---|---|---|---|
| original, n 6,229 | median abs log error | 0.0670 [0.0622, 0.0710] | **0.0629** [0.0586, 0.0677] | −0.0041 [−0.0060, −0.0015] |
| | within 10% | 66.6% | 67.3% | +0.7 pp [−0.4, +1.8] (n.s.) |
| | within 20% | 85.0% | 85.2% | +0.1 pp [−0.5, +0.7] (n.s.) |
| | mean abs log error | 0.129 | 0.115 | |
| | 80% interval coverage | 82.9% | **75.0%** | −7.9 pp [−9.0, −6.8] |
| after F6, n 6,200 | median abs log error | 0.0668 | 0.0628 | −0.0040 [−0.0060, −0.0013] |
| | 80% interval coverage | 83.0% | 75.1% | |

- The interval half-width q is 0.174 for the old model, a range about 35% wide. For v2, q is 0.124, about 25% wide.
- Coverage by decile of the model value, original test set:
  - old: 73, 83, 81, 82, 85, 87, 87, 89, 87, 76%
  - v2: 59, 77, 72, 71, 73, 81, 81, 83, 77, 77%

**Reading.**
- v2's point estimate is better, and the gain is significant: about 6% lower median error. v2 beats the old model on
  54% of test sales.
- **v2's interval is not acceptable as it stands.** Its 80% interval covers only 75% of 2026 sales. Two reasons:
  - The cleaned 2025-H2 window was easier than 2026 (calibration mdae 0.055 against 0.063 on test).
  - The old interval was partly widened by the bulk-deed junk in its calibration window.
- Before v2 ships, its interval needs a calibration that holds up over time, for example a longer window or the old
  q. That choice has to be made WITHOUT reusing this test set, so the coverage above stays the honest out-of-sample
  figure.
- Coverage is lowest in the cheapest decile under both models.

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

## 8. Uncertainty, P(over-assessed) and sales chasing (2026-12-05 night; NOT in the site data)

Built against the shipped model (`avm-a-2026-12-05`). Nothing in `web/public/data/` changed: every
number the site and the film already use is unchanged. Scripts: `decision.py` (writes
`out/decision.json`), `analysis.py: sales_chasing_and_equity` (not yet called by `meta.py`),
`ratio_stats.py: cluster_bootstrap`. CIs: census-tract cluster bootstrap, 1,000 draws, seed 0,
percentile 95% (621 tracts in the test set). Tests: 16 passing (3 new: conformal CDF math, threshold
selection takes no test data, bootstrap reproducible with a seed).

### 8a. Headline numbers with 95% CIs (2026 test sales, n = 6,229)
| | Value | 95% CI |
|---|---|---|
| Model within 10% | 66.6% | 64.0–69.2% |
| Model median abs log error | 0.067 | 0.062–0.071 |
| State × market factor within 10% | 55.0% | 52.6–57.4% |
| Model minus state, within 10% (paired) | +11.6 pp | +9.2 to +14.5 pp |
| Model minus state, median abs log error (paired) | −0.020 | −0.026 to −0.015 |
| Sales where the model is closer than the state | 56.5% | 54.3–58.7% |
| 80% interval coverage | 82.9% | 81.0–84.8% |
| Flag 2 precision (current ratio rule) | 75.1% | 67.9–80.6% |
| Flag 2 recall (current ratio rule) | 17.3% | 12.6–22.8% |
| Flag 1-or-2 precision (current rule) | 59.1% | 52.9–65.0% |

The model beats the state's own value on the same sales, and the gap's CI excludes zero.

### 8b. P(over-assessed), calibrated
- **Finding:** the state's value carries information the model lacks. On sales after the valuation
  date, log(market/model) rises 0.18 (2024 values) to 0.60 (2025 values) per unit of log(state/model).
  A probability that ignores this (pure conformal on the model's residuals) is over-confident: test
  calibration slope 0.61.
- **Method chosen** on the 2025-H2 calibration sales only, by out-of-fold log loss (5 folds of whole
  tracts), among pooled conformal (0.550), one shrinkage line (0.533) and **a shrinkage line + conformal
  CDF per valuation group (0.518, chosen)**: r = a_g + b_g·s by least absolute deviations, then the
  split-conformal CDF of the remainder; P(over) = F_g((1 − b_g)s − a_g).
- **Test (once):** Brier 0.193 [0.182, 0.203] vs 0.222 for the base rate (skill 13%); log loss 0.575
  [0.549, 0.601]; ECE 0.052 [0.030, 0.079]; calibration slope 0.93 (1 = ideal), intercept +0.17;
  AUC 0.716 [0.688, 0.744] (the raw ratio ranks at 0.708). Mean P 0.278 vs observed 0.323: it
  under-predicts slightly, mostly for the Jan 2026 group, which has no post-valuation sales in the
  calibration window (bins 0.4–0.6 observe 0.61–0.80). P(more than 10% over): ECE 0.033, mean 0.149 vs
  0.138 observed.
- Reliability (test): 0.06→0.12, 0.16→0.18, 0.25→0.26, 0.34→0.42, 0.44→0.61, 0.55→0.80, 0.64→0.61,
  0.75→0.69, 0.86→0.74, 0.96→0.81 (mean P → observed share).
- **Expected excess value** E[(state − market)+]: mean predicted $19,346 [17,362–21,542] vs realised
  $17,439 [15,350–19,559] on the test sales.
- Meaning: P is about what an arm's-length SALE at the valuation date would show; it includes sale-price
  noise, which is what can be validated.

### 8c. Flag rule on P (proposed; NOT shipped, the site keeps the ratio rule)
- Flag 2 = P(over) ≥ 0.50: the Bayes rule for equal costs, and the plain meaning of "likely". Fixed, not
  fitted. (Unconstrained F0.5 peaks lower, at 0.34.)
- Flag 1 = P(over) ≥ 0.34: maximises F0.5 on calibration out-of-fold probabilities. F0.5 weights precision
  twice, because form 0726-A says SDAT "may also increase" the value on appeal.
- Test: flag 2 precision **75.8% [67.9, 81.8]**, recall 16.3% [12.0, 21.1], 433 flagged. Flag 1-or-2
  59.5% [53.5, 65.3], recall 44.3%. Same as the ratio rule within the CIs, so the film's numbers stand.
  On all parcels, the production refit would flag 7.3% (flag 2) against 3.9% under the ratio rule. **Not
  adopted tonight.**
- Appeal benefit, conditional on unknowns (no appeal success rate is published per home; none is
  assumed). Rule: appeal if (state − E[market]) × rate > c/π. On test, at c/π = $0 it says appeal for
  8.0% of sales; 74% of them are over-assessed; realised mean $539/yr [369, 747] if π = 1. At $100:
  5.5%, $570 [347, 870]. At $400: 3.0%, $332 [44, 738].

### 8d. Sales chasing, IAAO App. B (tract-cluster CIs)
**B.3 split sample** (12 months before vs after the valuation date):

| Group (valued) | COD before | COD after | Difference [CI] |
|---|---|---|---|
| 2026 | 3.88 | 8.94 | +5.05 [4.45, 5.65] |
| 2025 | 3.52 | 12.07 | +8.55 [7.71, 9.38] |
| 2024 | 3.94 | 11.80 | +7.87 [7.08, 8.66] |

**B.4 concentration** (share of ratios within ±2% of the median):

| Group (valued) | Before | After | IAAO critical share at a minimum COD of 4% |
|---|---|---|---|
| 2026 | 48.5% [44.1, 54.8] | 16.8% | 32% |
| 2025 | 46.1% | 13.9% | 32% |
| 2024 | 39.6% | 12.1% | 32% |

- All three groups exceed the critical share before the valuation date and fall well below it after.
- **B.1 value change, with a placebo** (parcels that sold AFTER the valuation date). Location is held
  fixed against unsold parcels in the same tract.
  - **2025 group:** sold-before parcels rose 5.5% more than their tract's unsold parcels [3.3, 7.9];
    sold-after parcels rose 0.25% more. The chasing gap is 5.3% [3.2, 7.3]. Sold minus unsold is
    6.5 pp, above IAAO's 5 pp tolerance.
  - **2025 group slope:** 69% of a sale's price surprise ends up in the new value [62, 75]. For sales
    after the valuation date it is 6% [3, 13].
  - **2026 group:** chasing gap 1.9% [0.6, 3.6], significant but under the 5 pp tolerance; slope gap −0.04
    [−0.10, 0.00].
  - **2024 group:** NOT VALID. The value change is 0 for every parcel, so in this file the base-cycle value
    equals the current one for that group. Not investigated.
- **Conclusion the tests support:** in every group, ratios on sales the assessor could see are far more
  uniform than on later sales. IAAO's B.4 screen fires for all three groups. For the 2025 group, B.1
  shows sold parcels were revalued toward their sale prices beyond IAAO's tolerance. These tests cannot
  separate deliberate chasing from data updates that a sale triggers (e.g. a renovation recorded at
  sale), and IAAO itself says to investigate further before concluding.

### 8e. Vertical equity with CIs (sales after the valuation date)
| Group (valued) | PRD | PRB | Reading |
|---|---|---|---|
| 2026 | 1.004 [1.002, 1.007] | +0.013 [−0.006, 0.031] | within IAAO ranges |
| 2025 | 1.019 [1.013, 1.025] | −0.039 [−0.057, −0.020] | mildly regressive, inside the ±0.05 band, CI excludes 0 |
| 2024 | 1.006 [1.002, 1.013] | +0.010 [−0.021, 0.043] | within IAAO ranges |

Decile-of-proxy medians with CIs are in `analysis.sales_chasing_and_equity()["vertical"]`. These are
descriptive, not causal. The demographic equity analysis is unchanged: no inputs changed.

### 8f. Not done tonight
- Prior SDAT cycles and published PTAAB/SDAT appeal-outcome statistics were not fetched. No appeal
  success rate is used anywhere.
- The new per-parcel fields `p_over`, `p_over_10`, `exp_excess_tax_yr` are designed and validated
  (`decision.production_fields`) but not exported.
- `export.py` bug for the next rebuild: `COLS` lacks `sdat_url`, but `write_shards` still writes
  `r.sdat_link`, so rows will have 24 values for 23 columns (see `MODEL_COORD.md` R4).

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
