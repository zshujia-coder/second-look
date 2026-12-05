"""Replication of SDAT's published figures, the IAAO ratio study, and homestead aggregates.

Every published number is parsed out of the saved SDAT/DLS text (raw/), never typed in.
"""
import os
import re
import sys

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import ratio_stats as RS  # noqa: E402
from load import RES_LU  # noqa: E402

PRESS_TXT = os.path.join(HERE, "raw", "sdat_press", "ra2026.txt")
DLS_H_TXT = os.path.join(HERE, "raw", "dls_homestead", "h2026.txt")
PRESS_URL = ("https://dat.maryland.gov/Documents/Accessible%20Documents/Real%20Property%20Reports/"
             "Reassessment%20Reports/January%201%2c%202026%20Press%20Release%20and%20Report_0326-A.pdf")
DLS_H_URL = "https://dls.maryland.gov/pubs/prod/NoPblTabPDF/2026HomesteadPropertyTaxCredit.pdf"
G2 = "2026.01"
GROUP_VD = {"2024.01": "2024-01-01", "2025.01": "2025-01-01", "2026.01": "2026-01-01"}


def _num(s):
    return float(s.replace(",", "").replace("$", "").replace("%", ""))


def published_pg():
    t = open(PRESS_TXT, encoding="utf-8").read()
    m1 = re.search(r"Prince George's ([\d,]+) ([\d,]+) ([\d.]+)% ([\d,]+) ([\d,]+) ([\d.]+)% ([\d,]+) ([\d,]+) ([\d.]+)%", t)
    m2 = re.search(r"Prince George's ([\d,]+) ([\d,]+) ([\d.]+)% ([\d,]+) ([\d,]+) ([\d.]+)%\n", t)
    r1 = [_num(x) for x in m1.groups()]
    r2 = [_num(x) for x in m2.groups()]
    return {"res_base": r1[0], "res_new": r1[1], "res_pct": r1[2], "com_base": r1[3], "com_new": r1[4],
            "tot_base": r1[6], "tot_new": r1[7], "res_improved_n": r2[0], "res_increased_n": r2[1],
            "all_n": r2[3], "all_increased_n": r2[4]}


def replicate(df):
    pub = published_pg()
    g = df[df["cur_date"] == G2]
    res = g[g["lu"].isin(RES_LU)]
    taxable = g[g["exempt"].isna() | g["exempt"].fillna("").str.startswith("Taxable")]
    ours = {
        "res_base": float(res["fcv_base"].sum()),
        "res_new": float(res["fcv_cur"].sum()),
        "all_increased_n": int((taxable["fcv_cur"] > taxable["fcv_base"]).sum()),
    }
    ours["res_pct"] = 100 * (ours["res_new"] / ours["res_base"] - 1)
    src = PRESS_URL
    rows = [
        {"label": "PG Group 2 residential full cash value, Jan 1 2023 (base)", "published": pub["res_base"],
         "ours": ours["res_base"], "unit": "USD", "source_url": src, "source_page": "p. 3, Table R-1"},
        {"label": "PG Group 2 residential full cash value, Jan 1 2026 (new)", "published": pub["res_new"],
         "ours": ours["res_new"], "unit": "USD", "source_url": src, "source_page": "p. 3, Table R-1"},
        {"label": "PG Group 2 residential value change", "published": pub["res_pct"], "ours": round(ours["res_pct"], 2),
         "unit": "percent", "source_url": src, "source_page": "p. 3, Table R-1"},
        {"label": "PG Group 2 properties (all classes, taxable) that increased in value",
         "published": pub["all_increased_n"], "ours": ours["all_increased_n"], "unit": "count",
         "source_url": src, "source_page": "p. 4, Table R-2"},
    ]
    for r in rows:
        r["diff_pct"] = round(100 * (r["ours"] / r["published"] - 1), 2) if r["unit"] != "percent" else \
            round(r["ours"] - r["published"], 2)
        if r["unit"] == "percent":
            r["diff_note"] = "difference in percentage points"
    definition = ("our residential = land use R, TH, U with SDAT 'Date Assessed' 2026.01 (Group 2); base = 'Base Cycle' "
                  "land + improvements, new = 'Current Cycle' land + improvements; file pulled 2026-12-05, i.e. after "
                  "eleven months of appeals, splits and new construction, so an exact match is not expected")
    return rows, definition


