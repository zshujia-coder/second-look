"""Decision layer and uncertainty (stats side). Reads the model's predictions, never fits the model.

What it answers, all on the strict temporal backtest (calibration 2025-H2, test 2026):
  1. P(over) per home: the probability that an arm's-length sale at the valuation date would come in
     BELOW the state's full cash value, from a predictive distribution of market value built on the
     calibration window only (split-conformal residual CDF, optionally per stratum, or the model's own
     quantiles when it ships them). Chosen by out-of-fold log loss inside the calibration window;
     reported once on test with a reliability table, Brier, log loss and their CIs.
  2. Expected excess tax per year = rate x E[(state value - market value)+], probability-weighted.
  3. The flag rule: thresholds on P(over) chosen on calibration (out-of-fold probabilities) by a
     stated objective, precision-recall curve with the operating point, then one test report.
  4. Cluster-bootstrap (census tract) CIs for every headline accuracy / flag number and a paired
     model-vs-state comparison.

Truth ("over-assessed") is the repo's: SDAT value > the sale price moved to the valuation date by the
full-sample repeat-sales index (model.py). The probability is therefore about what a SALE would show,
which includes sale-price noise; that is what can be validated, and it is what we report.

Usage: python -I decision.py            (backtest + per-parcel preview; writes out/decision.json)
"""
import json
import os
import sys

import numpy as np
import pandas as pd
from scipy.stats import norm

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import ratio_stats as RS  # noqa: E402
from sales import Index  # noqa: E402

OUT = os.path.join(HERE, "out")
SEED = 0
B = 1000
MATERIAL = float(np.log(1.10))
QCOLS = ["q05", "q10", "q25", "q50", "q75", "q90", "q95"]
QLEV = np.array([0.05, 0.10, 0.25, 0.50, 0.75, 0.90, 0.95])
MIN_STRATUM = 150          # Mondrian stratum smaller than this on calibration -> pooled CDF
K_FOLDS = 5


def windows():
    import model as M
    return {"train": M.WIN["train"], "calib": M.WIN["calib"], "test": M.WIN["test"]}, M.PROD


def full_index():
    return Index(np.load(os.path.join(OUT, "index_logq.npy")), 0, None)


# --------------------------------------------------------------------------- data
def _parcel_info():
    p = pd.read_pickle(os.path.join(OUT, "parcels.pkl"))
    return p.set_index("acct")


def load_backtest(parcel_info=None):
    """Calibration and test sales of the backtest model, one row per sale, with
    m_vd   = log model value at the parcel's valuation date (full index moves it from the reference date)
    err    = log forecast at the sale date - log price (the model's accuracy error)
    adj    = log sale price moved to the valuation date (full index)
    s      = log(SDAT value) - m_vd           (the score)
    r      = adj - m_vd                        (residual of market value around the model)
    over   = adj < log(SDAT value)  <=>  r < s
    plus lq_qXX (log predictive quantiles at vd) when the model ships them."""
    W, _ = windows()
    ref = pd.Timestamp(W["train"][1])
    idx = full_index()
    pc, pt = (os.path.join(OUT, "predictions_%s.pkl" % k) for k in ("cal", "test"))
    if os.path.exists(pc) and os.path.exists(pt):
        frames = []
        for p in (pc, pt):
            x = pd.read_pickle(p).rename(columns={"sale_date": "date"}).reset_index(drop=True)
            x["date"] = pd.to_datetime(x["date"])
            x["vd"] = pd.to_datetime(x["vd"])
            assert (x["date"] >= ref).all(), "backtest forecast assumed flat after the reference date"
            shift = idx.log_at(x["vd"]) - idx.log_at([ref] * len(x))
            x["m_vd"] = np.log(x["pred"].to_numpy()) + shift
            x["err"] = np.log(x["pred"].to_numpy()) - np.log(x["price"].to_numpy())
            have_q = all(c in x.columns for c in QCOLS)
            if have_q:
                for c in QCOLS:
                    x["lq_" + c] = np.log(x[c].to_numpy()) + shift
            frames.append(x)
        cal, te = frames
        src = {"source": "predictions_cal.pkl + predictions_test.pkl (model agent)",
               "mtime": {os.path.basename(p): pd.Timestamp(os.path.getmtime(p), unit="s").isoformat()
                         for p in (pc, pt)}, "quantiles": bool(have_q)}
    else:
        z = np.load(os.path.join(OUT, "flag_arrays_A.npz"))
        s = pd.read_pickle(os.path.join(OUT, "sales.pkl"))
        inw = lambda d, w: (d["date"] >= w[0]) & (d["date"] < w[1])
        cal = s[inw(s, W["calib"])].reset_index(drop=True)
        cal = cal[(cal["date"] >= cal["vd"]).to_numpy()].reset_index(drop=True)
        te = s[inw(s, W["test"])].reset_index(drop=True)
        for x, sc in ((cal, z["sc_c"]), (te, z["sc_t"])):
            assert len(x) == len(sc)
            x["m_vd"] = np.log(x["fcv"].to_numpy()) - sc
            x["err"] = (x["m_vd"] - idx.log_at(x["vd"]) + idx.log_at([ref] * len(x))) - np.log(x["price"].to_numpy())
        src = {"source": "flag_arrays_A.npz + sales.pkl (current shipped model; calibration rows = sales on/after "
                         "the valuation date only)",
               "mtime": {"flag_arrays_A.npz": pd.Timestamp(os.path.getmtime(os.path.join(OUT, "flag_arrays_A.npz")),
                                                           unit="s").isoformat()}, "quantiles": False}
    P = _parcel_info() if parcel_info is None else parcel_info.set_index("acct")
    for x in (cal, te):
        x["adj"] = np.log(x["price"].to_numpy()) + idx.log_at(x["vd"]) - idx.log_at(x["date"])
        x["lf"] = np.log(x["fcv"].to_numpy())
        x["s"] = x["lf"] - x["m_vd"]
        x["r"] = x["adj"] - x["m_vd"]
        x["gap"] = x["lf"] - x["adj"]
        x["over"] = x["gap"] > 0
        x["over10"] = x["gap"] > MATERIAL
        x["oos"] = (x["date"] >= x["vd"]).to_numpy()
        x["lu"] = P["lu"].reindex(x["acct"]).to_numpy()
        x["rate"] = P["rate_per_100"].reindex(x["acct"]).to_numpy()
        x["lat"] = P["lat"].reindex(x["acct"]).to_numpy()
        x["lon"] = P["lon"].reindex(x["acct"]).to_numpy()
    return cal, te, src


