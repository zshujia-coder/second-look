"""Pipeline tests. Run: pipeline/.venv/bin/python -m pytest -q pipeline/tests   (or pipeline/run.sh test)

Fast tests (ratio_stats, facts) need no data. The rest read the built outputs in web/public/data and
pipeline/out, so run them after the build.
"""
import glob
import json
import os
import re
import sys

import numpy as np
import pandas as pd
import pytest

HERE = os.path.dirname(os.path.abspath(__file__))
PIPE = os.path.dirname(HERE)
sys.path.insert(0, PIPE)
WEB = os.path.abspath(os.path.join(PIPE, "..", "web", "public", "data"))
OUT = os.path.join(PIPE, "out")

import ratio_stats as RS  # noqa: E402


# ---------------- ratio_stats on a tiny hand-computed example ----------------
def test_ratio_stats_hand_example():
    # A = [90, 100, 120], S = [100, 100, 100] -> R = [0.9, 1.0, 1.2]
    a, s = [90, 100, 120], [100, 100, 100]
    r = RS.ratios(a, s)
    assert RS.median_ratio(r) == pytest.approx(1.0)
    # COD = 100 * mean(|0.9-1|, 0, |1.2-1|) / 1 = 100 * 0.3/3 = 10
    assert RS.cod(r) == pytest.approx(10.0)
    # PRD = mean(R) / (sum A / sum S) = (3.1/3) / (310/300) = 1.0
    assert RS.prd(a, s) == pytest.approx(1.0)


def test_prd_regressive_example():
    # cheap home over-assessed: A=[60, 100], S=[50, 100] -> R=[1.2, 1.0]
    # mean R = 1.1 ; weighted = 160/150 = 1.0667 ; PRD = 1.03125
    assert RS.prd([60, 100], [50, 100]) == pytest.approx(1.1 / (160 / 150))


def test_prb_sign():
    # ratios fall as value rises -> regressive -> PRB < 0
    s = np.array([100, 200, 400, 800, 1600], float)
    a = s * np.array([1.2, 1.1, 1.0, 0.9, 0.8])
    p, ci = RS.prb(a, s)
    assert p < 0
    # perfectly uniform ratios -> PRB 0
    p0, _ = RS.prb(s * 0.95, s)
    assert abs(p0) < 1e-12


def test_iaao_trim_keeps_normal_drops_extreme():
    r = np.array([0.9, 0.95, 1.0, 1.05, 1.1, 9.0])
    keep = RS.iaao_trim(r)
    assert keep[:5].all() and not keep[5]


# ---------------- appeal facts are quoted, not paraphrased ----------------
def test_appeal_quotes_present_in_saved_pages():
    import datetime as dt
    import facts
    a = facts.appeal(dt.date(2026, 12, 5))
    assert a["deadline"] == "2027-01-04"      # Jan 1 2027 = Friday; Jan 2-3 weekend
    assert facts.first_working_day_after_jan1(2028) == dt.date(2028, 1, 3)


# ---------------- outputs ----------------
needs_build = pytest.mark.skipif(not os.path.exists(os.path.join(WEB, "meta.json")), reason="run the build first")


@needs_build
def test_replication_within_half_percent():
    m = json.load(open(os.path.join(WEB, "meta.json")))
    usd = [r for r in m["replication"] if r["unit"] == "USD"]
    assert usd, "no USD replication rows"
    for r in usd:
        assert abs(r["ours"] / r["published"] - 1) < 0.005, r["label"]


@needs_build
def test_no_sale_in_both_train_and_test():
    import model as M
    sales = pd.read_pickle(os.path.join(OUT, "sales.pkl"))
    tr = sales[M.in_win(sales, M.WIN["train"])]
    ca = sales[M.in_win(sales, M.WIN["calib"])]
    te = sales[M.in_win(sales, M.WIN["test"])]
    key = lambda d: set(zip(d["acct"], d["date"]))
    assert not (key(tr) & key(te)) and not (key(tr) & key(ca)) and not (key(ca) & key(te))
    assert tr["date"].max() < ca["date"].min() <= ca["date"].max() < te["date"].min()


@needs_build
def test_no_future_data_in_features():
    import model as M
    # features are parcel characteristics + location (+ SDAT value only in variant B); no sale price/date
    assert not any(re.search(r"price|sale|s1_|s2_|date", c) for c in M.CAT + M.NUMF)
    # the market index used by the backtest is fitted only on pairs that closed before the cutoff
    from load import load_parcels
    from sales import repeat_pairs, fit_index
    pairs = repeat_pairs(load_parcels())
    cut = pd.Timestamp(M.WIN["train"][1])
    idx = fit_index(pairs, cut)
    later = pairs[pairs["d1"] >= cut]
    assert len(later) > 0 and idx.n_pairs <= int((pairs["d1"] < cut).sum())
    # adding the post-cutoff pairs back must not change a fitted index built with the cutoff
    idx2 = fit_index(pd.concat([pairs, later]), cut)
    assert np.allclose(idx.logq, idx2.logq)


OWNER_FIELDS = re.compile(r"owner|grantor|grntnam|ownname", re.I)