def time_adjusted_ratio_frame(df, sales, logq_fn):
    """Each sale joined to its parcel's current SDAT value and valuation date, with the sale price
    moved to the valuation date by the repeat-sales index."""
    s = sales.merge(df[["acct", "cur_date", "fcv_cur", "lu"]], on="acct", how="left")
    s = s[s["cur_date"].isin(GROUP_VD) & (s["fcv_cur"] > 0)].copy()
    s["vd"] = pd.to_datetime(s["cur_date"].map(GROUP_VD))
    s["adj_price"] = s["price"] * np.exp(logq_fn(s["vd"]) - logq_fn(s["date"]))
    return s


def _study(s, trim=True):
    r = s["fcv_cur"].to_numpy() / s["adj_price"].to_numpy()
    keep = RS.iaao_trim(r) if trim else np.ones(len(r), bool)
    out = RS.summary(s["fcv_cur"].to_numpy()[keep], s["adj_price"].to_numpy()[keep])
    out["n_trimmed"] = int((~keep).sum())
    v = vei(s["fcv_cur"].to_numpy()[keep], s["adj_price"].to_numpy()[keep])
    out.update(v)
    return out, s[keep]


def vei(a, p, n_boot=1000, seed=0):
    """IAAO Vertical Equity Indicator (Standard on Ratio Studies 2026, App. E.3): proxy = 0.5*SP + 0.5*AV/median;
    decile groups when n >= 501, quartiles 51-500, halves 20-50. VEI = 100*(med(last) - med(first))/median.
    CI: percentile bootstrap (our choice; the Standard's own SE formula is printed as an image)."""
    r = a / p
    n = len(r)
    if n < 20:
        return {"vei": None, "vei_ci95": None}
    g = 10 if n >= 501 else 4 if n >= 51 else 2

    def one(a_, p_):
        r_ = a_ / p_
        med = np.median(r_)
        proxy = 0.5 * p_ + 0.5 * a_ / med
        order = np.argsort(proxy)
        groups = np.array_split(r_[order], g)
        return 100 * (np.median(groups[-1]) - np.median(groups[0])) / med

    pt = one(a, p)
    rng = np.random.RandomState(seed)
    bs = [one(a[i], p[i]) for i in (rng.randint(0, n, n) for _ in range(n_boot))]
    return {"vei": float(pt), "vei_ci95": [float(np.percentile(bs, 2.5)), float(np.percentile(bs, 97.5))],
            "vei_groups": g}