_TRACT_CACHE = {}


def tracts_for(lat, lon):
    """2020 census tract GEOID per point (equity.py's point-in-polygon); points outside get 'none-<i>'."""
    import equity as EQ
    if "feats" not in _TRACT_CACHE:
        _TRACT_CACHE["feats"] = EQ.tracts()["features"]
    g = EQ.assign_tract(np.asarray(lat, float), np.asarray(lon, float), _TRACT_CACHE["feats"])
    return np.array([x if x is not None else "none-%d" % i for i, x in enumerate(g)], dtype=object)


# --------------------------------------------------------------------------- predictive distributions
class ResidualCDF:
    """Split-conformal predictive distribution of r = log market value - log model value.
    P(R < s) uses the conformal mid-rank (k + 1/2) / (n + 1), k = #{r_j < s}: never exactly 0 or 1."""

    def __init__(self, r):
        self.r = np.sort(np.asarray(r, dtype=float))
        self.n = len(self.r)
        self.cexp = np.concatenate([[0.0], np.cumsum(np.exp(self.r))])
        self.mean_exp = float(np.mean(np.exp(self.r)))

    def p_less(self, s):
        k = np.searchsorted(self.r, np.asarray(s, float), side="left")
        return (k + 0.5) / (self.n + 1)

    def exp_shortfall(self, s):
        """E[(e^s - e^R)+]  (multiply by the model value to get dollars of E[(SDAT - V)+])."""
        s = np.asarray(s, float)
        k = np.searchsorted(self.r, s, side="left")
        return (k * np.exp(s) - self.cexp[k]) / self.n


class MondrianCDF:
    """One ResidualCDF per stratum (strata with fewer than MIN_STRATUM calibration rows use the pool)."""

    def __init__(self, r, strata):
        r, strata = np.asarray(r, float), np.asarray(strata).astype(str)
        self.pool = ResidualCDF(r)
        self.by = {k: ResidualCDF(r[strata == k]) for k in np.unique(strata) if (strata == k).sum() >= MIN_STRATUM}

    def _apply(self, fn, s, strata):
        s, strata = np.asarray(s, float), np.asarray(strata).astype(str)
        out = getattr(self.pool, fn)(s)
        for k, c in self.by.items():
            m = strata == k
            if m.any():
                out[m] = getattr(c, fn)(s[m])
        return out

    def p_less(self, s, strata):
        return self._apply("p_less", s, strata)

    def exp_shortfall(self, s, strata):
        return self._apply("exp_shortfall", s, strata)

    def mean_exp(self, strata):
        strata = np.asarray(strata).astype(str)
        out = np.full(len(strata), self.pool.mean_exp)
        for k, c in self.by.items():
            out[strata == k] = c.mean_exp
        return out


def quantile_p_less(lq, target):
    """P(V < target) from log quantiles at QLEV: linear in probit space between the quantiles, the
    end segments extended (a normal tail). lq: (n, 7) array, target: (n,) log values."""
    z = norm.ppf(QLEV)
    out = np.empty(len(target))
    for i in range(len(target)):
        q = np.maximum.accumulate(lq[i])
        q = q + np.arange(len(q)) * 1e-9
        t = target[i]
        if t <= q[0]:
            zz = z[0] + (t - q[0]) * (z[1] - z[0]) / (q[1] - q[0])
        elif t >= q[-1]:
            zz = z[-1] + (t - q[-1]) * (z[-1] - z[-2]) / (q[-1] - q[-2])
        else:
            zz = np.interp(t, q, z)
        out[i] = norm.cdf(zz)
    return np.clip(out, 1e-4, 1 - 1e-4)


def strata_of(x, cuts):
    """Mondrian strata: land-use family x tercile of the model value (cut points from calibration)."""
    lu = pd.Series(x["lu"]).fillna("?").map(lambda v: "condo" if v == "U" else ("town" if v == "TH" else "house"))
    t = np.digitize(x["m_vd"].to_numpy(), cuts)
    return (lu.to_numpy().astype(str) + "-" + t.astype(str))


# --------------------------------------------------------------------------- scoring
def brier(p, y):
    return float(np.mean((p - y) ** 2))


def logloss(p, y):
    p = np.clip(p, 1e-6, 1 - 1e-6)
    return float(-np.mean(y * np.log(p) + (1 - y) * np.log(1 - p)))


