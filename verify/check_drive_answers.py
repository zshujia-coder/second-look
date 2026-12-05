"""Compare what ChatGPT's Google Drive plugin read from the official PDFs with what our
pipeline parsed from the same PDFs (web/public/data/meta.json). Prints a match table.

  1. Run the Drive prompt in docs/OPENAI_RUNBOOK.md (Task 1).
  2. Copy the plugin's numbers into verify/drive_answers.json (template below, fill the nulls).
  3. python3 verify/check_drive_answers.py

Template for verify/drive_answers.json:
{
  "res_base_usd": null,          # PG residential full cash value, base (Table R-1)
  "res_new_usd": null,           # PG residential full cash value, new (Table R-1)
  "res_pct": null,               # PG residential % change (Table R-1)
  "county_rate_per_100": null,   # Prince George's County rate, 2026-27
  "state_rate_per_100": null,    # State of Maryland rate, 2026-27
  "petition_deadline_rule": null # the sentence about when a Petition for Review must be filed
}
"""
import json
import os
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
meta = json.load(open(os.path.join(ROOT, "web", "public", "data", "meta.json")))
path = os.path.join(ROOT, "verify", "drive_answers.json")
if not os.path.exists(path):
    sys.exit("Fill verify/drive_answers.json first (template in this file's docstring).")
ans = json.load(open(path))

rep = {r["label"]: r for r in meta["replication"]}
pub = lambda key: next(r["published"] for k, r in rep.items() if key in k)  # noqa: E731
rates = {r["name"]: r["rate_per_100"] for r in meta["tax"]["rates"]}
county = next(v for k, v in rates.items() if k.startswith("Prince George"))
state = rates["State of Maryland"]

rows = [
    ("PG residential value, base", ans.get("res_base_usd"), pub("(base)"), 0.0005),
    ("PG residential value, new", ans.get("res_new_usd"), pub("(new)"), 0.0005),
    ("PG residential % change", ans.get("res_pct"), pub("value change"), 0.0005),
    ("PG County rate per $100", ans.get("county_rate_per_100"), county, 0.0),
    ("State rate per $100", ans.get("state_rate_per_100"), state, 0.0),
]
ok_all = True
print(f"{'item':32} {'ChatGPT + Drive':>18} {'our pipeline':>18}  match")
for name, got, want, tol in rows:
    ok = got is not None and abs(float(got) - float(want)) <= tol * max(1.0, abs(float(want)))
    ok_all &= ok
    print(f"{name:32} {str(got):>18} {str(want):>18}  {'YES' if ok else 'NO'}")

rule = (ans.get("petition_deadline_rule") or "").lower()
has_rule = "first" in rule and "january 1" in rule
ok_all &= has_rule
print(f"{'Petition deadline rule':32} {'(quoted)':>18} {meta['tax']['appeal']['deadline']:>18}  "
      f"{'YES' if has_rule else 'NO'}  -> first working day after Jan 1 = {meta['tax']['appeal']['deadline']}")
print("\nALL MATCH" if ok_all else "\nMISMATCH: read the source page and find out which side is wrong before shipping")
sys.exit(0 if ok_all else 1)
