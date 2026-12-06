# Data contract: pipeline → web

The pipeline (`pipeline/`, Python) writes ONLY into `web/public/data/`. The web app (`web/`, Next.js) reads ONLY these files.
Every number in these files comes from a downloaded source file. Nothing is hand-typed, estimated as a placeholder or invented.
If a value cannot be measured, it is `null` and the UI says "not measured".

**Privacy, hard rule:** these files never contain owner names, grantor names, or a per-parcel homestead-application status.
Homestead figures are shipped as county and zip aggregates only. A person checks their own status through the SDAT link.

## Files

### `meta.json`
```jsonc
{
  "generated_at": "ISO-8601",
  "vintage": "string, e.g. 'SDAT open data pulled 2026-12-05'",
  "replication": [
    { "label": "PG Group 2 residential value, new", "published": 51.76e9, "ours": 51.53e9, "unit": "USD",
      "diff_pct": -0.44, "source_url": "...", "source_page": "p. 7" }
  ],
  "backtest": {
    "train": { "label": "2025 arm's-length sales", "n": 0 },
    "test":  { "label": "2026 arm's-length sales", "n": 0 },
    "baseline": { "name": "SDAT value × market factor", "mdae_log": 0.0, "within10": 0.0 },
    "model":    { "name": "gradient-boosted AVM", "mdae_log": 0.0, "within10": 0.0 },
    "flag": { "rule": "string", "precision": 0.0, "recall": 0.0, "base_rate": 0.0, "n_flagged": 0 },
    "interval": { "method": "split conformal", "nominal": 0.8, "empirical_coverage": 0.0 }
  },
  "ratio_study": {
    "in_sample":     { "n": 0, "median_ratio": 0.0, "cod": 0.0, "prd": 0.0, "prb": 0.0 },
    "out_of_sample": { "n": 0, "median_ratio": 0.0, "cod": 0.0, "prd": 0.0, "prb": 0.0 },
    "iaao_targets": { "cod_max": 15, "prd_range": [0.98, 1.03], "prb_range": [-0.05, 0.05], "source_url": "..." },
    "by_decile": [ { "decile": 1, "price_lo": 0, "price_hi": 0, "median_ratio": 0.0, "n": 0 } ]
  },
  "homestead": {
    "owner_occupied": 0, "no_application": 0, "share": 0.0,
    "by_purchase_year": [ { "year": 2020, "owner_occupied": 0, "no_application": 0 } ],
    "code_meanings": { "<code>": "meaning" }, "codes_verified": false, "verification_note": "how verified",
    "avg_credit_usd": null
  },
  "tax": {
    "rates": [ { "name": "PG County", "rate_per_100": 0.0, "source_url": "..." } ],
    "homestead_cap_pct": 3,
    "appeal": { "who_can_appeal_now": "exact text", "deadline": "YYYY-MM-DD", "source_url": "...", "routes": [ { "name": "", "deadline_rule": "", "url": "" } ] }
  },
  "equity": {              // M3, may be null. Descriptive only — never present as causal.
    "question": "", "unit": "", "n_sales": 0, "n_tracts": 0, "acs": "", "ci_method": "",
    "by": [ { "variable": "share_black|income|share_hispanic",
              "quintiles": [ { "quintile": 1, "var_lo": 0.0, "var_hi": 0.0, "n_sales": 0, "n_tracts": 0,
                               "median_ratio": 0.0, "ci95": [0.0, 0.0] } ],
              "top_minus_bottom": 0.0, "top_minus_bottom_ci95": [0.0, 0.0] } ],
    "within_price_band": { "variable": "share_black", "bands": { "low": { "top_minus_bottom": 0.0, "ci95": [0.0, 0.0], "n_sales": 0 } }, "note": "" },
    "caveat": "", "reference": "", "reference_url": "", "sources": [""]
  },
  "sources": [ { "name": "", "url": "", "license": "" } ],
  "limitations": [ "string" ]
}
```

### `zips.json`
An array of `{ zip, city, n_parcels, n_residential, median_assessment, median_ratio, pct_flagged, homestead_gap_share, lat, lon }`.

### `zips.geojson`
A FeatureCollection of simplified Census ZCTA polygons for the PG zips, each with `properties.zip`. Source: Census TIGER/Line (public domain).

### `streets.json`
`{ "v": 1, "rows": [[ "KNOX RD", "20740", 37 ], ...] }`
Each row is street label (upper case, normalized suffix), zip, and parcel count. It drives autocomplete: the user types an address, the app matches street plus zip, then loads that zip's shard.

### `parcels/<zip>.json`
```jsonc
{
  "zip": "20740",
  "cols": ["acct","addr","lat","lon","use","year_built","sqft","land_sqft","dwelling","grade",
           "assess_cur","assess_prior","model_value","model_lo","model_hi","ratio","flag",
           "est_excess_value","est_excess_tax_yr","last_sale_price","last_sale_date","comps","val_date"],
  "rows": [[ ... ]],
  "sales_cols": ["addr","lat","lon","price","date","sqft","year_built","assess_at_sale","time_adj_price"],
  "sales": [[ ... ]]
}
```
- `flag`: 0 = in line, 1 = worth a look, 2 = likely over-assessed. Thresholds are documented in `meta.backtest.flag.rule`.
- `comps`: up to 5 indices into this shard's `sales` array: similar nearby arm's-length sales, time-adjusted.
- Residential parcels only get model fields. Other parcels have `null` model fields.
- `val_date`: SDAT valuation date of `assess_cur` (`"2024-01-01"`, `"2025-01-01"` or `"2026-01-01"`). `model_value`, `model_lo`, `model_hi` and `ratio` are stated at this same date. It also picks the appeal route (see `meta.tax.appeal.routes`).
- `sdat_url` was dropped 2026-12-05 (login-only deep link, 30 MB): use `meta.sdat_link` (anonymous search route + account number).

### `points.bin` + `points.json`
For the WebGL hero:
- `points.bin` is a Float32Array, interleaved `[lon, lat, ratio]` per residential parcel (≤150k, downsample evenly if more).
- `points.json` is `{ count, stride: 3, bounds: [minLon, minLat, maxLon, maxLat], ratio_domain: [lo, hi] }`.

## Milestones
- **M1 (first, fast):** `meta.json` (partial is fine: real fields only, the rest `null`), `points.bin`/`points.json`, `parcels/20740.json`, `streets.json` rows for 20740. The web agent integrates against these.
- **M2:** all zip shards, `zips.json`, `zips.geojson`, the full `meta.json`.
- **M3:** the equity stretch and final numbers. `pipeline/REPORT.md` records every number with its script.

Shape changes: edit this file first and add a line to `docs/CHANGES.md`. The other side reads both.
