"""Equity view (M3), after Avenancio-León & Howard, "The Assessment Gap", QJE 2022.

Question: do homes in some neighbourhoods carry a higher assessment relative to what they sell for?
Unit: arm's-length sales that happened AFTER the parcel's valuation date (out-of-sample for the
assessor), ratio = SDAT full cash value / sale price moved to the valuation date (same as the ratio
study). Each sale is placed in its 2020 census tract (point-in-polygon on the SDAT/MDP coordinates).

Tract variables, ACS 2020-2024 5-year (Census table-based summary files, keyless):
  B19013_E001 median household income;  B03002: share non-Hispanic Black (E004/E001),
  share Hispanic (E012/E001), share non-Hispanic white (E003/E001).
Tracts are split into quintiles (of tracts, by the variable). For each quintile: median ratio with a
95% CI from a CLUSTER bootstrap that resamples tracts (sales in the same tract are not independent).
The top-minus-bottom difference gets the same bootstrap. Descriptive only: a gap can reflect
neighbourhood price trends after the valuation date, housing mix, or model-free noise in sale prices,
not only assessor behaviour. We do not claim causation.

Writes meta.equity (merged into web/public/data/meta.json) and out/equity.json.
Sources:
  https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/
  https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Tracts_Blocks/MapServer/10 (2020 tracts)
"""
import json
import os
import sys
import urllib.parse
import urllib.request

import numpy as np
import pandas as pd
from shapely.geometry import Point, shape
from shapely.strtree import STRtree

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import analysis as AN  # noqa: E402
from export import WEB, write_json  # noqa: E402
from load import load_parcels  # noqa: E402
from sales import Index  # noqa: E402

RAW_T = os.path.join(HERE, "raw", "tiger_tract")
RAW_A = os.path.join(HERE, "raw", "acs")
TRACT_URL = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/Tracts_Blocks/MapServer/10/query"
ACS_BASE = "https://www2.census.gov/programs-surveys/acs/summary_file/2024/table-based-SF/data/5YRData/"
PAPER = "Avenancio-León, C. F. & Howard, T. (2022). The Assessment Gap: Racial Inequalities in Property Taxation. QJE 137(3)."
PAPER_URL = "https://doi.org/10.1093/qje/qjac009"
B = 2000


def tracts():
    os.makedirs(RAW_T, exist_ok=True)
    p = os.path.join(RAW_T, "pg_tracts_2020.geojson")
    if not os.path.exists(p):
        q = urllib.parse.urlencode({"where": "STATE='24' AND COUNTY='033'", "outFields": "GEOID",
                                    "outSR": 4326, "f": "geojson"})
        with urllib.request.urlopen(TRACT_URL + "?" + q, timeout=300) as r:
            open(p, "wb").write(r.read())
    return json.load(open(p))


def acs():
    def read(t, cols):
        path = os.path.join(RAW_A, "acsdt5y2024-%s.dat" % t)
        if not os.path.exists(path):
            urllib.request.urlretrieve(ACS_BASE + "acsdt5y2024-%s.dat" % t, path)
        d = pd.read_csv(path, sep="|", dtype=str, usecols=["GEO_ID"] + cols)
        d = d[d["GEO_ID"].str.startswith("1400000US24033")]
        d["GEOID"] = d["GEO_ID"].str[9:]
        for c in cols:
            d[c] = pd.to_numeric(d[c], errors="coerce")
        return d.drop(columns="GEO_ID")
    inc = read("b19013", ["B19013_E001"])
    race = read("b03002", ["B03002_E001", "B03002_E003", "B03002_E004", "B03002_E012"])
    a = inc.merge(race, on="GEOID", how="outer")
    a["income"] = a["B19013_E001"].where(a["B19013_E001"] > 0)
    a["pop"] = a["B03002_E001"]
    a["share_black"] = a["B03002_E004"] / a["pop"]
    a["share_hispanic"] = a["B03002_E012"] / a["pop"]
    a["share_white"] = a["B03002_E003"] / a["pop"]
    return a[["GEOID", "income", "pop", "share_black", "share_hispanic", "share_white"]]


def assign_tract(lat, lon, feats):
    geoms = [shape(f["geometry"]) for f in feats]
    ids = np.array([f["properties"]["GEOID"] for f in feats])
    tree = STRtree(geoms)
    pts = [Point(x, y) for x, y in zip(lon, lat)]
    out = np.array([None] * len(pts), dtype=object)
    ok = np.isfinite(lat) & np.isfinite(lon)
    idx_pts = np.where(ok)[0]
    res = tree.query([pts[i] for i in idx_pts], predicate="within")
    out[idx_pts[res[0]]] = ids[res[1]]
    return out


def boot_median_by_cluster(r, cl, rng, b=B):
    """Median of r and 95% CI by resampling clusters (tracts) with replacement."""
    u, inv = np.unique(cl, return_inverse=True)
    groups = [r[inv == k] for k in range(len(u))]
    meds = np.empty(b)
    for i in range(b):
        pick = rng.randint(0, len(u), len(u))
        meds[i] = np.median(np.concatenate([groups[k] for k in pick]))
    return float(np.median(r)), [float(np.percentile(meds, 2.5)), float(np.percentile(meds, 97.5))], groups


