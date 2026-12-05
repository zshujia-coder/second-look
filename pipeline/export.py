"""Write everything the web app reads into web/public/data/ (see docs/CONTRACT.md).

Usage: python -I export.py [--zips 20740,20742]   (default: all zips)
Reads: raw/sdat_pg2/pg_full.csv and the other raw/ files. Runs the model (model.run()).
"""
import argparse
import datetime as dt
import json
import os
import sys

import numpy as np
import pandas as pd
from sklearn.neighbors import BallTree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import model as M  # noqa: E402
import rates as RT  # noqa: E402
from load import RES_LU, address_line, street_label  # noqa: E402

WEB = os.path.abspath(os.path.join(HERE, "..", "web", "public", "data"))
OUTD = os.path.join(HERE, "out")
COMP_ADJ_DATE = pd.Timestamp("2026-01-01")     # comps are time-adjusted to the latest valuation date
COMP_WINDOW_MONTHS = 24
POINTS_MAX = 150000

COLS = ["acct", "addr", "lat", "lon", "use", "year_built", "sqft", "land_sqft", "dwelling", "grade",
        "assess_cur", "assess_prior", "model_value", "model_lo", "model_hi", "ratio", "flag",
        "est_excess_value", "est_excess_tax_yr", "last_sale_price", "last_sale_date", "comps", "sdat_url",
        "val_date"]
SALES_COLS = ["addr", "lat", "lon", "price", "date", "sqft", "year_built", "assess_at_sale", "time_adj_price"]


def clean(v):
    """JSON-safe scalar: NaN -> None, numpy -> python, floats rounded sensibly."""
    if v is None or v is pd.NaT:
        return None
    if isinstance(v, (float, np.floating)):
        if not np.isfinite(v):
            return None
        return float(round(float(v), 5))
    if isinstance(v, (np.integer,)):
        return int(v)
    if isinstance(v, pd.Timestamp):
        return None if pd.isna(v) else str(v.date())
    return v


def short_code(s):
    """'DWEL Standard Unit (0001)' -> 'Standard Unit'; 'Below Average (3)' -> 'Below Average'."""
    if not isinstance(s, str):
        return None
    s = s.rsplit(" (", 1)[0]
    for p in ("DWEL ", "STRY ", "HOUSING "):
        if s.startswith(p):
            s = s[len(p):]
    return s.strip() or None


def tax_rate_per_100(towns_series, rt):
    """Real-property rate per $100 used for est_excess_tax_yr: county (in-town rate where the
    parcel is in a municipality) + state + municipal, FY2027 SDAT table. Excludes special-area rates."""
    county = rt["county_row"]
    base = county["county"] + county["state"]
    out = np.full(len(towns_series), base, dtype=float)
    names = towns_series.fillna("").str.replace("PRIN ", "", regex=False).str.strip().to_numpy()
    for i, n in enumerate(names):
        if n:
            r = rt["towns"].get(n)
            if r is None:
                raise KeyError("no FY2027 rate row for town %r" % n)
            out[i] = r["county"] + r["state"] + r["muni"]
    return out


def write_json(path, obj, compact=True):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w") as f:
        if compact:
            json.dump(obj, f, separators=(",", ":"), allow_nan=False)
        else:
            json.dump(obj, f, indent=1, allow_nan=False)


def flag_thresholds(res):
    lv = res["flag"]["A"]
    t1 = lv["worth_a_look"]["calib"]["threshold_log"] if lv["worth_a_look"]["calib"] else None
    t2 = lv["likely_over"]["calib"]["threshold_log"] if lv["likely_over"]["calib"] else None
    return t1, t2


