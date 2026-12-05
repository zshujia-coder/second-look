#!/usr/bin/env bash
# Rebuild every output in web/public/data from pipeline/raw, then test.
#   pipeline/run.sh          full rebuild (uses the raw files already on disk)
#   pipeline/run.sh pull     re-download the SDAT parcel file first
#   pipeline/run.sh test     tests only
set -euo pipefail
cd "$(dirname "$0")"
PY=".venv/bin/python"
if [ ! -x "$PY" ]; then
  python3 -m venv .venv && .venv/bin/pip install -q -r requirements.txt
fi
if [ "${1:-}" = "test" ]; then exec "$PY" -m pytest -q tests; fi
if [ "${1:-}" = "pull" ]; then nice -n 10 "$PY" -I pull_sdat.py; fi
for f in raw/sdat_pg2/pg_full.csv raw/sdat_press/ra2026.txt raw/sdat_rates/sdat_rates_2027.txt raw/dls_rates/2026CountyMunicipalPropTaxRate.txt raw/dls_homestead/h2026.txt raw/sdat_appeal/appeal.txt raw/sdat_appeal/petition_0726A.txt; do
  [ -f "$f" ] || { echo "missing $f (see REPORT.md, Data)"; exit 1; }
done
mkdir -p out
nice -n 10 "$PY" -I export.py          # model backtest + production fit + shards, streets, points
nice -n 10 "$PY" -I meta.py            # replication, ratio study, homestead, rates, appeal -> meta.json, zips.json
nice -n 10 "$PY" -I geo.py             # zips.geojson
if [ -f equity.py ]; then nice -n 10 "$PY" -I equity.py; fi
"$PY" -m pytest -q tests