def auc(p, y):
    from sklearn.metrics import roc_auc_score
    return float(roc_auc_score(y, p))


def avg_precision(p, y):
    from sklearn.metrics import average_precision_score
    return float(average_precision_score(y, p))


def ece(p, y, bins=10):
    e = np.clip((p * bins).astype(int), 0, bins - 1)
    return float(sum(abs(y[e == k].mean() - p[e == k].mean()) * (e == k).mean() for k in range(bins) if (e == k).any()))


def calib_slope(p, y):
    """Logistic recalibration y ~ a + b*logit(p): b = 1, a = 0 when calibrated (Cox 1958)."""
    from sklearn.linear_model import LogisticRegression
    lp = np.log(np.clip(p, 1e-6, 1 - 1e-6) / (1 - np.clip(p, 1e-6, 1 - 1e-6)))
    m = LogisticRegression(C=1e6, solver="lbfgs").fit(lp[:, None], y)
    return float(m.intercept_[0]), float(m.coef_[0][0])


def wilson(k, n, z=1.96):
    if n == 0:
        return [None, None]
    ph = k / n
    d = 1 + z * z / n
    c = (ph + z * z / (2 * n)) / d
    h = z * np.sqrt(ph * (1 - ph) / n + z * z / (4 * n * n)) / d
    return [float(c - h), float(c + h)]


def reliability(p, y, bins=10):
    e = np.clip((p * bins).astype(int), 0, bins - 1)
    rows = []
    for k in range(bins):
        m = e == k
        if m.sum() == 0:
            continue
        rows.append({"bin": [k / bins, (k + 1) / bins], "n": int(m.sum()), "mean_p": float(p[m].mean()),
                     "observed": float(y[m].mean()), "observed_ci95": wilson(int(y[m].sum()), int(m.sum()))})
    return rows


def prob_scores(p, y, base):
    return {"n": int(len(y)), "brier": brier(p, y), "brier_climatology": brier(np.full(len(y), base), y),
            "brier_skill": 1 - brier(p, y) / brier(np.full(len(y), base), y),
            "logloss": logloss(p, y), "logloss_climatology": logloss(np.full(len(y), base), y),
            "ece": ece(p, y), "calib_intercept_slope": list(calib_slope(p, y)),
            "mean_p": float(np.mean(p)), "observed_rate": float(np.mean(y)), "auc": auc(p, y),
            "avg_precision": avg_precision(p, y)}


# --------------------------------------------------------------------------- methods
def lad_fit(x, y):
    """Least-absolute-deviations line y = a + b x (median regression; robust to the heavy tails)."""
    from sklearn.linear_model import QuantileRegressor
    m = QuantileRegressor(quantile=0.5, alpha=0.0, solver="highs").fit(np.asarray(x)[:, None], np.asarray(y))
    return float(m.intercept_), float(m.coef_[0])


