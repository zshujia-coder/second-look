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


# --------------------------------------------------------------------------- uncertainty + sales chasing
BOOT = 1000
BOOT_SEED = 0


def _tracts(df, accts):
    import decision as DEC
    ll = df.set_index("acct").loc[accts, ["lat", "lon"]]
    return DEC.tracts_for(ll["lat"].to_numpy(), ll["lon"].to_numpy())


def _stat_vec(a, p):
    r = a / p
    med = np.median(r)
    prb_, _ = RS.prb(a, p)
    return [med, RS.cod(r), RS.prd(a, p), prb_, RS.share_within(r, 0.02)]


STAT_NAMES = ["median_ratio", "cod", "prd", "prb", "share_within_2pct"]


def _trimmed(s):
    r = s["fcv_cur"].to_numpy() / s["adj_price"].to_numpy()
    return s[RS.iaao_trim(r)].reset_index(drop=True)


def ratio_cis(s, tract):
    """Tract-cluster bootstrap 95% CIs for median ratio, COD, PRD, PRB, share within +-2% (after the 3xIQR trim)."""
    a, p = s["fcv_cur"].to_numpy(), s["adj_price"].to_numpy()
    pt = _stat_vec(a, p)
    d = RS.cluster_bootstrap(tract, lambda i: _stat_vec(a[i], p[i]), BOOT, BOOT_SEED)
    lo, hi = RS.ci95(d)
    return {n: {"value": float(pt[k]), "ci95": [float(lo[k]), float(hi[k])]} for k, n in enumerate(STAT_NAMES)}


def split_sample(ins, oos, t_ins, t_oos):
    """IAAO App. B.3 split-sample test with a JOINT tract-cluster bootstrap (a draw resamples tracts and takes
    both samples' sales from them), so the difference CI respects that the two samples share neighbourhoods."""
    lab = np.r_[np.zeros(len(ins)), np.ones(len(oos))].astype(bool)
    a = np.r_[ins["fcv_cur"].to_numpy(), oos["fcv_cur"].to_numpy()]
    p = np.r_[ins["adj_price"].to_numpy(), oos["adj_price"].to_numpy()]
    tr = np.r_[t_ins, t_oos]

    def st(i):
        i0, i1 = i[~lab[i]], i[lab[i]]
        x, y = _stat_vec(a[i0], p[i0]), _stat_vec(a[i1], p[i1])
        return x + y + [y[k] - x[k] for k in range(len(x))]
    pt = st(np.arange(len(a)))
    d = RS.cluster_bootstrap(tr, st, BOOT, BOOT_SEED)
    lo, hi = RS.ci95(d)
    n = len(STAT_NAMES)
    blk = lambda off: {nm: {"value": float(pt[off + k]), "ci95": [float(lo[off + k]), float(hi[off + k])]}
                       for k, nm in enumerate(STAT_NAMES)}
    return {"before_valuation": blk(0), "after_valuation": blk(n), "after_minus_before": blk(2 * n),
            "n_before": int(len(ins)), "n_after": int(len(oos))}


B4_CRITICAL = {"source": "IAAO Standard on Ratio Studies (2026), App. B.4, Table B.4.1", "min_cod_4pct": 0.32,
               "min_cod_5pct": 0.26, "min_cod_6pct": 0.22, "min_cod_8pct": 0.16,
               "rule": ("sales chasing (or a similar distortive procedure) is very likely if the share of ratios within "
                        "+-2% of the median equals or exceeds the critical share for the minimum achievable COD")}


def _vchange_groups(df, sales, cd, vd):
    """Parcels of one reassessment group with a usable value change base -> current, labelled
    'sold_before' (arm's-length sale in the 12 months before the valuation date: the assessor could see it),
    'sold_after' (arm's-length sale on/after the valuation date: it could not) and 'unsold' (no transfer of
    any kind since 2 years before the base date)."""
    vd = pd.Timestamp(vd)
    g = df[(df["cur_date"] == cd) & df["lu"].isin(RES_LU) & (df["fcv_base"] > 0) & (df["fcv_cur"] > 0)].copy()
    # IAAO B.1: drop parcels with a likely physical change: new construction since the base cycle
    base_year = pd.to_numeric(g["base_date"].astype(str).str[:4], errors="coerce")
    g = g[~(g["year_built"] >= base_year.fillna(vd.year - 3) - 1)]
    g["dlog"] = np.log(g["fcv_cur"] / g["fcv_base"])
    sb = sales[(sales["date"] >= vd - pd.DateOffset(years=1)) & (sales["date"] < vd)]
    sa = sales[sales["date"] >= vd]
    g["group"] = "other"
    last = g[["s1_date_dt", "s2_date_dt", "s3_date_dt"]].max(axis=1)
    horizon = vd - pd.DateOffset(years=5)
    g.loc[last.isna() | (last < horizon), "group"] = "unsold"
    g.loc[g["acct"].isin(sa["acct"]), "group"] = "sold_after"
    g.loc[g["acct"].isin(sb["acct"]), "group"] = "sold_before"     # wins if both
    # the sale price moved to the valuation date, for the slope test
    return g[g["group"] != "other"].copy()