def by_quintile(s, var, rng):
    t = s.groupby("GEOID")[var].first().dropna()
    q = pd.qcut(t.rank(method="first"), 5, labels=False)
    s = s[s["GEOID"].isin(t.index)].copy()
    s["q"] = s["GEOID"].map(q)
    rows, bs = [], {}
    for k in range(5):
        x = s[s["q"] == k]
        med, ci, groups = boot_median_by_cluster(x["ratio"].to_numpy(), x["GEOID"].to_numpy(), rng)
        rows.append({"quintile": k + 1, "var_lo": float(t[q == k].min()), "var_hi": float(t[q == k].max()),
                     "n_sales": int(len(x)), "n_tracts": int(x["GEOID"].nunique()), "median_ratio": med,
                     "ci95": ci})
        bs[k] = groups
    # top minus bottom, cluster bootstrap within each quintile
    diffs = np.empty(B)
    for i in range(B):
        m = []
        for k in (4, 0):
            g = bs[k]
            pick = rng.randint(0, len(g), len(g))
            m.append(np.median(np.concatenate([g[j] for j in pick])))
        diffs[i] = m[0] - m[1]
    d = rows[4]["median_ratio"] - rows[0]["median_ratio"]
    return {"variable": var, "quintiles": rows, "top_minus_bottom": float(d),
            "top_minus_bottom_ci95": [float(np.percentile(diffs, 2.5)), float(np.percentile(diffs, 97.5))]}


def main():
    rng = np.random.RandomState(0)
    df = load_parcels()
    sales = pd.read_pickle(os.path.join(HERE, "out", "sales.pkl"))
    idx = Index(np.load(os.path.join(HERE, "out", "index_logq.npy")), 0, None)
    s = AN.time_adjusted_ratio_frame(df, sales, idx.log_at)
    s = s[s["date"] >= s["vd"]].copy()                      # out-of-sample for the assessor
    s["ratio"] = s["fcv_cur"] / s["adj_price"]
    import ratio_stats as RS
    s = s[RS.iaao_trim(s["ratio"].to_numpy())]
    ll = df.set_index("acct").loc[s["acct"], ["lat", "lon"]]
    feats = tracts()["features"]
    s["GEOID"] = assign_tract(ll["lat"].to_numpy(), ll["lon"].to_numpy(), feats)
    a = acs()
    s = s.merge(a, on="GEOID", how="left")
    s = s[s["GEOID"].notna()]
    out = {
        "question": "Are SDAT values a larger share of sale prices in some kinds of neighbourhoods?",
        "unit": ("arm's-length sales after the parcel's valuation date (all three SDAT groups), ratio = SDAT value / "
                 "sale price time-adjusted to the valuation date, IAAO 3xIQR trim"),
        "n_sales": int(len(s)), "n_tracts": int(s["GEOID"].nunique()),
        "acs": "ACS 2020-2024 5-year, tables B19013 and B03002 (census tract)",
        "ci_method": "cluster bootstrap over tracts, %d draws, 95%% percentile interval" % B,
        "by": [by_quintile(s, v, rng) for v in ["share_black", "income", "share_hispanic"]],
        "within_price_band": None,
        "caveat": ("Descriptive, not causal. Sales after the valuation date move with neighbourhood price trends; a "
                   "gap can come from those trends, housing mix, or noise in individual sale prices, as well as from "
                   "assessment practice. Tract shares describe the neighbourhood, not the buyer."),
        "reference": PAPER, "reference_url": PAPER_URL,
        "sources": [ACS_BASE, TRACT_URL.rsplit("/query", 1)[0]],
    }
    # control for price level: repeat the share_black split inside sale-price terciles
    s["price_t"] = pd.qcut(s["adj_price"], 3, labels=["low", "mid", "high"])
    wp = {}
    for band, x in s.groupby("price_t", observed=True):
        r = by_quintile(x, "share_black", rng)
        wp[str(band)] = {"top_minus_bottom": r["top_minus_bottom"], "ci95": r["top_minus_bottom_ci95"],
                         "n_sales": int(len(x))}
    out["within_price_band"] = {"variable": "share_black", "bands": wp,
                                "note": "top-minus-bottom tract quintile gap in median ratio, within sale-price terciles"}
    json.dump(out, open(os.path.join(HERE, "out", "equity.json"), "w"), indent=1)
    mp = os.path.join(WEB, "meta.json")
    m = json.load(open(mp))
    m["equity"] = out
    write_json(mp, m, compact=False)
    for b in out["by"]:
        print(b["variable"], [round(q["median_ratio"], 3) for q in b["quintiles"]], round(b["top_minus_bottom"], 3),
              [round(x, 3) for x in b["top_minus_bottom_ci95"]])
    print(out["within_price_band"])


if __name__ == "__main__":
    main()