def make_method(name, ref, cuts):
    """Fit a P(over) method on reference rows `ref` (calibration only). Returns
    fn(rows, shift=0) -> (p_less(s - shift), exp_shortfall factor) so shift = log(1.10) gives P(>10% over)."""
    if name == "conformal_pooled":
        c = ResidualCDF(ref["r"])
        return lambda x, shift=0.0: (c.p_less(x["s"].to_numpy() - shift), c.exp_shortfall(x["s"].to_numpy()),
                                     np.full(len(x), c.mean_exp))
    if name == "conformal_mondrian":
        c = MondrianCDF(ref["r"], strata_of(ref, cuts))
        return lambda x, shift=0.0: (c.p_less(x["s"].to_numpy() - shift, strata_of(x, cuts)),
                                     c.exp_shortfall(x["s"].to_numpy(), strata_of(x, cuts)),
                                     c.mean_exp(strata_of(x, cuts)))
    if name in ("shrunk", "shrunk_group"):
        # The SDAT value is itself evidence about market value: on sales after the valuation date,
        # r = log V - m regresses on s = log SDAT - m with slope ~0.5. Fit r = a + b*s by least absolute
        # deviations on calibration sales AFTER the valuation date (before it, SDAT may have chased the
        # sale), then a split-conformal CDF of the remainder e (pooled, or per valuation group).
        # over <=> r < s <=> e < (1 - b) s - a.
        rr = ref[ref["oos"]]
        a, b = lad_fit(rr["s"].to_numpy(), rr["r"].to_numpy())
        e = rr["r"].to_numpy() - a - b * rr["s"].to_numpy()
        grp = lambda x: x["vd"].dt.year.astype(str).to_numpy()
        c = MondrianCDF(e, grp(rr)) if name == "shrunk_group" else MondrianCDF(e, np.zeros(len(e)))
        g = (lambda x: grp(x)) if name == "shrunk_group" else (lambda x: np.zeros(len(x)).astype(str))

        def f(x, shift=0.0):
            s = x["s"].to_numpy()
            t = (1 - b) * s - a
            # E[(F - V)+] = exp(m + a + b s) * E[(e^t - e^E)+]; returned per unit of model value
            return (c.p_less(t - shift, g(x)), np.exp(a + b * s) * c.exp_shortfall(t, g(x)),
                    np.exp(a + b * s) * c.mean_exp(g(x)))
        f.params = {"a": a, "b": b, "n_ref": int(len(rr)), "strata": sorted(c.by) if name == "shrunk_group" else None}
        return f
    if name == "shrunk_by_group":
        # as "shrunk", but the line r = a_g + b_g s and the CDF of e are fitted separately for each SDAT
        # valuation group g (Jan 1 2024 / 2025 / 2026): how much the state's value tells about the market
        # differs by group (b ~0.2 for the 2024 values, ~0.6 for 2025 on both windows). A group with fewer
        # than MIN_STRATUM reference sales uses the pooled fit.
        rr = ref[ref["oos"]]
        pooled = make_method("shrunk", ref, cuts)
        fits = {}
        for k, x in rr.groupby(rr["vd"].dt.year):
            if len(x) >= MIN_STRATUM:
                a, b = lad_fit(x["s"].to_numpy(), x["r"].to_numpy())
                fits[int(k)] = (a, b, ResidualCDF(x["r"].to_numpy() - a - b * x["s"].to_numpy()))

        def f(x, shift=0.0):
            p, ex, me = (np.array(v, dtype=float) for v in pooled(x, shift))
            yr = x["vd"].dt.year.to_numpy()
            s = x["s"].to_numpy()
            for k, (a, b, c) in fits.items():
                m = yr == k
                if m.any():
                    t = (1 - b) * s[m] - a
                    p[m] = c.p_less(t - shift)
                    ex[m] = np.exp(a + b * s[m]) * c.exp_shortfall(t)
                    me[m] = np.exp(a + b * s[m]) * c.mean_exp
            return p, ex, me
        f.params = {"pooled": pooled.params, "by_group": {str(k): {"a": v[0], "b": v[1], "n_ref": v[2].n}
                                                           for k, v in fits.items()}}
        return f
    if name == "conformal_scaled":
        # normalised conformal: r / sigma(x), sigma from the model's own 10-90 quantile spread
        sig = lambda x: np.maximum((x["lq_q90"] - x["lq_q10"]).to_numpy() / (2 * norm.ppf(0.9)), 0.02)
        c = ResidualCDF(ref["r"].to_numpy() / sig(ref))

        def f(x, shift=0.0):
            sg = sig(x)
            sn = (x["s"].to_numpy() - shift) / sg
            # E[(e^s - e^{sg*Z})+] by the empirical normalised residuals (vectorised per row)
            ex = np.array([np.mean(np.maximum(np.exp(si) - np.exp(g * c.r), 0)) for si, g in zip(x["s"].to_numpy(), sg)])
            me = np.array([np.mean(np.exp(g * c.r)) for g in sg])
            return c.p_less(sn), ex, me
        return f
    if name == "model_quantiles":
        def f(x, shift=0.0):
            lq = x[["lq_" + c for c in QCOLS]].to_numpy() - x["m_vd"].to_numpy()[:, None]
            p = quantile_p_less(lq, x["s"].to_numpy() - shift)
            return p, np.full(len(x), np.nan), np.full(len(x), np.nan)
        return f
    if name == "platt_on_score":
        from sklearn.linear_model import LogisticRegression
        rr = ref[ref["oos"]]
        m = LogisticRegression(C=1e6).fit(rr[["s"]].to_numpy(), rr["over"].to_numpy())
        return lambda x, shift=0.0: (m.predict_proba(x[["s"]].to_numpy() - shift)[:, 1], np.full(len(x), np.nan),
                                     np.full(len(x), np.nan))
    raise ValueError(name)


def oof_probs(cal, name, folds):
    """Out-of-fold P(over) and P(>10% over) on calibration: each fold scored by a method fitted on the
    other folds (folds = whole census tracts)."""
    p = np.full(len(cal), np.nan)
    p10 = np.full(len(cal), np.nan)
    for f in range(K_FOLDS):
        tr, ho = cal[folds != f], cal[folds == f]
        cuts = np.quantile(tr["m_vd"], [1 / 3, 2 / 3])
        fn = make_method(name, tr, cuts)
        p[folds == f] = fn(ho)[0]
        p10[folds == f] = fn(ho, MATERIAL)[0]
    return p, p10


# --------------------------------------------------------------------------- flag rule
def pr_curve(p, y, grid):
    rows = []
    for t in grid:
        f = p >= t
        n = int(f.sum())
        rows.append({"p_threshold": float(round(t, 3)), "n_flagged": n, "share_flagged": float(f.mean()),
                     "precision": float(y[f].mean()) if n else None, "recall": float(f[y].mean()) if y.sum() else None})
    return rows


def fbeta(prec, rec, beta):
    if not prec or not rec:
        return 0.0
    return (1 + beta ** 2) * prec * rec / (beta ** 2 * prec + rec)


P_LIKELY = 0.5     # flag 2 threshold: fixed by decision theory, not fitted


def choose_thresholds(p_oof, y, grid):
    """Thresholds on P(over); nothing here sees test data.
    flag 2 'likely over-assessed' = P(over) >= 0.5: the Bayes decision under equal costs of a false and a
       missed flag, and the plain meaning of 'likely' (more likely than not). Fixed, not fitted.
    flag 1 'worth a look' = the threshold that maximises F0.5 on calibration out-of-fold probabilities
       (precision weighted twice recall: a false flag invites an appeal in which SDAT 'may also increase'
       the value, form 0726-A; a miss leaves the owner where they were), searched below flag 2 with at
       least 30 flagged sales. If F0.5 peaks at or above 0.5 the two levels coincide and flag 1 = flag 2."""
    rows = pr_curve(p_oof, y, grid)
    for r in rows:
        r["f05"] = fbeta(r["precision"], r["recall"], 0.5)
        r["f1"] = fbeta(r["precision"], r["recall"], 1.0)
    t2 = P_LIKELY
    ok = [r for r in rows if r["n_flagged"] >= 30]
    best = max(ok, key=lambda r: (r["f05"], r["p_threshold"]))
    t1 = min(best["p_threshold"], t2)
    return float(t1), float(t2), rows