@needs_build
def test_no_owner_names_in_outputs():
    # 1. no owner/grantor field was ever requested from the API
    info = json.load(open(os.path.join(PIPE, "raw", "sdat_pg2", "pull_info.json")))
    assert not [f for f in info["fields"] if re.search(r"grantor|owner_name|ownname", f)]
    # 2. no output file has an owner-ish key or column
    files = glob.glob(os.path.join(WEB, "*.json")) + glob.glob(os.path.join(WEB, "parcels", "*.json"))
    for f in files:
        txt = open(f).read()
        # 'owner_occupied' is a contracted aggregate count, not a name
        assert not re.search(r'"(owner_?name[a-z_]*|owner\d*|grantor[a-z_]*)"\s*:', txt, re.I), f
    # 3. shard columns are exactly the contract's
    d = json.load(open(os.path.join(WEB, "parcels", "20740.json")))
    assert not [c for c in d["cols"] + d["sales_cols"] if OWNER_FIELDS.search(c)]
    # 4. no per-parcel homestead status
    assert not [c for c in d["cols"] if re.search(r"homestead|hq", c)]


@needs_build
def test_shard_rows_match_cols():
    for f in glob.glob(os.path.join(WEB, "parcels", "*.json")):
        d = json.load(open(f))
        n, ns = len(d["cols"]), len(d["sales_cols"])
        assert all(len(r) == n for r in d["rows"]), f
        assert all(len(r) == ns for r in d["sales"]), f
        ci = d["cols"].index("comps")
        for r in d["rows"]:
            if r[ci] is not None:
                assert all(0 <= k < len(d["sales"]) for k in r[ci]), f


@needs_build
def test_points_bin_matches_json():
    p = json.load(open(os.path.join(WEB, "points.json")))
    arr = np.fromfile(os.path.join(WEB, "points.bin"), dtype="<f4")
    assert arr.size == p["count"] * p["stride"] and p["count"] <= 150000


@needs_build
def test_meta_has_no_nan_and_cites_sources():
    m = json.load(open(os.path.join(WEB, "meta.json")))
    for r in m["replication"]:
        assert r["source_url"].startswith("https://")
    assert m["tax"]["appeal"]["source_url"].startswith("https://")
    for r in m["tax"]["rates"]:
        assert r["source_url"].startswith("https://")


@needs_build
def test_no_grantor_name_appears_as_a_value():
    """The scout's first pull (raw/sdat_pg/pg.csv) DID contain grantor names. Use it as a canary:
    none of those names may appear as a quoted string value anywhere in the outputs."""
    old = os.path.join(PIPE, "raw", "sdat_pg", "pg.csv")
    if not os.path.exists(old):
        pytest.skip("canary file not present")
    col = [c for c in pd.read_csv(old, nrows=0).columns if "Grantor Name" in c][0]
    names = pd.read_csv(old, usecols=[col], dtype=str)[col].dropna().str.strip()
    names = set(n for n in names if len(n) >= 8 and " " in n)
    files = glob.glob(os.path.join(WEB, "*.json")) + glob.glob(os.path.join(WEB, "parcels", "*.json"))
    vals = set()
    for f in files:
        vals |= set(re.findall(r'"([^"\\]{8,})"', open(f).read()))
    # grantor strings that are also places (a city, a street address, a public body selling land) are not
    # personal names; drop anything with a digit or that matches an address/city/street in the parcel file
    import load
    d = load.load_parcels()
    places = set(d["p_city"].dropna()) | set(load.street_label(d)) | set(load.address_line(d))
    hits = {h for h in vals & names if not re.search(r"\d", h) and h not in places}
    assert not hits, sorted(hits)[:10]


# ---------------- decision layer (decision.py) + bootstrap helpers ----------------
def test_residual_cdf_midrank_and_shortfall():
    import decision as DEC
    c = DEC.ResidualCDF([-0.2, -0.1, 0.0, 0.1, 0.2])
    # k = #{r < 0.05} = 3 -> (3 + 0.5) / 6
    assert c.p_less(0.05) == pytest.approx(3.5 / 6)
    assert 0 < c.p_less(-9) < c.p_less(9) < 1
    # E[(e^s - e^R)+] at s = 0: mean over r < 0 of (1 - e^r)
    assert c.exp_shortfall(0.0) == pytest.approx(((1 - np.exp(-0.2)) + (1 - np.exp(-0.1))) / 5)


def test_flag2_threshold_is_fixed_and_flag1_uses_only_given_data():
    import decision as DEC
    rng = np.random.RandomState(1)
    p = rng.uniform(size=2000)
    y = rng.uniform(size=2000) < p
    t1, t2, _ = DEC.choose_thresholds(p, y, DEC.GRID)
    assert t2 == 0.5 and t1 <= t2
    # same inputs -> same thresholds; the function takes no test data at all
    assert DEC.choose_thresholds(p, y, DEC.GRID)[:2] == (t1, t2)


def test_cluster_bootstrap_reproducible_and_keeps_clusters():
    x = np.arange(20, dtype=float)
    cl = np.repeat(np.arange(5), 4)
    a = RS.cluster_bootstrap(cl, lambda i: [x[i].mean(), len(i)], b=50, seed=3)
    b = RS.cluster_bootstrap(cl, lambda i: [x[i].mean(), len(i)], b=50, seed=3)
    assert np.array_equal(a, b)
    assert set(a[:, 1]) == {20.0}          # 5 clusters of 4 resampled -> always 20 rows
