"""Old (shipped avm-a-2026-12-05) vs candidate v2 valuation model on the 2026 test sales. Run ONCE.

v2 = the three changes that beat the old model on the 2025-H2 calibration window AND the inner fold
(train 2021-07..2024-06, validate 2024-H2), chosen without the test set:
  1. sales rule F6 (sales.bulk_keys): drop multi-parcel bulk deeds from train/calibration/index pairs
  2. loss = absolute_error (median of log price) instead of squared error
  3. recency weights, half-life 1.5 years before the training cutoff
Everything else (features, windows, split conformal at 80%) is the old recipe.

Both models are scored on BOTH test definitions: the original 6,229 sales and the 6,200 left after F6.
CIs: cluster bootstrap (2,000 draws) over ~2 km grid cells (no-coordinate sales cluster by ZIP+subdivision),
paired (same draw for both models).
Usage: .venv/bin/python -I research_scripts/model_v2_compare.py  -> out/model_v2_compare.json
"""
import json
import os
import sys

import numpy as np
import pandas as pd
from sklearn.ensemble import HistGradientBoostingRegressor

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, HERE)
import model as M  # noqa: E402
from load import load_parcels, RES_LU  # noqa: E402
from sales import extract_sales, repeat_pairs, fit_index  # noqa: E402

HALF_LIFE = 1.5


def prep(P, s):
    s = s[s["acct"].isin(P.index[P["lu"].isin(RES_LU)])].copy()
    s["vd"] = M.val_date(P.loc[s["acct"], "cur_date"]).to_numpy()
    s["fcv"] = P.loc[s["acct"], "fcv_cur"].to_numpy()
    return s[(s["fcv"] > 0) & s["vd"].notna()].reset_index(drop=True)


def fit(F, sales, pairs, v2):
    ref = pd.Timestamp(M.WIN["train"][1])
    idx = fit_index(pairs, ref)
    tr = sales[M.in_win(sales, M.WIN["train"])]
    y = np.log(tr["price"].to_numpy()) + np.log(idx.ratio(ref, tr["date"]))
    X = F.loc[tr["acct"]][M.CAT + M.NUMF].to_numpy()
    cat_idx = list(range(len(M.CAT)))
    if not v2:
        return M.fit_gbm(X, y, cat_idx), idx, ref
    w = 0.5 ** ((ref - tr["date"]).dt.days.to_numpy() / 365.25 / HALF_LIFE)
    m = HistGradientBoostingRegressor(loss="absolute_error", max_iter=2000, learning_rate=0.05, max_leaf_nodes=63,
                                      min_samples_leaf=50, l2_regularization=1.0, categorical_features=cat_idx,
                                      random_state=M.SEED, early_stopping=True, validation_fraction=0.1,
                                      n_iter_no_change=30)
    return m.fit(X, y, sample_weight=w), idx, ref


def err(F, m, idx, ref, S):
    pl = m.predict(F.loc[S["acct"]][M.CAT + M.NUMF].to_numpy())
    return pl + (idx.log_at(S["date"]) - idx.log_at([ref] * len(S))) - np.log(S["price"].to_numpy()), pl


def clusters(P, S):
    la, lo = P.loc[S["acct"], "lat"].to_numpy(), P.loc[S["acct"], "lon"].to_numpy()
    c = np.where(np.isfinite(la), (np.floor(np.nan_to_num(la) / 0.018).astype(int) * 1000 +
                                   np.floor(np.nan_to_num(lo) / 0.023).astype(int)).astype(str),
                 "ng:" + P.loc[S["acct"], "zip5"].astype(str).to_numpy() + ":" + P.loc[S["acct"], "subdiv"].astype(str).to_numpy())
    return pd.factorize(c)[0]


def stats(e, q, pl):
    a = np.abs(e)
    return {"mdae_log": float(np.median(a)), "within10": float(np.mean(np.abs(np.exp(e) - 1) < 0.10)),
            "within20": float(np.mean(np.abs(np.exp(e) - 1) < 0.20)), "coverage80": float(np.mean(a <= q))}