def flag_report(p, y, y10, t, clusters, seed=SEED):
    f = p >= t
    out = {"p_threshold": t, "n": int(len(y)), "n_flagged": int(f.sum()), "share_flagged": float(f.mean()),
           "precision": float(y[f].mean()) if f.sum() else None, "recall": float(f[y].mean()),
           "base_rate": float(y.mean()), "precision_material_10pct": float(y10[f].mean()) if f.sum() else None,
           "base_rate_material_10pct": float(y10.mean())}

    def st(i):
        ff, yy, yy10 = f[i], y[i], y10[i]
        return [yy[ff].mean() if ff.sum() else np.nan, ff[yy].mean() if yy.sum() else np.nan, yy10[ff].mean()
                if ff.sum() else np.nan]
    d = RS.cluster_bootstrap(clusters, st, B, seed)
    lo, hi = RS.ci95(d)
    out["precision_ci95"] = [float(lo[0]), float(hi[0])]
    out["recall_ci95"] = [float(lo[1]), float(hi[1])]
    out["precision_material_10pct_ci95"] = [float(lo[2]), float(hi[2])]
    return out


# --------------------------------------------------------------------------- accuracy CIs
def accuracy_cis(te, q_log, k_log, base_idx, clusters):
    """Headline test metrics with tract-cluster bootstrap CIs, and the paired model-vs-state comparison."""
    e_m = te["err"].to_numpy()
    e_b = (te["lf"].to_numpy() + k_log + base_idx.log_at(te["date"]) - base_idx.log_at(te["vd"])
           - np.log(te["price"].to_numpy()))

    def mets(e):
        ae = np.abs(e)
        return [np.median(ae), np.mean(ae), np.mean(np.abs(np.exp(e) - 1) < 0.10), np.mean(np.abs(np.exp(e) - 1) < 0.20)]

    def st(i):
        a, b = mets(e_m[i]), mets(e_b[i])
        cov = np.mean(np.abs(e_m[i]) <= q_log)
        return a + b + [cov] + [a[k] - b[k] for k in range(4)] + [np.mean(np.abs(e_m[i]) < np.abs(e_b[i]))]
    pt = st(np.arange(len(te)))
    d = RS.cluster_bootstrap(clusters, st, B, SEED)
    lo, hi = RS.ci95(d)
    names = ["mdae_log", "mae_log", "within10", "within20"]
    blk = lambda off: {n: {"value": float(pt[off + j]), "ci95": [float(lo[off + j]), float(hi[off + j])]}
                       for j, n in enumerate(names)}
    # sign test on paired |error| (which estimate is closer, sale by sale), normal approx
    wins = float(pt[13])
    return {"n": int(len(te)), "n_clusters": int(len(set(clusters))), "model": blk(0), "baseline_state": blk(4),
            "interval_coverage": {"nominal": 0.8, "q_log": float(q_log), "value": float(pt[8]),
                                  "ci95": [float(lo[8]), float(hi[8])]},
            "model_minus_baseline": blk(9),
            "share_sales_model_closer": {"value": wins, "ci95": [float(lo[13]), float(hi[13])]},
            "baseline_note": ("baseline = SDAT value x one market factor k (fitted on train) moved to the sale date by "
                              "the backtest index (model.py); paired = same sales, same bootstrap draws")}


def _jsonable(o):
    if isinstance(o, dict):
        return {k: _jsonable(v) for k, v in o.items()}
    if isinstance(o, (list, tuple)):
        return [_jsonable(v) for v in o]
    if isinstance(o, (np.floating, float)):
        return None if not np.isfinite(o) else float(o)
    if isinstance(o, (np.integer,)):
        return int(o)
    if isinstance(o, np.bool_):
        return bool(o)
    return o


# --------------------------------------------------------------------------- backtest run
METHODS = ["conformal_pooled", "shrunk", "shrunk_by_group"]   # + "conformal_scaled"/"model_quantiles" when shipped
GRID = np.round(np.arange(0.20, 0.951, 0.01), 3)


def tract_folds(tract, seed=SEED):
    u = np.unique(tract.astype(str))
    rng = np.random.RandomState(seed)
    m = dict(zip(u, rng.randint(0, K_FOLDS, len(u))))
    return np.array([m[t] for t in tract.astype(str)])


def backtest_index_and_k(res):
    """The backtest's own repeat-sales index (pairs closed before the training cutoff) and the baseline's
    market factor k, for the 'SDAT value x k' comparison."""
    from load import load_parcels
    from sales import repeat_pairs, fit_index
    W, _ = windows()
    bt = res["backtest"]
    return fit_index(repeat_pairs(load_parcels()), W["train"][1]), float(bt["market_factor_k_log"]), \
        float(bt["interval"]["q_log"])


