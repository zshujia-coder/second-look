"""Textbook IAAO ratio-study statistics, as pure functions over plain arrays.

Definitions follow the IAAO *Standard on Ratio Studies* (2013, reaffirmed), sections 9 and
Appendix B (https://www.iaao.org/wp-content/uploads/Standard_on_Ratio_Studies.pdf).

Notation: for each sale i, A_i = appraised (assessed) value, S_i = sale price,
ratio R_i = A_i / S_i.

Nothing in here trims outliers or filters sales. Trimming is a study-design choice and is done,
and documented, by the caller.
"""
import math

import numpy as np


def ratios(assessed, price):
    """R_i = A_i / S_i, as a float numpy array."""
    a = np.asarray(assessed, dtype=float)
    s = np.asarray(price, dtype=float)
    if a.shape != s.shape:
        raise ValueError("assessed and price must have the same length")
    if np.any(s <= 0):
        raise ValueError("sale prices must be positive")
    return a / s


def median_ratio(r):
    """Median of the ratios (IAAO measure of appraisal level)."""
    return float(np.median(np.asarray(r, dtype=float)))


def cod(r):
    """Coefficient of dispersion, in percent.

    COD = 100 * mean(|R_i - median(R)|) / median(R)
    """
    r = np.asarray(r, dtype=float)
    med = np.median(r)
    return float(100.0 * np.mean(np.abs(r - med)) / med)


def weighted_mean_ratio(assessed, price):
    """Weighted (aggregate) mean ratio = sum(A) / sum(S)."""
    return float(np.sum(np.asarray(assessed, dtype=float)) / np.sum(np.asarray(price, dtype=float)))


def prd(assessed, price):
    """Price-related differential = mean(R) / weighted mean ratio.

    > 1.03 suggests regressivity (low-value homes over-assessed relative to high-value homes);
    < 0.98 suggests progressivity.
    """
    r = ratios(assessed, price)
    return float(np.mean(r) / weighted_mean_ratio(assessed, price))


def prb(assessed, price):
    """Coefficient of price-related bias (Gloudemans 2011; IAAO Standard, Appendix B).

    Value proxy V_i = 0.5 * S_i + 0.5 * A_i / median(R)
    Regress  (R_i - median(R)) / median(R)  on  log2(V_i)  by OLS with an intercept.
    PRB is the slope: the percentage change in ratios when value doubles.
    Returns (prb, (ci_lo, ci_hi)) with a 95% normal-approximation CI on the slope.
    """
    a = np.asarray(assessed, dtype=float)
    s = np.asarray(price, dtype=float)
    r = a / s
    med = np.median(r)
    v = 0.5 * s + 0.5 * a / med
    x = np.log(v) / math.log(2.0)
    y = (r - med) / med
    n = len(x)
    xm = x.mean()
    sxx = np.sum((x - xm) ** 2)
    slope = float(np.sum((x - xm) * (y - y.mean())) / sxx)
    intercept = y.mean() - slope * xm
    resid = y - intercept - slope * x
    se = math.sqrt(np.sum(resid ** 2) / (n - 2) / sxx) if n > 2 else float("nan")
    return slope, (slope - 1.96 * se, slope + 1.96 * se)


def iaao_trim(r, k=3.0):
    """IAAO-style outlier trim (Standard on Ratio Studies, Appendix B.1): drop ratios outside
    Q1 - k*IQR .. Q3 + k*IQR. Returns a boolean mask of KEPT observations. k=3 is "extreme"."""
    r = np.asarray(r, dtype=float)
    q1, q3 = np.percentile(r, [25, 75])
    iqr = q3 - q1
    return (r >= q1 - k * iqr) & (r <= q3 + k * iqr)


def summary(assessed, price):
    """All four headline statistics as a dict."""
    r = ratios(assessed, price)
    p, ci = prb(assessed, price)
    return {
        "n": int(len(r)),
        "median_ratio": median_ratio(r),
        "cod": cod(r),
        "prd": prd(assessed, price),
        "prb": p,
        "prb_ci95": [float(ci[0]), float(ci[1])],
    }


def cluster_groups(clusters):
    """Row indices of each cluster (clusters = array of labels, any dtype)."""
    _, inv = np.unique(np.asarray(clusters).astype(str), return_inverse=True)
    order = np.argsort(inv, kind="stable")
    cuts = np.flatnonzero(np.diff(inv[order])) + 1
    return np.split(order, cuts)


def cluster_bootstrap(clusters, stat, b=1000, seed=0):
    """Cluster (block) bootstrap: resample whole clusters with replacement, recompute stat(idx) on the
    concatenated row indices. stat returns a scalar or a 1-d array; returns draws, shape (b, k).
    Rows of one cluster (e.g. sales in one census tract) are never split, so within-cluster
    correlation is kept (Cameron, Gelbach & Miller 2008). Seeded: same seed, same draws."""
    groups = cluster_groups(clusters)
    rng = np.random.RandomState(seed)
    out = []
    for _ in range(b):
        pick = rng.randint(0, len(groups), len(groups))
        out.append(np.atleast_1d(np.asarray(stat(np.concatenate([groups[k] for k in pick])), dtype=float)))
    return np.vstack(out)


def ci95(draws):
    """Percentile 95% interval of bootstrap draws (columns = statistics)."""
    d = np.asarray(draws, dtype=float)
    lo, hi = np.nanpercentile(d, [2.5, 97.5], axis=0)
    return lo, hi


def share_within(r, pct=0.02):
    """IAAO App. B.4: share of ratios within +-pct of the median."""
    r = np.asarray(r, dtype=float)
    med = np.median(r)
    return float(np.mean(np.abs(r / med - 1) <= pct))


IAAO_TARGETS = {
    # Standard on Ratio Studies (2013), Table 1-3 and section 9.2.7:
    "level": [0.90, 1.10],          # median ratio
    "cod_max_single_family": 15.0,  # newer/homogeneous: 10; older/heterogeneous: 15
    "prd_range": [0.98, 1.03],
    "prb_range": [-0.05, 0.05],
    "source_url": "https://www.iaao.org/wp-content/uploads/Standard_on_Ratio_Studies.pdf",
}