def per_parcel(res, df, P, F, sales, full_idx, prod, rt):
    R = prod["A"]["R"]
    q = prod["A"]["q"]
    res_mask = df["lu"].isin(RES_LU) & df["lat"].notna() & df["lon"].notna() & df["sqft"].notna()
    d = df.copy()
    d["vd"] = M.val_date(d["cur_date"])
    d["model_value"] = np.nan
    idx = np.where(res_mask & d["vd"].notna())[0]
    pl = R.predict_log(P, F, d["acct"].iloc[idx])
    vd = d["vd"].iloc[idx].reset_index(drop=True)
    at_vd = pl + (full_idx.log_at(vd) - full_idx.log_at([R.ref] * len(vd)))
    mv = np.exp(at_vd)
    d.loc[d.index[idx], "model_value"] = mv
    d.loc[d.index[idx], "model_lo"] = np.exp(at_vd - q)
    d.loc[d.index[idx], "model_hi"] = np.exp(at_vd + q)
    fcv = d["fcv_cur"].where(d["fcv_cur"] > 0)
    d["ratio"] = fcv / d["model_value"]
    t1, t2 = flag_thresholds(res)
    lr = np.log(d["ratio"])
    flag = pd.Series(np.where(d["model_value"].notna(), 0, np.nan), index=d.index)
    if t1 is not None:
        flag[lr > t1] = 1
    if t2 is not None:
        flag[lr > t2] = 2
    d["flag"] = flag
    d["est_excess_value"] = np.where(flag >= 1, np.maximum(0, fcv - d["model_value"]),
                                     np.where(flag == 0, 0.0, np.nan))
    d["rate_per_100"] = tax_rate_per_100(d["town"], rt)
    d["est_excess_tax_yr"] = d["est_excess_value"] * d["rate_per_100"] / 100.0
    d["addr"] = address_line(d)
    d["street"] = street_label(d)
    arm1 = d["s1_conv"].fillna("").str.contains(r"\(1\)$")
    d["last_sale_price"] = d["s1_price"].where(arm1 & (d["s1_price"] > 0))
    d["last_sale_date"] = d["s1_date_dt"].where(arm1 & (d["s1_price"] > 0))
    return d


def comps(d, sales, full_idx):
    """5 comps per residential parcel: arm's-length sales in the 24 months to the last sale date,
    within 1.5 km, ranked by a similarity score; the parcel's own sale is excluded."""
    last = sales["date"].max()
    S = sales[sales["date"] > last - pd.DateOffset(months=COMP_WINDOW_MONTHS)].copy()
    S = S.merge(d[["acct", "lat", "lon", "sqft", "year_built", "lu", "addr", "zip5"]], on="acct", how="left")
    S = S[S["lat"].notna() & S["sqft"].notna()].reset_index(drop=True)
    S["time_adj_price"] = S["price"] * np.exp(full_idx.log_at([COMP_ADJ_DATE] * len(S)) - full_idx.log_at(S["date"]))
    tree = BallTree(np.radians(S[["lat", "lon"]].to_numpy()), metric="haversine")
    tgt = d[d["model_value"].notna()]
    K = 40
    dist, ind = tree.query(np.radians(tgt[["lat", "lon"]].to_numpy()), k=K)
    km = dist * 6371.0
    s_sqft = np.log(S["sqft"].to_numpy())[ind]
    s_yb = S["year_built"].to_numpy()[ind]
    s_lu = S["lu"].to_numpy()[ind]
    s_acct = S["acct"].to_numpy()[ind]
    months = ((last - S["date"]).dt.days.to_numpy() / 30.44)[ind]
    t_sqft = np.log(tgt["sqft"].to_numpy())[:, None]
    t_yb = tgt["year_built"].to_numpy()[:, None]
    score = km / 0.8 + np.abs(s_sqft - t_sqft) / 0.25 + np.nan_to_num(np.abs(s_yb - t_yb), nan=40) / 25 \
        + months / 18 + (s_lu != tgt["lu"].to_numpy()[:, None]) * 2.0
    score[km > 1.5] = np.inf
    score[s_acct == tgt["acct"].to_numpy()[:, None]] = np.inf
    order = np.argsort(score, axis=1)[:, :5]
    picked = np.take_along_axis(ind, order, axis=1)
    ok = np.isfinite(np.take_along_axis(score, order, axis=1))
    comp_lists = [list(picked[i][ok[i]]) for i in range(len(tgt))]
    return S, pd.Series(comp_lists, index=tgt.index)