def ratio_study(df, sales, logq_fn):
    s = time_adjusted_ratio_frame(df, sales, logq_fn)
    out = {}
    g2 = s[s["cur_date"] == G2]
    ins = g2[(g2["date"] >= "2025-01-01") & (g2["date"] < "2026-01-01")]
    oos = g2[g2["date"] >= "2026-01-01"]
    out["in_sample"], _ = _study(ins)
    out["in_sample"]["label"] = "Group 2 parcels, arm's-length sales in 2025 (before the Jan 1 2026 valuation; the assessor could see them)"
    out["out_of_sample"], oos_k = _study(oos)
    out["out_of_sample"]["label"] = ("Group 2 parcels, arm's-length sales 2026-01-01 to %s (after the valuation; "
                                     "the assessor could not see them)" % oos["date"].max().date())
    out["out_of_sample_raw"], _ = _study(oos.assign(adj_price=oos["price"]))
    out["out_of_sample_raw"]["label"] = "same sales, no time adjustment"
    # deciles of sale price (time-adjusted), out-of-sample
    dec = pd.qcut(oos_k["adj_price"], 10, labels=False)
    rows = []
    for k in range(10):
        x = oos_k[dec == k]
        rr = x["fcv_cur"] / x["adj_price"]
        rows.append({"decile": k + 1, "price_lo": float(x["adj_price"].min()), "price_hi": float(x["adj_price"].max()),
                     "median_ratio": float(rr.median()), "n": int(len(x))})
    out["by_decile"] = rows
    out["by_decile_note"] = ("Deciles of the (time-adjusted) SALE PRICE. Sorting by sale price biases toward "
                             "apparent regressivity (a low price is partly noise, which also raises the ratio); "
                             "by_decile_proxy sorts by IAAO's market-value proxy instead (App. E.3).")
    a_, p_ = oos_k["fcv_cur"].to_numpy(), oos_k["adj_price"].to_numpy()
    rr_ = a_ / p_
    proxy = 0.5 * p_ + 0.5 * a_ / np.median(rr_)
    dq = pd.qcut(proxy, 10, labels=False)
    out["by_decile_proxy"] = [{"decile": k + 1, "proxy_lo": float(proxy[dq == k].min()),
                               "proxy_hi": float(proxy[dq == k].max()),
                               "median_ratio": float(np.median(rr_[dq == k])), "n": int((dq == k).sum())}
                              for k in range(10)]
    # every group, out-of-sample for the assessor = sales on/after its valuation date
    by_group = []
    for cd, vd in GROUP_VD.items():
        x = s[(s["cur_date"] == cd) & (s["date"] >= vd)]
        st, _ = _study(x)
        st.update({"date_assessed": cd, "valuation_date": vd, "sales_from": vd, "sales_to": str(x["date"].max().date())})
        by_group.append(st)
    out["by_group_out_of_sample"] = by_group
    out["iaao_targets"] = {"median_ratio_range": [0.90, 1.10], "cod_max": 15, "cod_range_residential": [5.0, 15.0],
                           "prd_range": [0.98, 1.03], "prb_range": [-0.05, 0.05], "vei_range": [-10, 10],
                           "source_url": RS.IAAO_TARGETS["source_url"],
                           "source_pages": "IAAO Standard on Ratio Studies (approved Sept 2026): Table 11.1 p. 33 "
                                           "(COD); p. 35-36 (VEI, PRB, PRD ranges); App. E.3 p. 87 (VEI)"}
    out["method"] = ("ratio = SDAT current full cash value / sale price moved to the valuation date with the "
                     "repeat-sales index; IAAO 3xIQR extreme-ratio trim; PRB = Gloudemans regression on log2 of "
                     "0.5*price + 0.5*value/median")
    return out


def dls_pg_homestead():
    t = open(DLS_H_TXT, encoding="utf-8").read()
    m = re.search(r"Prince George's ([\d,]+) ([\d.]+)% ([\d,]+) ([\d.]+)% ([\d,]+) ([\d.]+)%", t)
    v = [_num(x) for x in m.groups()]
    return {"fy2025_revenue_foregone": v[0], "fy2026_revenue_foregone": v[2], "fy2027_estimate": v[4]}


VERIFY_NOTE = (
    "NOT verified. No official code list was found: the SDAT public-data record layout "
    "(https://dat.maryland.gov/realproperty/pages/publicdata.aspx) lists field 259 'Homestead Qualification Code' "
    "with no values; the Maryland Open Data metadata for w3eb-4mzd and ed4q-f8tm has no column descriptions; the "
    "MD iMap Parcel Points layer (https://mdgeodata.md.gov/imap/rest/services/PlanningCadastre/MD_PropertyData/"
    "MapServer/0) only aliases it 'Homestead Tax Credit Application' with no domain; MDP's user-guide download "
    "(DATADOCS.zip on planning.maryland.gov) returned 404; SDAT property pages, which show the status in words, now "
    "require a login for direct links (checked 2026-12-05). Meanings below are INFERRED from how each code lines up "
    "with owner occupancy and its date field in this file.")


