"""Write meta.json and zips.json from the model run (out/) plus replication, ratio study,
homestead aggregates, rates and appeal rules. Run after export.py.
"""
import datetime as dt
import json
import os
import sys

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import analysis as AN  # noqa: E402
import facts as FA  # noqa: E402
import rates as RT  # noqa: E402
from export import WEB, write_json  # noqa: E402
from load import RES_LU, load_parcels  # noqa: E402
from sales import Index  # noqa: E402

OUTD = os.path.join(HERE, "out")


def r6(x):
    if isinstance(x, float):
        return round(x, 6)
    if isinstance(x, dict):
        return {k: r6(v) for k, v in x.items()}
    if isinstance(x, list):
        return [r6(v) for v in x]
    return x


def main(today=None):
    today = today or dt.date.today()
    df = load_parcels()
    pinfo = json.load(open(os.path.join(HERE, "raw", "sdat_pg2", "pull_info.json")))
    res = json.load(open(os.path.join(OUTD, "model_results.json")))
    parcels = pd.read_pickle(os.path.join(OUTD, "parcels.pkl"))
    sales = pd.read_pickle(os.path.join(OUTD, "sales.pkl"))
    idx = Index(np.load(os.path.join(OUTD, "index_logq.npy")), 0, None)
    rt = RT.build()

    rep_rows, rep_def = AN.replicate(df)
    ratio = AN.ratio_study(df, sales, idx.log_at)
    home = AN.homestead(df)

    bt = res["backtest"]
    fl = res["flag"]["A"]
    t1 = fl["worth_a_look"]["calib"]["threshold_ratio"]
    t2 = fl["likely_over"]["calib"]["threshold_ratio"]
    lv2 = fl["likely_over"]["test"]
    lv1 = fl["worth_a_look"]["test"]

    g = parcels
    counts = df["cur_date"].value_counts().to_dict()
    pr_n = int(counts.get("2025.01", 0) + counts.get("2026.01", 0))
    notice_n = int(counts.get("2024.01", 0))
    appeal = FA.appeal(today, {"pr": format(pr_n, ","), "notice": format(notice_n, ",")})
    assert not (df["cur_date"] == "%d.01" % (today.year + 1)).any()

    county = rt["county_row"]
    rates = [{"name": "Prince George's County (unincorporated)", "rate_per_100": county["county"],
              "homestead_cap_pct": county["cap"], "source_url": RT.SDAT_URL, "tax_year": "2026-2027"},
             {"name": "State of Maryland", "rate_per_100": county["state"], "source_url": RT.SDAT_URL,
              "tax_year": "2026-2027"}]
    for n, r in sorted(rt["towns"].items()):
        rates.append({"name": n, "rate_per_100": r["muni"], "county_rate_in_town": r["county"],
                      "homestead_cap_pct": r["cap"], "table_row": r["name"], "source_url": RT.SDAT_URL,
                      "tax_year": "2026-2027"})
    sp = rt["special_fy2026"].get("Non-Incorporated", {})
    meta = {
        "generated_at": dt.datetime.now().astimezone().isoformat(timespec="seconds"),
        "vintage": "SDAT open data (Maryland Open Data w3eb-4mzd) pulled %s; dataset rows updated 2026-12-04" %
                   pinfo["pulled_at"][:10],
        "replication": rep_rows,
        "replication_definition": rep_def,
        "backtest": {
            "train": bt["train"], "calibration": bt["calib"], "test": bt["test"],
            "baseline": {"name": bt["baseline"]["name"], "mdae_log": bt["baseline"]["mdae_log"],
                         "mae_log": bt["baseline"]["mae_log"], "within10": bt["baseline"]["within10"],
                         "within20": bt["baseline"]["within20"]},
            "model": {"name": bt["model"]["name"], "mdae_log": bt["model"]["mdae_log"], "mae_log": bt["model"]["mae_log"],
                      "within10": bt["model"]["within10"], "within20": bt["model"]["within20"]},
            "model_with_sdat_feature": {k: bt["model_B"][k] for k in ("name", "mdae_log", "mae_log", "within10", "within20")},
            "flag": {
                "rule": ("flag 2 'likely over-assessed' if SDAT value / model value > %.3f; flag 1 'worth a look' if "
                         "> %.3f; else 0 (both at the parcel's valuation date). Thresholds = the smallest cut-offs whose "
                         "precision on the 2025-H2 calibration sales reached 75%% (flag 2) and 60%% (flag 1); the 2026 "
                         "test sales were not used to choose them. Truth ('over-assessed') = SDAT value above the sale "
                         "price moved to the valuation date by the repeat-sales index; 'precision_material_10pct' uses "
                         "SDAT value > 110%% of that price." % (t2, t1)),
                "truth": "SDAT full cash value > arm's-length sale price, time-adjusted to the valuation date",
                "threshold_flag1": t1, "threshold_flag2": t2,
                "precision": lv2["precision"], "recall": lv2["recall"], "base_rate": lv2["base_rate"],
                "n_flagged": lv2["n_flagged"],
                "levels": {"flag2": lv2, "flag1_or_higher": lv1},
                "with_sdat_feature_variant": res["flag"]["B"],
            },
            "interval": {"method": "split conformal (|log error|, calibration window)", "nominal": 0.8,
                         "empirical_coverage": bt["interval"]["empirical_coverage"], "q_log": bt["interval"]["q_log"]},
            "spatial_block": res["spatial_block"],
            "test_parcels_also_sold_in_train": bt["test_parcels_also_sold_in_train"],
            "model_excluding_those": bt["model_excluding_those"],
            "production": res["production"],
            "index": {"method": res["index"]["method"], "n_pairs": res["index"]["n_pairs"],
                      "last_quarters": res["index"]["quarters"][-12:]},
        },
        "ratio_study": {
            "in_sample": ratio["in_sample"], "out_of_sample": ratio["out_of_sample"],
            "out_of_sample_raw": ratio["out_of_sample_raw"],
            "iaao_targets": ratio["iaao_targets"], "by_decile": ratio["by_decile"],
            "by_decile_note": ratio["by_decile_note"], "by_decile_proxy": ratio["by_decile_proxy"],
            "by_group_out_of_sample": ratio["by_group_out_of_sample"], "method": ratio["method"],
        },
        "homestead": dict(home, code_meanings=AN.inferred_meanings(home["code_profile"]), codes_verified=False,
                          verification_note=AN.VERIFY_NOTE),
        "tax": {
            "rates": rates,
            "homestead_cap_pct": float(county["cap"].rstrip("%")),
            "homestead_cap_source_url": RT.SDAT_URL,
            "special_rates_fy2026": {"unincorporated_per_100": sp.get("special"), "source_url": RT.DLS_URL,
                                     "note": "PG special-area rates (DLS 'County Special Rate', FY2026). Not in "
                                             "est_excess_tax_yr."},
            "est_excess_tax_assumptions": ("est_excess_tax_yr = est_excess_value x (county + state + municipal "
                                           "real-property rate, FY2027 SDAT table) / 100, at full phase-in, before "
                                           "any homestead credit, and without PG special-area rates. A home whose "
                                           "taxable value is held down by the homestead cap may save less this year."),
            "appeal": appeal,
        },
        "comps": {"time_adjusted_to": "2026-01-01", "window_months": 24, "max_km": 1.5,
                  "rule": "5 nearest arm's-length sales ranked by distance, size, age, recency and use; own sale excluded"},
        "sdat_link": {"works_anonymously": False,
                      "note": ("SDAT deep links (viewdetails.aspx?...AccountNumber=) now show a login page to "
                               "visitors who are not signed in (tested 2026-12-05). Anyone can search without an "
                               "account at the Real Property Search page."),
                      "search_url": "https://sdat.dat.maryland.gov/RealProperty/Pages/default.aspx",
                      "how_to_search": "County: PRINCE GEORGE'S COUNTY, Search Method: PROPERTY ACCOUNT IDENTIFIER, "
                                       "District = digits 3-4 of acct, Account Number = last 7 digits"},
        "equity": None,
        "sources": [
            {"name": "SDAT Real Property Assessments, Prince George's County (owner names hidden)",
             "url": "https://opendata.maryland.gov/resource/w3eb-4mzd.csv", "license": "Public Domain"},
            {"name": "SDAT 2026 Group 2 reassessment press release and tables", "url": AN.PRESS_URL, "license": "public record"},
            {"name": "SDAT 2026-2027 Tax Rates & Homestead Credit Caps", "url": RT.SDAT_URL, "license": "public record"},
            {"name": "DLS County and Municipal Real Property Tax Rates, FY2026", "url": RT.DLS_URL, "license": "public record"},
            {"name": "DLS Homestead Property Tax Credit, FY2026", "url": AN.DLS_H_URL, "license": "public record"},
            {"name": "SDAT Assessment Appeal Process", "url": FA.APPEAL_URL, "license": "public record"},
            {"name": "SDAT Petition for Review form (0726-A)", "url": FA.PETITION_URL, "license": "public record"},
            {"name": "IAAO Standard on Ratio Studies (2026)", "url": "https://www.iaao.org/wp-content/uploads/Standard_on_Ratio_Studies.pdf",
             "license": "cited, not redistributed"},
        ],
        "limitations": [
            "The model is not an appraisal. It estimates a typical market value from public parcel records; it has never seen inside the house.",
            "Accuracy is measured only on homes that sold. Homes that rarely sell (very large lots, unusual houses, some condos) may be estimated worse than the backtest shows.",
            "Values are compared at each parcel's own SDAT valuation date (Jan 1 2024, 2025 or 2026); prices are moved between dates with a county-wide repeat-sales index, which ignores neighbourhood-level market swings.",
            "Appeal outcomes are not observed: the open data has 'Appeal Board Date' on only a few hundred parcels, so we cannot say how often a flag wins an appeal.",
            "The 80% interval is calibrated on recent sales; its measured coverage on the 2026 test sales is reported above, and it can be wider or narrower for unusual homes.",
            "Homestead code meanings are not published in the open-data documentation; see codes_verified.",
            "Parcel characteristics come from today's SDAT record, which may reflect changes made after a sale.",
            "The new Group 3 values (January 1, 2027) are not in the open data yet; for those homes we compare against the January 1, 2024 value.",
            "Tax estimates exclude PG special-area rates and the homestead cap; they are an order of magnitude, not a bill.",
        ],
    }
    write_json(os.path.join(WEB, "meta.json"), r6(meta), compact=False)

    # ---------------- zips.json ----------------
    df2 = df.merge(parcels[["acct", "ratio", "flag"]], on="acct", how="left")
    zrows = []
    for z, x in df2[df2["zip5"].str.len() == 5].groupby("zip5"):
        if z == "00000":
            continue
        res_x = x[x["lu"].isin(RES_LU)]
        oo = res_x[res_x["ooi"] == "H"]
        m = res_x[res_x["ratio"].notna()]
        city = x["p_city"].mode()
        zrows.append({
            "zip": z, "city": city.iloc[0] if len(city) else None, "n_parcels": int(len(x)),
            "n_residential": int(len(res_x)),
            "median_assessment": float(res_x["fcv_cur"][res_x["fcv_cur"] > 0].median()) if len(res_x) else None,
            "median_ratio": round(float(m["ratio"].median()), 4) if len(m) else None,
            "pct_flagged": round(float((m["flag"] >= 1).mean()), 4) if len(m) else None,
            "pct_flag2": round(float((m["flag"] >= 2).mean()), 4) if len(m) else None,
            "homestead_gap_share": round(float(oo["hq"].isna().mean()), 4) if len(oo) >= 20 else None,
            "n_owner_occupied": int(len(oo)),
            "lat": round(float(x["lat"].median()), 5) if x["lat"].notna().any() else None,
            "lon": round(float(x["lon"].median()), 5) if x["lon"].notna().any() else None,
        })
    zrows = [{k: (None if isinstance(v, float) and not np.isfinite(v) else v) for k, v in z.items()} for z in zrows]
    write_json(os.path.join(WEB, "zips.json"), zrows, compact=False)
    json.dump({"replication": rep_rows, "ratio": ratio, "homestead": home}, open(os.path.join(OUTD, "analysis.json"), "w"),
              indent=1, default=str)
    print("meta.json + zips.json written")


if __name__ == "__main__":
    main()