def write_shards(d, S, comp_lists, zips, run_meta):
    os.makedirs(os.path.join(WEB, "parcels"), exist_ok=True)
    written = []
    for z in zips:
        g = d[d["zip5"] == z]
        if g.empty:
            continue
        cl = comp_lists.reindex(g.index)
        used = sorted({int(i) for lst in cl.dropna() for i in lst})
        local = {g_i: k for k, g_i in enumerate(used)}
        Ssub = S.iloc[used]
        sales_rows = [[clean(r.addr), clean(r.lat), clean(r.lon), clean(r.price), clean(r.date),
                       clean(r.sqft), clean(r.year_built), clean(r.assess_at_sale), clean(round(r.time_adj_price, -2))]
                      for r in Ssub.itertuples()]
        rows = []
        for r, c in zip(g.itertuples(), cl):
            has = r.model_value == r.model_value  # not NaN
            rows.append([
                r.acct, r.addr, clean(r.lat), clean(r.lon), r.lu,
                clean(r.year_built), clean(r.sqft), clean(round(r.land_sqft) if r.land_sqft == r.land_sqft else None),
                short_code(r.dwelling), short_code(r.grade),
                clean(r.fcv_cur), clean(r.prior_assess),
                clean(round(r.model_value, -2)) if has else None,
                clean(round(r.model_lo, -2)) if has else None,
                clean(round(r.model_hi, -2)) if has else None,
                clean(round(r.ratio, 4)) if has else None,
                clean(int(r.flag)) if has else None,
                clean(round(r.est_excess_value, -2)) if has else None,
                clean(round(r.est_excess_tax_yr)) if has else None,
                clean(r.last_sale_price), clean(r.last_sale_date),
                [local[int(i)] for i in c] if isinstance(c, list) else None,
                r.sdat_link if isinstance(r.sdat_link, str) else None,
                clean(r.vd) if r.vd == r.vd else None,
            ])
        obj = {"zip": z, "cols": COLS, "rows": rows, "sales_cols": SALES_COLS, "sales": sales_rows,
               "generated_at": run_meta["generated_at"]}
        write_json(os.path.join(WEB, "parcels", "%s.json" % z), obj)
        written.append(z)
    return written


def write_streets(d, zips):
    g = d[d["zip5"].isin(zips) & (d["street"] != "")]
    c = g.groupby(["street", "zip5"]).size().reset_index(name="n").sort_values(["street", "zip5"])
    write_json(os.path.join(WEB, "streets.json"), {"v": 1, "rows": c.values.tolist()})


def write_points(d):
    p = d[d["ratio"].notna() & d["lat"].notna()].sort_values("acct")
    if len(p) > POINTS_MAX:
        step = len(p) / POINTS_MAX
        p = p.iloc[(np.arange(POINTS_MAX) * step).astype(int)]
    arr = np.column_stack([p["lon"].to_numpy(), p["lat"].to_numpy(), p["ratio"].to_numpy()]).astype("<f4")
    arr.tofile(os.path.join(WEB, "points.bin"))
    lo, hi = np.percentile(p["ratio"], [2, 98])
    write_json(os.path.join(WEB, "points.json"), {
        "count": int(len(p)), "stride": 3,
        "bounds": [float(p["lon"].min()), float(p["lat"].min()), float(p["lon"].max()), float(p["lat"].max())],
        "ratio_domain": [round(float(lo), 4), round(float(hi), 4)],
        "ratio_domain_note": "2nd and 98th percentile of SDAT value / model value; ratio > 1 = SDAT above our estimate",
        "downsampled_from": int(d["ratio"].notna().sum())}, compact=False)


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--zips", default="")
    a = ap.parse_args()
    res, df, P, F, sales, full_idx, prod, flags = M.run()
    rt = RT.build()
    now = dt.datetime.now().astimezone().isoformat(timespec="seconds")
    d = per_parcel(res, df, P, F, sales, full_idx, prod, rt)
    S, comp_lists = comps(d, sales, full_idx)
    zips = a.zips.split(",") if a.zips else sorted(z for z in d["zip5"].unique() if len(z) == 5 and z != "00000")
    written = write_shards(d, S, comp_lists, zips, {"generated_at": now})
    write_streets(d, written)
    write_points(d)
    os.makedirs(OUTD, exist_ok=True)
    json.dump(res, open(os.path.join(OUTD, "model_results.json"), "w"), indent=1, default=str)
    keep = ["acct", "zip5", "lu", "town", "cur_date", "fcv_cur", "model_value", "model_lo", "model_hi", "ratio",
            "flag", "est_excess_value", "est_excess_tax_yr", "rate_per_100", "lat", "lon", "ooi", "hq", "hq_date",
            "s1_date_dt", "p_city", "prior_assess", "phase_in", "prior3_assess"]
    d[keep].to_pickle(os.path.join(OUTD, "parcels.pkl"))
    sales.to_pickle(os.path.join(OUTD, "sales.pkl"))
    np.save(os.path.join(OUTD, "index_logq.npy"), full_idx.logq)
    print("wrote", len(written), "shards to", WEB)


if __name__ == "__main__":
    main()