def boot(cl, eo, en, qo, qn, B=2000, seed=0):
    rng = np.random.RandomState(seed)
    groups = [np.where(cl == g)[0] for g in range(cl.max() + 1)]
    keys = ["mdae_log", "within10", "within20", "coverage80"]
    draws = {k: [] for k in keys}
    for _ in range(B):
        ix = np.concatenate([groups[g] for g in rng.randint(0, len(groups), len(groups))])
        so, sn = stats(eo[ix], qo, None), stats(en[ix], qn, None)
        for k in keys:
            draws[k].append((so[k], sn[k], sn[k] - so[k]))
    out = {}
    for k in keys:
        d = np.array(draws[k])
        out[k] = {"old_ci95": np.percentile(d[:, 0], [2.5, 97.5]).tolist(),
                  "new_ci95": np.percentile(d[:, 1], [2.5, 97.5]).tolist(),
                  "new_minus_old_ci95": np.percentile(d[:, 2], [2.5, 97.5]).tolist()}
    out["n_clusters"] = len(groups)
    return out


def by_decile(e, q, pl):
    d = pd.qcut(pl, 10, labels=False)
    return [{"decile": int(k + 1), "n": int((d == k).sum()), "coverage80": float(np.mean(np.abs(e[d == k]) <= q))}
            for k in range(10)]


def main():
    df = load_parcels()
    P = df.set_index("acct", drop=False)
    F = M.parcel_features(df).set_index(df["acct"])
    s_old = prep(P, extract_sales(df, drop_bulk=False))
    s_new = prep(P, extract_sales(df, drop_bulk=True))
    p_old, p_new = repeat_pairs(df, drop_bulk=False), repeat_pairs(df, drop_bulk=True)
    mo, io, ro = fit(F, s_old, p_old, False)
    mn, i_n, rn = fit(F, s_new, p_new, True)
    qo = M.conformal_q(np.abs(err(F, mo, io, ro, s_old[M.in_win(s_old, M.WIN["calib"])])[0]))
    qn = M.conformal_q(np.abs(err(F, mn, i_n, rn, s_new[M.in_win(s_new, M.WIN["calib"])])[0]))
    res = {"q_log": {"old": qo, "new": qn},
           "interval_width_pct": {"old": float(np.exp(qo) - np.exp(-qo)), "new": float(np.exp(qn) - np.exp(-qn))},
           "n_train": {"old": int(M.in_win(s_old, M.WIN["train"]).sum()), "new": int(M.in_win(s_new, M.WIN["train"]).sum())},
           "n_calib": {"old": int(M.in_win(s_old, M.WIN["calib"]).sum()), "new": int(M.in_win(s_new, M.WIN["calib"]).sum())}}
    for name, S in [("test_original", s_old), ("test_after_F6", s_new)]:
        T = S[M.in_win(S, M.WIN["test"])].reset_index(drop=True)
        eo, plo = err(F, mo, io, ro, T)
        en, pln = err(F, mn, i_n, rn, T)
        res[name] = {"n": int(len(T)), "old": stats(eo, qo, plo), "new": stats(en, qn, pln),
                     "old_mae_log": float(np.mean(np.abs(eo))), "new_mae_log": float(np.mean(np.abs(en))),
                     "paired_new_better_share": float(np.mean(np.abs(en) < np.abs(eo))),
                     "coverage_by_pred_decile": {"old": by_decile(eo, qo, plo), "new": by_decile(en, qn, pln)},
                     "bootstrap": boot(clusters(P, T), eo, en, qo, qn)}
    json.dump(res, open(os.path.join(HERE, "out", "model_v2_compare.json"), "w"), indent=1)
    print(json.dumps({k: v for k, v in res.items()}, indent=1)[:6000])


if __name__ == "__main__":
    main()