def value_change_test(df, sales, logq_fn, cd, vd):
    """IAAO App. B.1 comparison of value changes, sold vs unsold, with the placebo the Standard does not
    spell out but that makes it sharp: parcels that sold AFTER the valuation date (selected into sale the
    same way, but the assessor could not see their price). Chasing => sold_before changes more than
    sold_after. Location is held fixed by comparing each sold parcel with the median change of UNSOLD
    parcels in its own census tract. CIs: tract-cluster bootstrap. Also: the slope of the value change on
    the 'sale surprise' log(adjusted price / base value), before vs after."""
    g = _vchange_groups(df, sales, cd, vd)
    g["tract"] = _tracts(df, g["acct"])
    um = g[g["group"] == "unsold"].groupby("tract")["dlog"].median()
    g["rel"] = g["dlog"] - g["tract"].map(um)
    s = sales.merge(g[["acct", "group", "fcv_base"]], on="acct")
    s = s[((s["group"] == "sold_before") & (s["date"] < vd) & (s["date"] >= pd.Timestamp(vd) - pd.DateOffset(years=1)))
          | ((s["group"] == "sold_after") & (s["date"] >= vd))]
    s = s.sort_values("date").groupby("acct").tail(1)
    s["adj"] = np.log(s["price"]) + logq_fn(pd.Series([pd.Timestamp(vd)] * len(s))) - logq_fn(s["date"])
    gs = g.merge(s[["acct", "adj"]], on="acct", how="left")
    gs["surprise"] = gs["adj"] - np.log(gs["fcv_base"])
    G = gs["group"].to_numpy()
    D_ = gs["dlog"].to_numpy()
    R_ = gs["rel"].to_numpy()
    U_ = gs["surprise"].to_numpy()

    def slope(m):
        x, y = U_[m], D_[m]
        ok = np.isfinite(x) & np.isfinite(y)
        x, y = x[ok], y[ok]
        if len(x) < 30:
            return np.nan
        return float(np.polyfit(x, y, 1)[0])

    def st(i):
        gi = G[i]
        out = []
        for k in ("sold_before", "sold_after", "unsold"):
            out.append(np.median(D_[i][gi == k]))
        for k in ("sold_before", "sold_after"):
            r = R_[i][gi == k]
            out.append(np.nanmedian(r))
        out.append(out[3] - out[4])
        sb, sa = slope(i[gi == "sold_before"]), slope(i[gi == "sold_after"])
        out += [sb, sa, sb - sa]
        return out
    pt = st(np.arange(len(gs)))
    d = RS.cluster_bootstrap(gs["tract"].to_numpy(), st, BOOT, BOOT_SEED)
    lo, hi = RS.ci95(d)
    names = ["median_change_sold_before", "median_change_sold_after", "median_change_unsold",
             "median_vs_tract_unsold_sold_before", "median_vs_tract_unsold_sold_after", "chasing_gap",
             "slope_on_sale_surprise_before", "slope_on_sale_surprise_after", "slope_gap"]
    stats = {n: {"value_log": float(pt[k]), "ci95_log": [float(lo[k]), float(hi[k])],
                 "value_pct": float(100 * (np.exp(pt[k]) - 1)) if "slope" not in n else None}
             for k, n in enumerate(names)}
    from scipy.stats import mannwhitneyu
    mw = mannwhitneyu(D_[G == "sold_before"], D_[G == "unsold"], alternative="two-sided")
    sold_pct = 100 * (np.exp(pt[0]) - 1)
    tol = 5.0 if sold_pct >= 5 else 3.0
    gap_pct = 100 * (np.exp(pt[0]) - np.exp(pt[2]))
    return {"group_date_assessed": cd, "valuation_date": vd,
            "n": {k: int((G == k).sum()) for k in ("sold_before", "sold_after", "unsold")},
            "stats": stats,
            "iaao_b1": {"sold_minus_unsold_median_change_pp": float(gap_pct), "tolerance_pp": tol,
                        "exceeds_tolerance": bool(abs(gap_pct) > tol),
                        "mann_whitney_p_naive": float(mw.pvalue),
                        "note": ("IAAO B.1: a statistically significant sold-unsold difference above 5 pp (3 pp when "
                                 "sold changes are under 5%) likely indicates sales chasing. The naive Mann-Whitney p "
                                 "ignores clustering; the tract-bootstrap CIs above do not.")},
            "definitions": {"change": "log(current full cash value / base-cycle full cash value)",
                            "sold_before": "arm's-length sale in the 12 months before the valuation date",
                            "sold_after": "arm's-length sale on/after the valuation date (assessor could not see it)",
                            "unsold": "no transfer of any kind in the 5 years before the valuation date or after",
                            "excluded": "new construction since the base cycle (IAAO B.1 physical-change rule)",
                            "chasing_gap": ("(sold_before - its tract's unsold median) - (sold_after - its tract's "
                                            "unsold median): extra change of parcels whose price the assessor could "
                                            "see, location held fixed"),
                            "slope": ("OLS slope of the value change on log(sale price at the valuation date / base "
                                      "value): how much of a sale's surprise ends up in the new value")}}