def code_profile(df):
    r = df[df["lu"].isin(RES_LU)].copy()
    r["code"] = r["hq"].fillna("(blank)")
    y = pd.to_numeric(r["hq_date"].str[:4], errors="coerce")
    r["y"] = y.where(y > 1950)
    out = {}
    for c, x in r.groupby("code"):
        out[c] = {"n": int(len(x)), "share_owner_occupied": round(float((x["ooi"] == "H").mean()), 3),
                  "share_dated": round(float(x["y"].notna().mean()), 3),
                  "year_min": None if x["y"].isna().all() else int(x["y"].min()),
                  "year_median": None if x["y"].isna().all() else int(x["y"].median()),
                  "year_max": None if x["y"].isna().all() else int(x["y"].max())}
    return out


def inferred_meanings(prof):
    m = {}
    for c, p in prof.items():
        ev = "%s residential accounts, %.0f%% owner-occupied, dated %s-%s" % (
            format(p["n"], ","), 100 * p["share_owner_occupied"], p["year_min"], p["year_max"])
        if c == "(blank)":
            m[c] = "no code on file; read as 'no application on file' (inferred). " + ev
        elif c == "A" and p["share_owner_occupied"] > 0.95 and p["share_dated"] > 0.99:
            m[c] = "inferred: approved / receiving the credit. " + ev
        elif p["n"] >= 500 and p["share_owner_occupied"] < 0.5:
            m[c] = "unknown; mostly NOT owner-occupied, consistent with a removed or disqualified credit (inferred). " + ev
        elif p["n"] >= 500 and p["year_median"] and p["year_median"] >= 2025:
            m[c] = "unknown; recent dates on owner-occupied homes, consistent with an application in process (inferred). " + ev
        else:
            m[c] = "unknown. " + ev
    return m


def homestead(df):
    r = df[df["lu"].isin(RES_LU) & (df["ooi"] == "H")].copy()
    r["no_app"] = r["hq"].isna()
    yr = r["s1_date_dt"].dt.year
    by = []
    for y in range(2015, int(yr.max()) + 1):
        x = r[yr == y]
        by.append({"year": y, "owner_occupied": int(len(x)), "no_application": int(x["no_app"].sum())})
    codes = r["hq"].fillna("(blank)").value_counts().to_dict()
    dls = dls_pg_homestead()
    n_a = int((r["hq"] == "A").sum())
    return {
        "owner_occupied": int(len(r)), "no_application": int(r["no_app"].sum()), "share": float(r["no_app"].mean()),
        "definition": ("owner-occupied = SDAT Owner Occupancy Code 'H' (principal residence) on a residential parcel "
                       "(land use R, TH, U); 'no application' = Homestead Qualification Code blank"),
        "by_purchase_year": by,
        "by_purchase_year_note": "year of the most recent transfer (SDAT sales segment 1), any conveyance type",
        "code_counts_owner_occupied": {str(k): int(v) for k, v in codes.items()},
        "dls_pg_revenue_foregone": dls,
        "dls_source_url": DLS_H_URL,
        "avg_credit_usd": None,
        "avg_credit_note": ("Not measured per home: the open data has no per-account homestead credit for the coming "
                            "tax year (Tax Roll fields are empty). County-wide, DLS reports PG's FY2026 county revenue "
                            "foregone to the homestead credit as $%s; divided by the %s owner-occupied residential "
                            "accounts with code 'A' that is $%s per coded account (if 'A' means approved, which is "
                            "not verified)." % (format(int(dls["fy2026_revenue_foregone"]), ","), format(n_a, ","),
                                                format(int(round(dls["fy2026_revenue_foregone"] / n_a)), ","))),
        "n_code_A": n_a,
        "code_profile": code_profile(df),
    }
