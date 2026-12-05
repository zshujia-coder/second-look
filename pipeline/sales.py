"""Arm's-length residential sales and a repeat-sales market index.

Sales filters (documented in REPORT.md):
  F1  residential land use: Residential (R), Town House (TH), Residential Condominium (U)
  F2  conveyance code "(1)  Private arms-length transfer, Improved" (SDAT How Conveyed Ind.)
      -> excludes multi-parcel (3), vacant (2), non-arm's-length/foreclosure/gift/auction (4)
  F3  consideration >= $50,000 (below this, almost all are nominal or partial-interest deeds)
  F4  structure exists at sale: year built <= sale year
  F5  one sale per (account, transfer date): duplicates across sales segments are dropped
Sales come from sales segments 1 and 2 (the two most recent transfers). Segment 3 is not used.

Repeat-sales index: Bailey-Muth-Nourse (1963) OLS on log price relatives, quarterly, using
pairs of consecutive arm's-length improved sales of the same account (segment 2 -> segment 1),
each >= $50,000, at least 180 days apart, with annualised log change inside +/-0.40 (larger
moves are almost always renovations, not market). Quarter 2015Q1 = 1.0.
`fit_index(pairs, cutoff)` uses only pairs whose LATER sale is before `cutoff`, so a backtest
that sets cutoff = train end never sees a later price.
"""
import numpy as np
import pandas as pd

from load import RES_LU

ARMS_IMPROVED = r"\(1\)$"
PRICE_FLOOR = 50000
INDEX_START = pd.Timestamp("2015-01-01")


def extract_sales(df):
    r = df[df["lu"].isin(RES_LU)]
    out = []
    for seg in ["s1", "s2"]:
        ok = r[seg + "_conv"].fillna("").str.contains(ARMS_IMPROVED, regex=True)
        s = r.loc[ok, ["acct"]].copy()
        s["date"] = r.loc[ok, seg + "_date_dt"]
        s["price"] = r.loc[ok, seg + "_price"]
        s["seg"] = seg
        if seg == "s1":
            s["assess_at_sale"] = (r.loc[ok, "s1_mkt_land"].fillna(0) + r.loc[ok, "s1_mkt_imp"].fillna(0))
        else:
            s["assess_at_sale"] = np.nan
        out.append(s)
    s = pd.concat(out)
    s = s[s["date"].notna() & (s["price"] >= PRICE_FLOOR)]
    s = s.merge(df[["acct", "year_built"]], on="acct", how="left")
    s = s[~(s["year_built"] > s["date"].dt.year)]
    s = s.sort_values(["acct", "date", "seg"]).drop_duplicates(["acct", "date"], keep="first")
    s["assess_at_sale"] = s["assess_at_sale"].where(s["assess_at_sale"] > 0)
    return s.drop(columns=["year_built"]).reset_index(drop=True)


def repeat_pairs(df):
    r = df[df["lu"].isin(RES_LU)]
    ok = (r["s1_conv"].fillna("").str.contains(ARMS_IMPROVED) &
          r["s2_conv"].fillna("").str.contains(ARMS_IMPROVED) &
          (r["s1_price"] >= PRICE_FLOOR) & (r["s2_price"] >= PRICE_FLOOR))
    p = pd.DataFrame({"acct": r.loc[ok, "acct"], "d0": r.loc[ok, "s2_date_dt"], "p0": r.loc[ok, "s2_price"],
                      "d1": r.loc[ok, "s1_date_dt"], "p1": r.loc[ok, "s1_price"]}).dropna()
    days = (p["d1"] - p["d0"]).dt.days
    p = p[(days >= 180) & (p["d0"] >= INDEX_START)]
    ann = np.log(p["p1"] / p["p0"]) / ((p["d1"] - p["d0"]).dt.days / 365.25)
    return p[ann.abs() <= 0.40].reset_index(drop=True)


def _q(d):
    d = pd.to_datetime(d)
    return (d.dt.year - INDEX_START.year) * 4 + (d.dt.month - 1) // 3


class Index:
    """Quarterly log index, read at any date by linear interpolation between quarter midpoints.
    Dates after the last estimated quarter are held flat (random-walk forecast, no look-ahead)."""

    def __init__(self, logq, n_pairs, cutoff):
        self.logq = logq                     # np.array, quarter k -> log index
        self.n_pairs = n_pairs
        self.cutoff = cutoff
        k = np.arange(len(logq))
        self.mid = np.array([(INDEX_START + pd.DateOffset(months=3 * int(i))).value for i in k], dtype=float)
        self.mid += 45 * 86400e9             # quarter midpoint (~45 days in)

    def log_at(self, dates):
        t = pd.to_datetime(pd.Series(dates)).astype("int64").to_numpy(dtype=float)
        return np.interp(t, self.mid, self.logq)   # np.interp holds the end values flat

    def ratio(self, to_date, from_dates):
        """Multiply a price at from_dates by this to express it at to_date."""
        to = self.log_at(pd.Series([pd.Timestamp(to_date)] * len(pd.Series(from_dates))))
        return np.exp(to - self.log_at(from_dates))

    def table(self):
        return [{"quarter": "%dQ%d" % (INDEX_START.year + i // 4, i % 4 + 1), "index": round(float(np.exp(v)), 4)}
                for i, v in enumerate(self.logq)]


def fit_index(pairs, cutoff):
    cutoff = pd.Timestamp(cutoff)
    p = pairs[pairs["d1"] < cutoff]
    q0, q1 = _q(p["d0"]).to_numpy(), _q(p["d1"]).to_numpy()
    nq = int(q1.max()) + 1
    keep = q1 != q0
    q0, q1 = q0[keep], q1[keep]
    y = np.log(p["p1"].to_numpy() / p["p0"].to_numpy())[keep]
    X = np.zeros((len(y), nq))
    X[np.arange(len(y)), q1] += 1.0
    X[np.arange(len(y)), q0] -= 1.0
    X = X[:, 1:]                             # base quarter (2015Q1) = 0
    beta, *_ = np.linalg.lstsq(X, y, rcond=None)
    logq = np.concatenate([[0.0], beta])
    return Index(logq, int(len(y)), cutoff)
