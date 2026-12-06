#!/usr/bin/env python3
"""Every record behind the replicated total, for the film's replicate scene: the pipeline's own definition (pipeline/analysis.py
replicate(): Group 2 = SDAT 'Date Assessed' 2026.01, residential land use R/TH/U, new value = 'Current Cycle' land + improvements),
summed record by record. ASSERTS the sum equals meta.json replication[1].ours, so the curve the film draws IS the published claim.

    pipeline/.venv/bin/python video/tools/replicate_points.py

→ video/public/secondlook/data/replicate.json  {n, total, published, diff_pct, cum: [[k, running total], …] (records sorted by value, ≤ 1,200 knots)}
"""
import json, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
PIPE = os.path.join(ROOT, "pipeline")
META = os.path.join(ROOT, "web", "public", "data", "meta.json")
OUT = os.path.join(ROOT, "video", "public", "secondlook", "data", "replicate.json")
sys.path.insert(0, PIPE); os.chdir(PIPE)
if os.path.exists(OUT) and os.path.getmtime(OUT) > os.path.getmtime(META) and "--force" not in sys.argv:
    print(f"  replicate points: cached"); sys.exit(0)

import analysis as AN  # noqa: E402  (the pipeline's own module: G2)
from load import load_parcels, RES_LU  # noqa: E402

meta = json.load(open(META)); rep = meta["replication"][1]
assert "(new)" in rep["label"], rep["label"]
df = load_parcels()
g = df[(df["cur_date"] == AN.G2) & df["lu"].isin(RES_LU)]
v = np.sort(g["fcv_cur"].fillna(0).to_numpy(dtype=float))
total = float(v.sum())
print(f"  records {len(v):,}  total {total:,.0f}  meta ours {rep['ours']:,.0f}  published {rep['published']:,.0f}")
if abs(total - rep["ours"]) > 1:
    sys.exit("✗ the record-by-record sum does not equal meta.json replication[1].ours")
cum = np.cumsum(v)
idx = np.unique(np.concatenate([np.linspace(0, len(v) - 1, 1200).astype(int), [len(v) - 1]]))
os.makedirs(os.path.dirname(OUT), exist_ok=True)
json.dump({"n": int(len(v)), "total": total, "published": rep["published"], "diff_pct": rep["diff_pct"], "label": rep["label"],
           "source_page": rep["source_page"], "cum": [[int(i + 1), float(cum[i])] for i in idx]}, open(OUT, "w"))
print(f"  ✓ replicate → {os.path.relpath(OUT, ROOT)}")