def sales_chasing_and_equity(df, sales, logq_fn):
    """Everything the ratio study needs CIs for, plus the IAAO App. B sales-chasing battery, by group."""
    s = time_adjusted_ratio_frame(df, sales, logq_fn)
    out = {"split_sample": {}, "value_change": {}, "concentration_b4": B4_CRITICAL, "ratio_cis": {},
           "vertical": {}}
    for cd, vd in GROUP_VD.items():
        g = s[s["cur_date"] == cd]
        ins = _trimmed(g[(g["date"] >= pd.Timestamp(vd) - pd.DateOffset(years=1)) & (g["date"] < vd)])
        oos = _trimmed(g[g["date"] >= vd])
        t_i, t_o = _tracts(df, ins["acct"]), _tracts(df, oos["acct"])
        out["split_sample"][cd] = split_sample(ins, oos, t_i, t_o)
        out["split_sample"][cd]["valuation_date"] = vd
        out["value_change"][cd] = value_change_test(df, sales, logq_fn, cd, vd)
        # vertical equity, out of sample: PRD/PRB CIs + ratio by proxy decile with CIs
        a, p = oos["fcv_cur"].to_numpy(), oos["adj_price"].to_numpy()
        r = a / p
        proxy = 0.5 * p + 0.5 * a / np.median(r)
        dq = pd.qcut(proxy, 10, labels=False)

        def st(i):
            rr, dd = r[i], dq[i]
            return [np.median(rr[dd == k]) if (dd == k).any() else np.nan for k in range(10)]
        dd = RS.cluster_bootstrap(t_o, st, BOOT, BOOT_SEED)
        lo, hi = RS.ci95(dd)
        out["vertical"][cd] = {
            "valuation_date": vd, "n": int(len(oos)),
            "by_proxy_decile": [{"decile": k + 1, "proxy_lo": float(proxy[dq == k].min()),
                                 "proxy_hi": float(proxy[dq == k].max()),
                                 "median_price": float(np.median(p[dq == k])),
                                 "median_ratio": float(np.median(r[dq == k])), "ci95": [float(lo[k]), float(hi[k])],
                                 "n": int((dq == k).sum())} for k in range(10)],
            "prd": out["split_sample"][cd]["after_valuation"]["prd"],
            "prb": out["split_sample"][cd]["after_valuation"]["prb"],
            "note": ("deciles of IAAO's market-value proxy 0.5*price + 0.5*value/median ratio (App. E.3), sales after "
                     "the valuation date; descriptive")}
    out["method"] = ("all CIs: census-tract cluster bootstrap, %d draws, seed %d, percentile 95%%; ratios as in the "
                     "ratio study (3xIQR trim per sample); 'before' = sales in the 12 months before the valuation date "
                     "(the assessor could use them), 'after' = sales on/after it" % (BOOT, BOOT_SEED))
    return out