def decision_sensitivity(te, ex_frac, me_frac, clusters):
    """Expected net benefit of appealing, CONDITIONAL on two unknowns (nothing here is a measured appeal
    outcome). Stylised model, stated: an appeal resets the state's value to market value V with
    probability pi, in either direction (form 0726-A: the value 'may also be increased'), at a time cost c.
    Per tax year: E[gain] = pi * rate * (F - E[V]) - c.  Appeal iff (F - E[V]) * rate > c / pi.
    For each c/pi we report, on the 2026 test sales: share of homes the rule says to appeal, and the
    REALISED mean yearly gain per appealing home if pi = 1, rate * (F - adjusted sale price) - c, with a
    tract-cluster CI. ex_frac/me_frac are E[(F-V)+] and E[V] per unit of model value."""
    m = np.exp(te["m_vd"].to_numpy())
    F = te["fcv"].to_numpy()
    rate = te["rate"].to_numpy() / 100.0
    ev = me_frac * m
    exp_gain = (F - ev) * rate
    realised = (F - np.exp(te["adj"].to_numpy())) * rate
    rows = []
    for c in [0, 25, 50, 100, 200, 400]:
        a = exp_gain > c

        def st(i):
            return [a[i].mean(), np.mean(realised[i][a[i]] - c) if a[i].any() else np.nan,
                    np.mean(te["over"].to_numpy()[i][a[i]]) if a[i].any() else np.nan]
        d = RS.cluster_bootstrap(clusters, st, B, SEED)
        lo, hi = RS.ci95(d)
        pt = st(np.arange(len(te)))
        rows.append({"cost_over_pi_usd": c, "share_appeal": float(pt[0]), "share_appeal_ci95": [float(lo[0]), float(hi[0])],
                     "realised_mean_gain_usd_if_pi1": float(pt[1]), "realised_mean_gain_ci95": [float(lo[1]), float(hi[1])],
                     "precision": float(pt[2]), "n_appeal": int(a.sum())})
    return {"model": ("appeal iff (state value - E[market value]) x rate > c / pi; pi = chance the appeal resets the "
                      "value to market (unknown, NOT measured: no public outcome data per home), c = homeowner's "
                      "cost in dollars per tax year (unknown). Shown conditional on c/pi."),
            "rows": rows,
            "note": "realised gain uses the sale price moved to the valuation date as market value; one sale is a noisy "
                    "measure of market value, so this is a check of direction and size, not a guarantee"}


