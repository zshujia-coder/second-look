"""Export the exact ratio-study samples (UNTRIMMED) to plain CSV so an independent
implementation (the Codex cross-check, docs/OPENAI_RUNBOOK.md) can recompute
median ratio, COD, PRD and PRB from scratch and compare with meta.json.

Writes verify/ratio_sample_in.csv and verify/ratio_sample_oos.csv with columns:
  assessed            SDAT current-cycle full cash value (A_i)
  sale_price          recorded consideration
  sale_price_adj      sale price moved to the valuation date by the repeat-sales index (S_i used in the study)
  sale_date
No account numbers, addresses or names are written.
Run after export.py:  .venv/bin/python -I export_verify.py
"""
import os
import sys

import numpy as np
import pandas as pd

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import analysis as AN  # noqa: E402
from load import load_parcels  # noqa: E402
from sales import Index  # noqa: E402

OUTD = os.path.join(HERE, "out")
VDIR = os.path.join(os.path.dirname(HERE), "verify")


def main():
    df = load_parcels()
    sales = pd.read_pickle(os.path.join(OUTD, "sales.pkl"))
    idx = Index(np.load(os.path.join(OUTD, "index_logq.npy")), 0, None)
    s = AN.time_adjusted_ratio_frame(df, sales, idx.log_at)
    g2 = s[s["cur_date"] == AN.G2]
    parts = {
        "in": g2[(g2["date"] >= "2025-01-01") & (g2["date"] < "2026-01-01")],
        "oos": g2[g2["date"] >= "2026-01-01"],
    }
    os.makedirs(VDIR, exist_ok=True)
    for name, p in parts.items():
        out = pd.DataFrame({
            "assessed": p["fcv_cur"].to_numpy(),
            "sale_price": p["price"].to_numpy(),
            "sale_price_adj": p["adj_price"].round(2).to_numpy(),
            "sale_date": pd.to_datetime(p["date"]).dt.date.astype(str).to_numpy(),
        })
        path = os.path.join(VDIR, f"ratio_sample_{name}.csv")
        out.to_csv(path, index=False)
        print(path, len(out))


if __name__ == "__main__":
    main()
