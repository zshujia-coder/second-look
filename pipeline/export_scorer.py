"""Export the production valuation model (variant A) as a portable, deterministic scorer.

Writes:
  web/scorer/avm-a.json            the fitted HistGradientBoosting trees + index + interval constants
  web/scorer/features/<zip>.json   per-parcel model inputs (encoded exactly as the model saw them)
  pipeline/out/scorer_check.json   proof: a pure-Python walk of the exported trees reproduces
                                   sklearn's predict, and the published model_value in web/public/data

The website and the ChatGPT integration both call web/src/lib/scorer.ts, which walks these trees.
Only the living-area input changes in a scenario; every other input stays at the parcel's record.

Usage: python -I export_scorer.py
"""
import json
import os
import sys

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import model as M  # noqa: E402
from load import load_parcels, RES_LU  # noqa: E402
from sales import extract_sales, repeat_pairs, fit_index  # noqa: E402

WEB = os.path.abspath(os.path.join(HERE, "..", "web"))
PUB = os.path.join(WEB, "public", "data")
OUTD = os.path.join(WEB, "scorer")
MODEL_VERSION = "avm-a-2026-12-05"


def build():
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
    R = M.Recipe(P, F, sales, pairs, M.PROD["train"], "A")
    pc = sales[M.in_win(sales, M.PROD["calib"])]
    pl = R.predict_log(P, F, pc["acct"])
    err = pl + (R.idx.log_at(pc["date"]) - R.idx.log_at([R.ref] * len(pc))) - np.log(pc["price"].to_numpy())
    q = M.conformal_q(np.abs(err))
    return df, P, F, R, q, full_idx


def finite(t):
    # sklearn uses +inf thresholds ("every non-missing value goes left"); JSON has no inf, and
    # x <= DBL_MAX holds for every finite x, so the largest double is an exact stand-in.
    return float(np.clip(t, -np.finfo(float).max, np.finfo(float).max))


def export_trees(m):
    """Each node: [feature, threshold_or_bitset_idx, left, right, missing_left, is_cat, value]; leaves: [-1, value]."""
    trees = []
    for it in m._predictors:
        assert len(it) == 1
        nodes = it[0].nodes
        out = []
        for n in nodes:
            if n["is_leaf"]:
                out.append([-1, float(n["value"])])
            else:
                is_cat = bool(n["is_categorical"])
                out.append([int(n["feature_idx"]),
                            int(n["bitset_idx"]) if is_cat else finite(float(n["num_threshold"])),
                            int(n["left"]), int(n["right"]), int(bool(n["missing_go_to_left"])), int(is_cat)])
        trees.append(out)
    return trees


def export_bitsets(m):
    """Bitsets are stored per predictor; concatenate with offsets."""
    per_tree = []
    for it in m._predictors:
        b = it[0].raw_left_cat_bitsets
        per_tree.append([[int(w) for w in row] for row in np.asarray(b)])
    return per_tree


