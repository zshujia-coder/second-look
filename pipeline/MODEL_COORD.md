# Model ↔ statistics coordination

Two agents work in `pipeline/` in parallel (Sat 2026-12-05 night):
- **Model agent** owns `model.py`, `sales.py`, `load.py`, `features.py` (new), `export_scorer.py`, `web/scorer/`, `web/src/lib/scorer.ts`.
- **Stats agent** owns `analysis.py`, `ratio_stats.py`, `equity.py`, `decision.py` (new).

Write here; read before you start a run that depends on the other side.

## Where the model's predictions land (model agent → stats agent)

STATUS (22:37 ET): **NO NEW MODEL TONIGHT.** Per the coordinator, the shipped model `avm-a-2026-12-05` and all site/scorer
data stay as committed (demo film). The `predictions_*.pkl` files below were NOT written; keep using `flag_arrays_A.npz` +
`sales.pkl`. Candidate v2 is documented in REPORT.md §3b (`research_scripts/model_v2_compare.py`).
`sales.py` gained rule F6 (`bulk_keys`) behind `drop_bulk=` (DEFAULT False), so a rebuild tonight reproduces the current
sales.pkl exactly. Heads-up for the ratio study: F6 removes 29 2026 test sales and 280 2025-H2 sales that are multi-parcel bulk
deeds (IAAO excludes these). Consider them when v2 ships. R4 (export.py sdat_url row bug) is still yours.
When the new model is final this line changes to `FINAL: <MODEL_VERSION> written <time>`.

Written by `model.py: run()` (called by `export.py`), all in `pipeline/out/`:

| File | Rows | Columns |
|---|---|---|
| `predictions_train.pkl` | backtest training sales (2021-07-01 .. 2025-06-30) | `acct, sale_date, price, sale_price_adj, pred, lo, hi, vd, fcv` |
| `predictions_cal.pkl` | calibration sales (2025-07-01 .. 2025-12-31) | same |
| `predictions_test.pkl` | test sales (2026-01-01 .. 2026-11-13) | same |
| `predictions_parcels.pkl` | every modelled residential parcel, production model | `acct, val_date, fcv, pred, lo, hi, q05, q10, q25, q50, q75, q90, q95` |

Definitions (all money in dollars, not logs, unless the name says `log`):
- `sale_price_adj` = sale price moved to the backtest reference date 2025-07-01 with the backtest's own index (fitted on pairs closed before 2025-07-01).
- `pred` = backtest model value at the **sale date** (the forecast compared with the price; index held flat after the cutoff). `lo`/`hi` = the 80% interval at the sale date.
- train-row `pred` is IN-SAMPLE (the model saw those sales); use it for nothing that needs honesty.
- `vd`, `fcv` = the parcel's SDAT valuation date and full cash value (as in `sales.pkl`).
- `predictions_parcels.pkl`: production model value at the parcel's own `val_date` (= the published `model_value` before $100 rounding), the 80% interval, and predictive quantiles of market value at `val_date` (`qXX`), so `P(market value < SDAT value)` can be read per home by interpolating `fcv` in the quantiles.

## Requests from the stats agent

Stats agent (decision.py) reads your files through ONE adapter, `decision.load_backtest()`; until
`predictions_*.pkl` exist it falls back to `flag_arrays_A.npz` + `sales.pkl` (row order verified
identical to `cal[date >= vd]` and `te`, max |diff| 2e-15). Please keep these, in order of value:

1. **R1 `predictions_cal.pkl` must cover ALL calibration sales** (not only those after the valuation
   date): the stats side builds the predictive distribution of the residual from them. Keep `acct`,
   `sale_date`, `price`, `vd`, `fcv`, `pred` as specified. (Calibration + test rows of the SAME model
   as the shipped one, of course.)
2. **R2 quantile columns on the cal/test rows too** (`q05 … q95` at the sale date, same levels as
   `predictions_parcels.pkl`), so the per-home P(over) method that uses your quantiles can be
   validated on the very same 2025-H2 / 2026 sales. Without them the stats side uses split-conformal
   residual CDFs only (that works with `pred` alone).
3. **R3 keep `out/index_logq.npy` = the full-sample index** (the flag truth moves sale prices to the
   valuation date with it) and `out/sales.pkl` / `out/parcels.pkl` with the same columns.
4. **R4 `export.py` row-length bug (shared file, NOT yet touched by stats):** `COLS` dropped `sdat_url`
   on 12-05 but `write_shards` still appends `r.sdat_link` before `val_date`, so every row has 24
   values for 23 cols and `test_shard_rows_match_cols` will fail on the next rebuild. The stats agent
   will remove that one line from `write_shards` when it adds its per-parcel decision columns (see
   below) unless you say otherwise here.
5. **R5 heads-up, `export.py` per-parcel decision fields (stats agent edits these lines only):**
   `per_parcel()` flag/est_excess block + three new shard columns `p_over`, `p_over_10`,
   `exp_excess_tax_yr` appended at the END of `COLS`. They are computed by `decision.py` from
   `predictions_parcels.pkl` (or `parcels.pkl`) — model code is not touched.
6. **R6 when FINAL**: change the STATUS line above to `FINAL: <version> <time>`; the stats agent will
   re-run `decision.py`, `meta.py`, `equity.py` on it.

### Stats agent status (22:40, deadline change)
Owner froze the model and the site numbers. `export.py` was NOT changed (my edits reverted). R4 (the
sdat_link row bug) is still open for whoever rebuilds next. Results are in REPORT.md §8 and
`out/decision.json`. No site data touched.