def run_backtest(parcel_info=None, res=None):
    """parcel_info: frame with acct, lu, rate_per_100, lat, lon (export passes its per-parcel frame; default
    out/parcels.pkl). res: the model's results dict (default out/model_results.json)."""
    import warnings
    warnings.filterwarnings("ignore", category=RuntimeWarning)
    cal, te, src = load_backtest(parcel_info)
    res = res if res is not None else json.load(open(os.path.join(OUT, "model_results.json")))
    W, _ = windows()
    cal_t = tracts_for(cal["lat"], cal["lon"])
    te_t = tracts_for(te["lat"], te["lon"])
    calo = cal[cal["oos"]].reset_index(drop=True)
    calo_t = cal_t[cal["oos"].to_numpy()]
    folds = tract_folds(calo_t)
    methods = list(METHODS)
    if src["quantiles"]:
        methods += ["conformal_scaled", "model_quantiles"]
    # ---- 1. choose the P(over) method on calibration only (out-of-fold log loss, folds = tracts)
    sel = {}
    oof = {}
    for nm in methods:
        p, p10 = oof_probs(calo if nm not in ("conformal_pooled",) else calo, nm, folds)
        y = calo["over"].to_numpy()
        oof[nm] = (p, p10)
        sel[nm] = {"oof_logloss": logloss(p, y), "oof_brier": brier(p, y),
                   "oof_logloss_10pct": logloss(p10, calo["over10"].to_numpy())}
    best = min(sel, key=lambda k: sel[k]["oof_logloss"])
    cuts = np.quantile(calo["m_vd"], [1 / 3, 2 / 3])
    fn = make_method(best, calo, cuts)
    base_cal = float(calo["over"].mean())
    base_cal10 = float(calo["over10"].mean())
    # ---- 2. test, once
    p_t, ex_t, me_t = fn(te)
    p10_t = fn(te, MATERIAL)[0]
    y_t, y10_t = te["over"].to_numpy(), te["over10"].to_numpy()

    def pscore_ci(p, y, cl):
        d = RS.cluster_bootstrap(cl, lambda i: [brier(p[i], y[i]), logloss(p[i], y[i]), ece(p[i], y[i]),
                                                 auc(p[i], y[i])], B, SEED)
        lo, hi = RS.ci95(d)
        return {"brier_ci95": [lo[0], hi[0]], "logloss_ci95": [lo[1], hi[1]], "ece_ci95": [lo[2], hi[2]],
                "auc_ci95": [lo[3], hi[3]]}
    test_scores = dict(prob_scores(p_t, y_t, base_cal), **pscore_ci(p_t, y_t, te_t))
    test_scores10 = dict(prob_scores(p10_t, y10_t, base_cal10), **pscore_ci(p10_t, y10_t, te_t))
    by_group = {}
    for k in sorted(te["vd"].dt.year.unique()):
        m = te["vd"].dt.year.to_numpy() == k
        by_group[str(k)] = dict(prob_scores(p_t[m], y_t[m], base_cal),
                                in_calibration=bool((calo["vd"].dt.year == k).sum() >= MIN_STRATUM))
    # the old score (ratio) ranks the same sales: compare ranking quality on test
    ratio_rank = {"auc": auc(te["s"].to_numpy(), y_t), "avg_precision": avg_precision(te["s"].to_numpy(), y_t)}
    # dollars: predicted E[(F - V)+] vs realised (F - adjusted price)+, in deciles of the prediction
    mval = np.exp(te["m_vd"].to_numpy())
    pred_ex = ex_t * mval
    real_ex = np.maximum(te["fcv"].to_numpy() - np.exp(te["adj"].to_numpy()), 0)
    dq = pd.qcut(pred_ex, 10, labels=False, duplicates="drop")
    excess_cal = [{"decile": int(k) + 1, "n": int((dq == k).sum()), "mean_predicted": float(pred_ex[dq == k].mean()),
                   "mean_realised": float(real_ex[dq == k].mean())} for k in np.unique(dq)]
    d = RS.cluster_bootstrap(te_t, lambda i: [pred_ex[i].mean(), real_ex[i].mean()], B, SEED)
    lo, hi = RS.ci95(d)
    excess_summary = {"mean_predicted": float(pred_ex.mean()), "mean_predicted_ci95": [lo[0], hi[0]],
                      "mean_realised": float(real_ex.mean()), "mean_realised_ci95": [lo[1], hi[1]],
                      "unit": "USD of value (not tax): E[(SDAT value - market value)+] at the valuation date"}
    # ---- 3. flag rule on calibration OOF probabilities, then test once
    p_oof = oof[best][0]
    t1, t2, cal_curve = choose_thresholds(p_oof, calo["over"].to_numpy(), GRID)
    test_curve = pr_curve(p_t, y_t, GRID)
    flags = {"flag2": flag_report(p_t, y_t, y10_t, t2, te_t), "flag1_or_higher": flag_report(p_t, y_t, y10_t, t1, te_t)}
    cal_flags = {"flag2": flag_report(p_oof, calo["over"].to_numpy(), calo["over10"].to_numpy(), t2, calo_t),
                 "flag1_or_higher": flag_report(p_oof, calo["over"].to_numpy(), calo["over10"].to_numpy(), t1, calo_t)}
    # the previous rule (ratio thresholds from model_results.json), same sales, same bootstrap, for comparison
    old = {}
    for nm, key in (("flag2", "likely_over"), ("flag1_or_higher", "worth_a_look")):
        c = res.get("flag", {}).get("A", {}).get(key, {}).get("calib")
        if c:
            old[nm] = flag_report(te["s"].to_numpy(), y_t, y10_t, c["threshold_log"] + 1e-12, te_t)
            old[nm]["ratio_threshold"] = c["threshold_ratio"]
    # ---- 4. accuracy CIs and the paired comparison
    try:
        bidx, k, q = backtest_index_and_k(res)
        acc = accuracy_cis(te, q, k, bidx, te_t)
    except Exception as e:      # keeps the decision layer alive if model_results changes shape
        acc = {"error": repr(e)}
    sens = decision_sensitivity(te, ex_t, me_t, te_t)
    out = {
        "source": src,
        "truth": "SDAT full cash value > arm's-length sale price moved to the valuation date (full-sample index)",
        "p_over_definition": ("P(an arm's-length sale at the valuation date would come in below the state's full cash "
                              "value), from the predictive distribution of market value given the model value AND the "
                              "state's value (the state's value carries information the model lacks: on sales after "
                              "the valuation date, log market value rises ~0.2-0.6 per unit of log(state/model) "
                              "depending on the valuation group)."),
        "method_selection": {"criterion": "lowest out-of-fold log loss on calibration sales after the valuation date "
                                          "(5 folds of whole census tracts); test not consulted",
                             "candidates": sel, "chosen": best, "params": getattr(fn, "params", None),
                             "n_calibration": int(len(calo)), "base_rate_calibration": base_cal},
        "test": {"p_over": test_scores, "p_over_10": test_scores10, "reliability": reliability(p_t, y_t),
                 "reliability_10": reliability(p10_t, y10_t), "by_valuation_group": by_group,
                 "ranking_of_old_ratio_score": ratio_rank},
        "calibration_oof": {"p_over": prob_scores(p_oof, calo["over"].to_numpy(), base_cal),
                            "reliability": reliability(p_oof, calo["over"].to_numpy())},
        "expected_excess": {"summary": excess_summary, "by_decile_of_prediction": excess_cal},
        "flag_rule": {"objective": ("flag 2 'likely over-assessed' = P(over) >= 0.50, the Bayes decision when a false "
                                    "flag and a missed one cost the same, and the plain meaning of 'likely'; fixed, "
                                    "not fitted. flag 1 'worth a look' = P(over) >= the threshold maximising F0.5 on "
                                    "calibration out-of-fold probabilities (precision weighted twice recall: a false "
                                    "flag invites an appeal in which SDAT 'may also increase' the value, form "
                                    "0726-A; a miss leaves the owner where they were). Test not consulted."),
                      "p_threshold_flag1": t1, "p_threshold_flag2": t2,
                      "calibration": cal_flags, "test": flags, "previous_ratio_rule_on_test": old,
                      "pr_curve_calibration_oof": cal_curve, "pr_curve_test": test_curve},
        "accuracy_with_ci": acc,
        "decision_sensitivity": sens,
        "bootstrap": {"clusters": "2020 census tracts (sales outside every tract polygon = own cluster)",
                      "draws": B, "seed": SEED, "interval": "percentile 95%",
                      "n_tracts_test": int(len(set(te_t))), "n_tracts_calibration": int(len(set(calo_t)))},
    }
    out = _jsonable(out)
    json.dump(out, open(os.path.join(OUT, "decision.json"), "w"), indent=1)
    return out, fn, best


