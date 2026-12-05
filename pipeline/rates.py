"""Tax rates and homestead caps for Prince George's County, tax year 2026-2027 (FY2027),
parsed from SDAT's published table (raw/sdat_rates/sdat_rates_2027.pdf, text in .txt).

Source: SDAT, "2026-2027 Tax Rates & Homestead Credit Caps" (July 2026, rev. 0926-A)
https://dat.maryland.gov/SiteAssets/Pages/Tax-Rates/Tax%20Rates%202026-2027%20-%20Tax%20Table%20%26%20Homestead%20Credit%20Caps_July%202026_0926-A.pdf

Each table row is: jurisdiction, local homestead credit cap %, then real property rates per $100
(municipal, county, state), personal property (3), utility (3). We keep the real property rates.

The SDAT table does not list Prince George's County special-area rates (M-NCPPC, stormwater, etc.).
DLS publishes them as "County Special Rate" for FY2026 (raw/dls_rates/2026CountyMunicipalPropTaxRate.pdf,
https://dls.maryland.gov/pubs/prod/NoPblTabPDF/2026CountyMunicipalPropTaxRate.pdf). We report them
separately, with their FY2026 vintage, and do NOT add them to our tax estimate (so the estimate is a
lower bound of the real-property tax effect).
"""
import os
import re

HERE = os.path.dirname(os.path.abspath(__file__))
SDAT_TXT = os.path.join(HERE, "raw", "sdat_rates", "sdat_rates_2027.txt")
DLS_TXT = os.path.join(HERE, "raw", "dls_rates", "2026CountyMunicipalPropTaxRate.txt")
SDAT_URL = ("https://dat.maryland.gov/SiteAssets/Pages/Tax-Rates/Tax%20Rates%202026-2027%20-%20"
            "Tax%20Table%20%26%20Homestead%20Credit%20Caps_July%202026_0926-A.pdf")
DLS_URL = "https://dls.maryland.gov/pubs/prod/NoPblTabPDF/2026CountyMunicipalPropTaxRate.pdf"

NUM = re.compile(r"^-?\d+\.\d{4}$")
CAP = re.compile(r"^(\d+%|N/A)$")


def parse_sdat(path=SDAT_TXT):
    lines = [l.strip() for l in open(path, encoding="utf-8") if l.strip()]
    rows = []
    i = 0
    while i < len(lines) - 10:
        if not NUM.match(lines[i]) and not CAP.match(lines[i]) and CAP.match(lines[i + 1]) \
                and all(NUM.match(x) for x in lines[i + 2:i + 11]):
            nums = [float(x) for x in lines[i + 2:i + 11]]
            rows.append({"name": lines[i], "cap": lines[i + 1],
                         "muni": nums[0], "county": nums[1], "state": nums[2]})
            i += 11
        else:
            i += 1
    # Prince George's block: from the county row up to the next "... County" row
    start = next(k for k, r in enumerate(rows) if r["name"].startswith("Prince George"))
    end = next(k for k in range(start + 1, len(rows)) if rows[k]["name"].endswith("County"))
    return rows[start:end]


def residential_rate_for_town(pg_rows):
    """town name (as in SDAT 'Town Code', minus the 'PRIN ' prefix) -> the residential row."""
    county = pg_rows[0]
    by = {}
    for r in pg_rows[1:]:
        base = r["name"].split(" - ")[0].strip()
        kind = r["name"].split(" - ")[1].strip() if " - " in r["name"] else ""
        # prefer the plain row, then 'Non Commercial', then 'Residential'
        rank = {"": 0, "Non Commercial": 1, "Residential": 2}.get(kind)
        if rank is None:
            continue
        if base not in by or rank < by[base][0]:
            by[base] = (rank, r)
    out = {k: v[1] for k, v in by.items()}
    out["Mount Rainier"] = out.get("Mount Rainier") or out.get("Mt. Rainier")
    return county, out


def parse_dls_special(path=DLS_TXT):
    """FY2026 'County Special Rate' for unincorporated PG and each municipality."""
    lines = [l.strip() for l in open(path, encoding="utf-8") if l.strip()]
    i = lines.index("Prince George's")
    out = {}
    j = i + 1
    nums = lambda s: re.match(r"^\$?\d+\.\d{4}$", s) or s == "-"
    # first block: county line "966,629 $1.0000 $0.3740 $1.3740"
    while j < len(lines) and not lines[j].startswith("Queen Anne"):
        name = lines[j]
        if name in ("Prince George's",) or name.startswith("---") or name in (
                "Population", "County", "Municipal", "Total", "Jurisdiction", "July 2024", "Rate", "Special Rate"):
            j += 1
            continue
        if re.match(r"^[\d,]+$", lines[j + 1] if j + 1 < len(lines) else ""):
            vals = []
            k = j + 2
            while k < len(lines) and nums(lines[k]) and len(vals) < 4:
                vals.append(lines[k].replace("$", ""))
                k += 1
            if len(vals) == 4:
                out[name] = {"county": float(vals[0]), "muni": float(vals[1]),
                             "special": None if vals[2] == "-" else float(vals[2]), "total": float(vals[3])}
            elif len(vals) == 3:  # unincorporated: county, special, total
                out[name] = {"county": float(vals[0]), "muni": 0.0, "special": float(vals[1]), "total": float(vals[2])}
            j = k
        else:
            j += 1
    return out


def build():
    pg = parse_sdat()
    county, towns = residential_rate_for_town(pg)
    special = parse_dls_special()
    return {"county_row": county, "towns": towns, "special_fy2026": special}


if __name__ == "__main__":
    import json
    b = build()
    print(json.dumps(b["county_row"]))
    for k, v in sorted(b["towns"].items()):
        print(k, v)
    print(json.dumps(b["special_fy2026"], indent=0)[:2000])
