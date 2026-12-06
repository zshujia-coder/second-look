#!/usr/bin/env python3
"""Every test sale's prediction, for the film's backtest + flag scenes. NOTHING here is new modelling: it re-runs the pipeline's own
backtest code (pipeline/model.py: Recipe, the baseline, flag_parts' score) on the same windows and seed, and saves the per-sale arrays
the pipeline only summarises. It then ASSERTS that the arrays reproduce meta.json (within-10 % for model and baseline, test n, flag
precision / recall / n flagged), so the film can never plot a population that disagrees with the published numbers.

    pipeline/.venv/bin/python video/tools/backtest_points.py      (≈ 1–3 min; cached: skipped if the output is newer than meta.json)

→ video/public/secondlook/data/backtest.json
    {n, price[], model_ratio[], base_ratio[], flag_score[], over[], threshold_flag2, k}
    price        sale price (USD)
    model_ratio  our model's forecast for the sale date ÷ sale price  (variant A, no SDAT value)
    base_ratio   SDAT value × one market factor, indexed to the sale date ÷ sale price  (the pipeline's baseline)
    flag_score   log(SDAT value / model value at the valuation date)  (pipeline flag_parts, variant A)
    gap          log(SDAT value / the sale price time-adjusted to the valuation date)
    over         gap > 0: SDAT value above that price  (the flag's truth)
"""
import json, os, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(os.path.dirname(HERE))
PIPE = os.path.join(ROOT, "pipeline")
META = os.path.join(ROOT, "web", "public", "data", "meta.json")
OUT = os.path.join(ROOT, "video", "public", "secondlook", "data", "backtest.json")
sys.path.insert(0, PIPE)
os.chdir(PIPE)

if os.path.exists(OUT) and os.path.getmtime(OUT) > os.path.getmtime(META) and "--force" not in sys.argv:
    print(f"  backtest points: cached ({os.path.relpath(OUT, ROOT)})"); sys.exit(0)

import model as M  # noqa: E402  (the pipeline's own module)
from load import load_parcels, RES_LU  # noqa: E402
from sales import extract_sales, repeat_pairs, fit_index  # noqa: E402

meta = json.load(open(META))
df = load_parcels()
P = df.set_index("acct", drop=False)
F = M.parcel_features(df).set_index(df["acct"])
sales = extract_sales(df)
pairs = repeat_pairs(df)
sales = sales[sales["acct"].isin(P.index[P["lu"].isin(RES_LU)])]
sales["vd"] = M.val_date(P.loc[sales["acct"], "cur_date"]).to_numpy()
sales["fcv"] = P.loc[sales["acct"], "fcv_cur"].to_numpy()
sales = sales[(sales["fcv"] > 0) & sales["vd"].notna()].reset_index(drop=True)
full_idx = fit_index(pairs, "2100-01-01")
te = sales[M.in_win(sales, M.WIN["test"])].reset_index(drop=True)

R = M.Recipe(P, F, sales, pairs, M.WIN["train"], "A")
pl = R.predict_log(P, F, te["acct"])
fc = pl + (R.idx.log_at(te["date"]) - R.idx.log_at([R.ref] * len(te)))
err = fc - np.log(te["price"].to_numpy())
tr = sales[M.in_win(sales, M.WIN["train"])]
k = float(np.median(np.log(tr["price"].to_numpy()) - np.log(tr["fcv"].to_numpy()) - (R.idx.log_at(tr["date"]) - R.idx.log_at(tr["vd"]))))
berr = np.log(te["fcv"].to_numpy()) + k + (R.idx.log_at(te["date"]) - R.idx.log_at(te["vd"])) - np.log(te["price"].to_numpy())
model_at_vd = pl + (full_idx.log_at(te["vd"]) - full_idx.log_at([R.ref] * len(te)))
score = np.log(te["fcv"].to_numpy()) - model_at_vd
gap = np.log(te["fcv"].to_numpy()) - (np.log(te["price"].to_numpy()) + (full_idx.log_at(te["vd"]) - full_idx.log_at(te["date"])))
over = gap > M.OVER

bt, fl = meta["backtest"], meta["backtest"]["flag"]
w10 = lambda e: float(np.mean(np.abs(np.exp(e) - 1) < 0.10))
t2 = np.log(fl["threshold_flag2"])
f2 = score > t2
checks = [
    ("test n", len(te), bt["test"]["n"], 0),
    ("train n", R.n_train, bt["train"]["n"], 0),
    ("model within10", w10(err), bt["model"]["within10"], 1e-6),
    ("baseline within10", w10(berr), bt["baseline"]["within10"], 1e-6),
    ("n flagged", int(f2.sum()), fl["n_flagged"], 0),
    ("flag precision", float(over[f2].mean()), fl["precision"], 1e-6),
    ("flag recall", float(f2[over].mean()), fl["recall"], 1e-6),
    ("base rate", float(over.mean()), fl["base_rate"], 1e-6),
]
bad = [f"  ✗ {n}: ours {a} vs meta {b}" for n, a, b, tol in checks if abs(float(a) - float(b)) > tol]
for n, a, b, _ in checks:
    print(f"  {n:18} {a!s:>22}   meta {b}")
if bad:
    print("\n".join(bad)); sys.exit(4)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
r = lambda a, d=5: [round(float(x), d) for x in a]
json.dump({"n": int(len(te)), "price": r(te["price"].to_numpy(), 0), "model_ratio": r(np.exp(err)), "base_ratio": r(np.exp(berr)),
           "flag_score": r(score), "gap": r(gap), "over": [int(x) for x in over], "threshold_flag2": fl["threshold_flag2"], "k": k,
           # the fitted model itself, for the film's ASCII diagram (Model.tsx): how many trees early stopping kept, their size, the inputs
           "gbm": {"trees": int(R.m.n_iter_), "max_leaf_nodes": int(R.m.max_leaf_nodes), "learning_rate": float(R.m.learning_rate),
                   "features": list(R.cols), "n_train": int(R.n_train)},
           "reproduces": {n: float(a) for n, a, _, _ in checks}}, open(OUT, "w"))
print(f"  ✓ backtest points → {os.path.relpath(OUT, ROOT)} ({len(te):,} sales, every check reproduces meta.json)")