# --------------------------------------------------------------------------- production (per parcel)
def production_fields(d, sales, idx, choice=None):
    """Per-parcel p_over, p_over_10, exp_excess_tax_yr and flag for the export.
    d: export.per_parcel frame (acct, model_value, fcv_cur, vd, rate_per_100); sales: arm's-length sales
    (sales.pkl); idx: full-sample index. The method and thresholds come from out/decision.json (chosen on
    the backtest calibration window); the method is REFITTED on the production calibration window
    (sales on/after model.PROD['calib'][0], all after every valuation date) against the production
    model values, exactly as the backtest model was fitted on its own calibration window."""
    _, PROD = windows()
    choice = choice or json.load(open(os.path.join(OUT, "decision.json")))
    name = choice["method_selection"]["chosen"]
    t1, t2 = choice["flag_rule"]["p_threshold_flag1"], choice["flag_rule"]["p_threshold_flag2"]
    dd = d[["acct", "model_value", "fcv_cur", "vd", "rate_per_100", "lu"]].copy()
    have = dd["model_value"].notna() & (dd["fcv_cur"] > 0) & dd["vd"].notna()
    x = dd[have].copy()
    x["m_vd"] = np.log(x["model_value"].to_numpy())
    x["s"] = np.log(x["fcv_cur"].to_numpy()) - x["m_vd"]
    x["vd"] = pd.to_datetime(x["vd"])
    mv = x.set_index("acct")
    pc = sales[sales["date"] >= PROD["calib"][0]].copy()
    pc = pc[pc["acct"].isin(mv.index)].reset_index(drop=True)
    pc["vd"] = pd.to_datetime(mv.loc[pc["acct"], "vd"].to_numpy())
    pc["m_vd"] = mv.loc[pc["acct"], "m_vd"].to_numpy()
    pc["lu"] = mv.loc[pc["acct"], "lu"].to_numpy()
    pc["adj"] = np.log(pc["price"].to_numpy()) + idx.log_at(pc["vd"]) - idx.log_at(pc["date"])
    pc["s"] = np.log(mv.loc[pc["acct"], "fcv_cur"].to_numpy()) - pc["m_vd"]
    pc["r"] = pc["adj"] - pc["m_vd"]
    pc["oos"] = (pc["date"] >= pc["vd"]).to_numpy()
    pc["over"] = pc["r"] < pc["s"]
    cuts = np.quantile(pc["m_vd"], [1 / 3, 2 / 3])
    fn = make_method(name, pc, cuts)
    p, ex, _ = fn(x)
    p10 = fn(x, MATERIAL)[0]
    # shipped at 3 decimals; the flag is decided on the shipped value so the two never disagree
    p, p10 = np.round(p, 3), np.round(p10, 3)
    out = pd.DataFrame(index=dd.index, columns=["p_over", "p_over_10", "exp_excess_value", "exp_excess_tax_yr", "flag"],
                       dtype=float)
    out.loc[x.index, "p_over"] = p
    out.loc[x.index, "p_over_10"] = p10
    out.loc[x.index, "exp_excess_value"] = ex * x["model_value"].to_numpy()
    out.loc[x.index, "exp_excess_tax_yr"] = out.loc[x.index, "exp_excess_value"] * x["rate_per_100"].to_numpy() / 100.0
    fl = np.where(p >= t2, 2, np.where(p >= t1, 1, 0))
    out.loc[x.index, "flag"] = fl
    yr = x["vd"].dt.year.to_numpy()
    rs = np.exp(x["s"].to_numpy())
    ratio_eq = {str(k): {"flag1": float(rs[(yr == k) & (fl >= 1)].min()) if ((yr == k) & (fl >= 1)).any() else None,
                         "flag2": float(rs[(yr == k) & (fl == 2)].min()) if ((yr == k) & (fl == 2)).any() else None}
                for k in np.unique(yr)}
    info = {"ratio_threshold_by_valuation_year": ratio_eq,
            "method": name, "params": getattr(fn, "params", None), "n_production_calibration": int(len(pc)),
            "production_calibration_from": str(PROD["calib"][0]), "p_threshold_flag1": t1, "p_threshold_flag2": t2,
            "n_parcels": int(have.sum()), "share_flag2": float((fl == 2).mean()), "share_flag1_or_higher": float((fl >= 1).mean()),
            "p_over_quantiles": {str(q): float(np.quantile(p, q)) for q in (0.1, 0.25, 0.5, 0.75, 0.9)},
            "median_exp_excess_tax_yr_flag2": float(np.median(out.loc[x.index[fl == 2], "exp_excess_tax_yr"])) if (fl == 2).any() else None,
            "production_in_sample_over_rate": float(pc["over"].mean())}
    return out, info


def main():
    out, fn, best = run_backtest()
    fr = out["flag_rule"]
    print("method", best, out["method_selection"]["candidates"][best])
    print("test p_over", {k: out["test"]["p_over"][k] for k in ("brier", "brier_skill", "logloss", "ece", "auc",
                                                                   "calib_intercept_slope")})
    print("thresholds", fr["p_threshold_flag1"], fr["p_threshold_flag2"])
    for k in ("flag2", "flag1_or_higher"):
        t = fr["test"][k]
        print(k, "prec %.3f %s rec %.3f %s n %d" % (t["precision"], t["precision_ci95"], t["recall"], t["recall_ci95"],
                                                     t["n_flagged"]))
        o = fr["previous_ratio_rule_on_test"].get(k)
        if o:
            print("  old", "prec %.3f %s rec %.3f n %d" % (o["precision"], o["precision_ci95"], o["recall"], o["n_flagged"]))


if __name__ == "__main__":
    main()