def walk(tree, bits, x):
    i = 0
    while True:
        n = tree[i]
        if n[0] == -1:
            return n[1]
        f, thr, left, right, miss_left, is_cat = n
        v = x[f]
        if v is None or (isinstance(v, float) and np.isnan(v)):
            i = left if miss_left else right
        elif is_cat:
            c = int(v)
            words = bits[thr]
            inside = 0 <= c < 32 * len(words) and (words[c // 32] >> (c % 32)) & 1
            i = left if inside else right
        else:
            i = left if v <= thr else right


def main():
    import joblib
    cache = os.path.join(HERE, "out", "scorer_fit.joblib")
    if os.path.exists(cache):
        F, R, q, full_idx = joblib.load(cache)
    else:
        _, _, F, R, q, full_idx = build()
        os.makedirs(os.path.dirname(cache), exist_ok=True)
        joblib.dump((F, R, q, full_idx), cache)
    m = R.m
    trees = export_trees(m)
    bits = export_bitsets(m)
    baseline = float(np.asarray(m._baseline_prediction).ravel()[0])
    idx_mid_ms = [float(t / 1e6) for t in full_idx.mid]
    obj = {
        "version": MODEL_VERSION,
        "kind": "sklearn HistGradientBoostingRegressor, squared error, log(price) target",
        "sklearn": __import__("sklearn").__version__,
        "features": R.cols,
        "categorical": M.CAT,
        "living_area_feature": "log_sqft",
        "baseline": baseline,
        "ref_date": str(R.ref.date()),
        "train_window": list(M.PROD["train"]),
        "calib_window": list(M.PROD["calib"]),
        "q_log": q,
        "interval_nominal": M.NOMINAL,
        "index": {"method": "Bailey-Muth-Nourse repeat sales, quarterly, read by linear interpolation between "
                            "quarter midpoints, held flat outside", "mid_ms": idx_mid_ms,
                  "logq": [float(v) for v in full_idx.logq]},
        "rounding": "model_value, model_lo, model_hi rounded to the nearest $100 (as published)",
        "inputs": "features/<zip>.json rows are already passed through the model's own categorical OrdinalEncoder "
                  "(m._preprocessor); unseen categories are null (missing), exactly as sklearn predicts",
        "trees": trees,
        "bitsets": bits,
    }
    os.makedirs(OUTD, exist_ok=True)
    with open(os.path.join(OUTD, "avm-a.json"), "w") as f:
        json.dump(obj, f, separators=(",", ":"), allow_nan=False)

    # per-parcel encoded inputs for every parcel the site shows a model value for
    feats = F[R.cols]
    zips = sorted(fn[:-5] for fn in os.listdir(os.path.join(PUB, "parcels")) if fn.endswith(".json"))
    os.makedirs(os.path.join(OUTD, "features"), exist_ok=True)
    check = {"n": 0, "sk_vs_walk_max_abs": 0.0, "published_match": 0, "published_n": 0, "mismatches": []}
    lvd = {}
    for z in zips:
        sh = json.load(open(os.path.join(PUB, "parcels", z + ".json")))
        c = {k: i for i, k in enumerate(sh["cols"])}
        rows = [r for r in sh["rows"] if r[c["model_value"]] is not None]
        if not rows:
            continue
        accts = [r[c["acct"]] for r in rows]
        X = feats.loc[accts]
        pl = m.predict(X.to_numpy())
        X = pd.DataFrame(m._preprocessor.transform(X.to_numpy()), index=X.index)
        out = {}
        for r, a, xrow, p in zip(rows, accts, X.to_numpy(), pl):
            xr = [None if (isinstance(v, float) and np.isnan(v)) else float(v) for v in xrow]
            out[a] = xr
            vd = r[c["val_date"]]
            if vd not in lvd:
                lvd[vd] = float(full_idx.log_at([pd.Timestamp(vd)])[0] - full_idx.log_at([R.ref])[0])
            if check["n"] < 4000:   # pure-Python walk agrees with sklearn
                w = baseline + sum(walk(t, b, xr) for t, b in zip(trees, bits))
                check["sk_vs_walk_max_abs"] = max(check["sk_vs_walk_max_abs"], abs(w - p))
            check["n"] += 1
            mv = round(float(np.exp(p + lvd[vd])), -2)
            check["published_n"] += 1
            if abs(mv - r[c["model_value"]]) < 0.5:
                check["published_match"] += 1
            else:
                check["mismatches"].append({"acct": a, "ours": mv, "published": r[c["model_value"]]})
        with open(os.path.join(OUTD, "features", z + ".json"), "w") as f:
            json.dump(out, f, separators=(",", ":"), allow_nan=False)
    check["log_index_shift_by_val_date"] = lvd
    # parcels whose record changed between the published build and this re-pull: the scenario is not offered
    with open(os.path.join(OUTD, "baseline-mismatch.json"), "w") as f:
        json.dump(sorted(x["acct"] for x in check["mismatches"]), f)
    check["q_log"] = q
    os.makedirs(os.path.join(HERE, "out"), exist_ok=True)
    json.dump(check, open(os.path.join(HERE, "out", "scorer_check.json"), "w"), indent=1)
    print(json.dumps({k: v for k, v in check.items() if k != "mismatches"}, indent=1))
    print("mismatches sample:", check["mismatches"][:5])


if __name__ == "__main__":
    main()
