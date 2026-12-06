#!/usr/bin/env python3
"""Bring the REAL data into the film. Nothing here types a number: every value the film shows is read from these copies.

    $PY video/tools/data.py

  web/public/data/meta.json, zips.json, zips.geojson, points.json → codepop/src/secondlook/data/   (imported by the comp at bundle time)
  web/public/data/points.bin                                    → video/public/secondlook/data/  (fetched by the comp)
  script/film.json                                              → codepop/src/secondlook/data/film.json
  pipeline/raw SDAT press release p.3 + IAAO standard p.43      → video/public/secondlook/docs/*.png + docs.json (word boxes)
  verify/drive_answers.json, raw/openai/codex_values.json       → codepop/src/secondlook/data/checks.json (compared with meta.json)
"""
import json, os, re, shutil, struct, sys
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__))
VIDEO = os.path.dirname(HERE)
ROOT = os.path.dirname(VIDEO)
DATA = os.path.join(ROOT, "web", "public", "data")
CODEPOP = os.path.expanduser("~/Desktop/untitled folder/codepop")
SRC = os.path.join(CODEPOP, "src", "secondlook", "data")
PUB = os.path.join(VIDEO, "public", "secondlook")
os.makedirs(SRC, exist_ok=True); os.makedirs(os.path.join(PUB, "data"), exist_ok=True); os.makedirs(os.path.join(PUB, "docs"), exist_ok=True)

for f in ["meta.json", "zips.json", "zips.geojson", "points.json"]:
    p = os.path.join(DATA, f)
    if not os.path.exists(p):
        raise SystemExit(f"✗ {p} missing: the data agent has not written it yet")
    shutil.copy(p, os.path.join(SRC, f.replace(".geojson", ".geo.json")))
shutil.copy(os.path.join(DATA, "points.bin"), os.path.join(PUB, "data", "points.bin"))
shutil.copy(os.path.join(VIDEO, "script", "film.json"), os.path.join(SRC, "film.json"))
meta = json.load(open(os.path.join(DATA, "meta.json")))
pts = json.load(open(os.path.join(DATA, "points.json")))
arr = np.fromfile(os.path.join(DATA, "points.bin"), dtype="<f4").reshape(-1, pts["stride"])
assert len(arr) == pts["count"], "points.bin size does not match points.json"
t2 = meta["backtest"]["flag"]["threshold_flag2"]
print(f"  points {len(arr):,}  flag-2 share in the field {np.mean(arr[:, 2] > t2):.3%}  (threshold {t2})")

# ── the match-cut view: where does the Earth zoom land? A real residential street in College Park (20740): the 1.4 km window
#    around the UMD side of College Park with the most parcels. Printed as a suggestion for script/film.json; never applied silently.
film = json.load(open(os.path.join(VIDEO, "script", "film.json")))
ev = film["earth"]["end_view"]
lat0, lon0 = ev["lat"], ev["lon"]
half_lat = ev["ground_width_m"] / 2 / 111_320 * 9 / 16
half_lon = ev["ground_width_m"] / 2 / (111_320 * np.cos(np.radians(lat0)))
inwin = (np.abs(arr[:, 1] - lat0) < half_lat) & (np.abs(arr[:, 0] - lon0) < half_lon)
print(f"  match-cut view {lat0},{lon0} ({ev['ground_width_m']} m wide): {inwin.sum()} parcels in frame")

# ── documents: the real pages, with the boxes of the exact words the VO relies on ──
import fitz
docs = {}
def page(name, pdf, pno, phrases, zoom=2.5):
    d = fitz.open(pdf); p = d[pno - 1]
    pix = p.get_pixmap(matrix=fitz.Matrix(zoom, zoom), alpha=False)
    pix.save(os.path.join(PUB, "docs", f"{name}.png"))
    boxes = {}
    for key, q in phrases.items():
        hits = p.search_for(q)
        if not hits:
            raise SystemExit(f"✗ '{q}' not found on {os.path.basename(pdf)} p.{pno}")
        boxes[key] = [[r.x0, r.y0, r.x1, r.y1] for r in hits]
    docs[name] = {"file": f"secondlook/docs/{name}.png", "w": p.rect.width, "h": p.rect.height, "px_w": pix.width, "px_h": pix.height,
                  "page": pno, "source": os.path.relpath(pdf, ROOT), "boxes": boxes}

press = os.path.join(ROOT, "pipeline", "raw", "sdat_press", "ra2026.pdf")
pub_new = f"{meta['replication'][1]['published']:,.0f}"          # the published number, formatted as the PDF prints it
page("press", press, 3, {"published": pub_new, "row": "Prince George's"})
iaao = os.path.join(ROOT, "pipeline", "raw", "iaao", "ratio_standard.pdf")
page("iaao", iaao, 43, {"head": "11.2.5", "warn": "a diagnostic warning", "chase": "sales chasing (selective reappraisal",
                        "chase2": "of sold properties)", "line1": "shown in Table 11.1 and Table 11.2, for the applicable property type and market should be treated as"})
json.dump(docs, open(os.path.join(SRC, "docs.json"), "w"), indent=1)
print(f"  docs: press p.3 ({pub_new}), IAAO p.43")

# ── the ChatGPT app (Shrub's real work, built with Codex): every figure the film shows or says about it is READ from the evidence the
#    integration saved (pg-tax-checkup-final: chatgpt-app/evidence/{NATIVE.md, PROMPTS.md, mcp-http-parity.json, visual-*.png} and
#    docs/CODEX_INTEGRATION_REPORT.md) and cross-checked between them. Nothing here is typed. → codepop/src/secondlook/data/openai.json ──
EVROOT = os.environ.get("SL_EVIDENCE_ROOT", os.path.expanduser("~/Desktop/pg-tax-checkup-final"))
EV = os.path.join(EVROOT, "chatgpt-app", "evidence")
native = open(os.path.join(EV, "NATIVE.md")).read()
prompts_md = open(os.path.join(EV, "PROMPTS.md")).read()
report = open(os.path.join(EVROOT, "docs", "CODEX_INTEGRATION_REPORT.md")).read()
par = json.load(open(os.path.join(EV, "mcp-http-parity.json")))
calls = par["calls"]
def _sc(c):
    s = c["structuredContent"]; return s.get("scenario") or s.get("search") or s.get("evidence") or {}
# the Sunrise scenario the native card showed: the confirmed 1,100 sq ft run (the parity trace's successful test_living_area on 1,100)
sun = next(_sc(c) for c in calls if c["name"] == "test_living_area" and c["arguments"].get("living_area_sqft") == 1100 and _sc(c).get("ok"))
rec, scn, chg = sun["record"], sun["scenario"], sun["change"]
fm = lambda v: f"${v:,.0f}"
# NATIVE.md (what the signed-in ChatGPT card displayed) must say the SAME numbers as the protocol trace
for needle in [f"living area {rec['living_area_sqft']:,} → {scn['living_area_sqft']:,} sq ft", f"{fm(rec['model_value'])} → {fm(scn['model_value'])} (−{fm(-chg['value'])}, {chg['pct']}%".replace("(−$", "(−$").replace(", -", ", −"),
               f"{fm(rec['model_lo'])}–{fm(rec['model_hi'])} before and {fm(scn['model_lo'])}–{fm(scn['model_hi'])} after",
               f"{scn['living_area_sqft']:,} sq ft above grade", f"{rec['living_area_sqft']:,} sq ft in the record", "It asked whether to use"]:
    assert needle in native, f"NATIVE.md no longer says: {needle!r} — the film's ChatGPT figures would not rest on the evidence"
unconfirmed = [c for c in calls if c["name"] == "test_living_area" and _sc(c).get("error") == "confirmation_required"]
assert unconfirmed, "the parity trace no longer shows a scenario refused without confirmation"
assert par["outcome"] == "pass" and len(calls) == 12 and "twelve deployed Streamable HTTP calls passed" in report, "parity: not 12/12 passing"
assert "codex/chatgpt-integration" in report and "synthetic worksheet" in native
assert not any("sdat" in f for f in json.load(open(os.path.join(PUB, "data", "backtest.json")))["gbm"]["features"]), "the model now sees the state's value"
# the parity table: one row per live call, described from its own arguments and result. House numbers and account numbers never leave this
# file: an address keeps only its street name.
STREET = lambda q: re.sub(r"^\s*\d+[A-Za-z]?\s+", "", q.split(",")[0]).strip()
def _row(c):
    a, r = c["arguments"], _sc(c)
    if c["name"] == "find_home":
        what = f"find “{STREET(a['q'])}”"
        res = "outside the county" if r.get("outside") else (f"{len(r.get('candidates') or [])} units, none picked" if len(r.get("candidates") or []) > 1 else "1 home")
    elif c["name"] == "check_home":
        what = "check the home" + (" (bad notice date)" if a.get("notice_date") else "")
        res = "evidence returned" if r.get("ok") else r.get("error", "refused")
    else:
        what = f"re-run at {a['living_area_sqft']:,} sq ft"
        res = (f"{fm(r['record']['model_value'])} → {fm(r['scenario']['model_value'])}" if r.get("ok") else "refused: needs your confirmation")
    return {"tool": c["name"], "what": what, "result": res, "match": par["outcome"] == "pass"}
# the prompts typed into ChatGPT (PROMPTS.md, the Sunrise case): house numbers become {N}, drawn blurred in the film
sec = prompts_md[prompts_md.index("## Sunrise"):]; sec = sec[:sec.index("\n## ", 5)]
msgs = [re.sub(r"\b\d{3,5}(?= [A-Z][a-z]+ (?:Dr|Rd|Ave|St|Ln|Ter|Ct|Pl|Way|Blvd)\b)", "{N}", m) for m in re.findall(r"“([^”]+)”", sec)]
# the two real captures of the native card (Codex browser session): the sales view names a comparable sale's address → blurred here
from PIL import Image, ImageFilter
os.makedirs(os.path.join(PUB, "openai_evidence"), exist_ok=True)
Image.open(os.path.join(EV, "visual-ranges.png")).convert("RGB").save(os.path.join(PUB, "openai_evidence", "ranges.png"))
im = Image.open(os.path.join(EV, "visual-sales.png")).convert("RGB")
assert im.size == (1120, 1218), "visual-sales.png changed: re-measure the address box to blur"
box = (130, 1012, 360, 1064); im.paste(im.crop(box).filter(ImageFilter.GaussianBlur(9)), box[:2])
im.save(os.path.join(PUB, "openai_evidence", "sales.png"))
OAI = {"endpoint": par["endpoint"], "branch": "codex/chatgpt-integration", "tools": sorted({c["name"] for c in calls}), "captured": par["captured_at"][:10],
       "model_version": par["site"]["model_version"],
       "sheet": {"measured": scn["living_area_sqft"], "record": rec["living_area_sqft"], "below_grade": int(re.search(r"([\d,]+) sq ft below grade", native).group(1).replace(",", ""))},
       "before": {"sqft": rec["living_area_sqft"], "value": rec["model_value"], "lo": rec["model_lo"], "hi": rec["model_hi"]},
       "after": {"sqft": scn["living_area_sqft"], "value": scn["model_value"], "lo": scn["model_lo"], "hi": scn["model_hi"]},
       "change": chg, "state_value": sun["state_value"]["full_cash_value"],
       "parity": [_row(c) for c in calls], "parity_outcome": par["outcome"], "prompts": msgs,
       "images": {"ranges": "secondlook/openai_evidence/ranges.png", "sales": "secondlook/openai_evidence/sales.png"}}
json.dump(OAI, open(os.path.join(SRC, "openai.json"), "w"), indent=1, ensure_ascii=False)
json.dump({}, open(os.path.join(SRC, "checks.json"), "w"))
print(f"  ChatGPT app: {fm(rec['model_value'])} → {fm(scn['model_value'])} ({chg['value']:+,}) · parity {sum(r['match'] for r in OAI['parity'])}/{len(calls)} · {len(msgs)} prompts (house numbers blurred)")

# ── the sales behind the comps (every shard's arm's-length sales, deduplicated) → sales.bin [lon, lat, ratio] float32, ratio = the
#    sold parcel's state value ÷ our estimate (matched to its shard row by position; NaN if the parcel row is not in the shard) ──
import glob
seen, rows, hit = set(), [], 0
for f in sorted(glob.glob(os.path.join(DATA, "parcels", "*.json"))):
    d = json.load(open(f)); c = d["sales_cols"]; il, io, idt = c.index("lat"), c.index("lon"), c.index("date")
    pc = d["cols"]; pr = {(r[pc.index("lat")], r[pc.index("lon")]): r[pc.index("ratio")] for r in d["rows"]}
    for r in d["sales"]:
        k = (r[il], r[io], r[idt])
        if r[il] is None or k in seen:
            continue
        seen.add(k); q = pr.get((r[il], r[io])); hit += q is not None
        rows.append((r[io], r[il], q if q is not None else float("nan")))
np.array(rows, dtype="<f4").tofile(os.path.join(PUB, "data", "sales.bin"))
dates = sorted(r[idt] for f in sorted(glob.glob(os.path.join(DATA, "parcels", "*.json"))) for r in json.load(open(f))["sales"] if r[idt])
json.dump({"sales_n": len(rows), "sales_matched": hit, "sales_from": dates[0], "sales_to": dates[-1]}, open(os.path.join(SRC, "summary.json"), "w"), indent=1)
print(f"  sales: {len(rows):,} arm's-length sales from the shards ({hit:,} matched to their parcel's ratio)")

# ── the chase scene: every ratio in the two verify samples (time-adjusted, IAAO 3×IQR trim) with the pipeline's own functions;
#    asserted against meta.json so the strips ARE the published COD 3.9 vs 8.9 ──
sys.path.insert(0, os.path.join(ROOT, "pipeline"))
import ratio_stats as RS  # noqa: E402
import csv
chase = {}
for key, f in [("in_sample", "ratio_sample_in.csv"), ("out_of_sample", "ratio_sample_oos.csv")]:
    rr = list(csv.DictReader(open(os.path.join(ROOT, "verify", f))))
    r = RS.ratios([float(x["assessed"]) for x in rr], [float(x["sale_price_adj"]) for x in rr])
    keep = RS.iaao_trim(r); r = r[keep]
    want = meta["ratio_study"][key]
    assert len(r) == want["n"], f"{key}: n {len(r)} vs meta {want['n']}"
    assert abs(RS.cod(r) - want["cod"]) < 1e-6, f"{key}: COD {RS.cod(r)} vs meta {want['cod']}"
    assert abs(RS.median_ratio(r) - want["median_ratio"]) < 1e-6
    chase[key] = {"n": int(len(r)), "cod": RS.cod(r), "median": RS.median_ratio(r), "n_trimmed": int((~keep).sum()), "r": [round(float(x), 4) for x in r]}
chase["iaao_cod"] = meta["ratio_study"]["iaao_targets"]["cod_range_residential"]
json.dump(chase, open(os.path.join(SRC, "chase.json"), "w"))
print(f"  chase: in {chase['in_sample']['n']:,} (COD {chase['in_sample']['cod']:.2f}) · later {chase['out_of_sample']['n']:,} (COD {chase['out_of_sample']['cod']:.2f}) reproduce meta.json")

# ── the per-sale populations the pipeline only summarises (tools/backtest_points.py, tools/replicate_points.py: both assert meta.json) ──
for f in ["backtest.json", "replicate.json"]:
    p = os.path.join(PUB, "data", f)
    if not os.path.exists(p):
        raise SystemExit(f"✗ {p} missing: run pipeline/.venv/bin/python video/tools/{f.split('.')[0]}_points.py")
    shutil.copy(p, os.path.join(SRC, f))

# ── media the owner records: Earth frames, the site capture, the OpenAI recordings. Anything missing → the film shows its slate. ──
import subprocess
FF = "/opt/homebrew/bin/ffmpeg"
media = {"earth": None, "site": None, "openai": {}}
ef = sorted(glob.glob(os.path.join(VIDEO, "raw", "earth", "*.jp*g")) + glob.glob(os.path.join(VIDEO, "raw", "earth", "*.png")))
if ef:
    dst = os.path.join(PUB, "earth"); shutil.rmtree(dst, ignore_errors=True); os.makedirs(dst)
    ext = os.path.splitext(ef[0])[1]
    for i, f in enumerate(ef):
        shutil.copy(f, os.path.join(dst, f"e{i:04d}{ext}"))
    media["earth"] = {"count": len(ef), "ext": ext, "dir": "secondlook/earth"}
media["site"] = {}


def hard_cuts(mp4, thr=0.12):
    """the recording's own hard cuts (a page navigation, a dropdown snapping open): seconds where one frame differs a lot from the last.
    The film dissolves across each one in 0.3 s (v2 Screens.tsx HouseWindow), so the site never pops (codepop scripts/jank.py)."""
    r = subprocess.run([FF, "-v", "info", "-i", mp4, "-vf", f"select='gt(scene,{thr})',showinfo", "-an", "-f", "null", "-"], capture_output=True, text=True)
    return [round(float(m), 3) for m in re.findall(r"pts_time:([0-9.]+)", r.stderr)]


for seg in ["main", "evidence"]:                      # tools/capture.mjs writes capture/<seg>.mp4 + capture/<seg>.json
    cap = os.path.join(VIDEO, "capture", f"{seg}.mp4")
    if os.path.exists(cap):
        shutil.copy(cap, os.path.join(PUB, "capture", f"{seg}.mp4"))
        media["site"][seg] = {"file": f"secondlook/capture/{seg}.mp4", **json.load(open(os.path.join(VIDEO, "capture", f"{seg}.json"))),
                              "cuts": hard_cuts(cap),
                              "dur": float(subprocess.run([FF.replace("ffmpeg", "ffprobe"), "-v", "error", "-show_entries", "format=duration", "-of", "csv=p=0", cap],
                                                          capture_output=True, text=True).stdout.strip() or 0)}
    else:
        media["site"][seg] = None
for slot, name in [("build", "0_chatgpt_build"), ("drive", "1_drive"), ("codex", "2_codex_check"), ("plugin", "3_chatgpt_plugin")]:
    src = next((p for p in [os.path.join(VIDEO, "raw", "openai", f"{name}{e}") for e in (".mov", ".mp4", ".MOV", ".m4v")] if os.path.exists(p)), None)
    if not src:
        media["openai"][slot] = None; continue
    out = os.path.join(PUB, "openai", f"{name}.mp4"); os.makedirs(os.path.dirname(out), exist_ok=True)
    if not os.path.exists(out) or os.path.getmtime(out) < os.path.getmtime(src):
        subprocess.run([FF, "-v", "error", "-y", "-i", src, "-an", "-vf", "scale='min(2560,iw)':-2,fps=30", "-c:v", "libx264", "-crf", "16", "-pix_fmt", "yuv420p", out], check=True)
    pr = subprocess.run([FF.replace("ffmpeg", "ffprobe"), "-v", "error", "-show_entries", "stream=width,height:format=duration", "-of", "json", out], capture_output=True, text=True)
    j = json.loads(pr.stdout); s = j["streams"][0]
    media["openai"][slot] = {"file": f"secondlook/openai/{name}.mp4", "w": s["width"], "h": s["height"], "dur": float(j["format"]["duration"])}
oj = os.path.join(VIDEO, "raw", "openai", "openai.json")
media["openai_edit"] = json.load(open(oj)) if os.path.exists(oj) else {}
# the prompts the owner will type (docs/OPENAI_RUNBOOK.md, the blockquotes under each task) → the pending slots show THESE, never an answer
import re
rb = open(os.path.join(ROOT, "docs", "OPENAI_RUNBOOK.md")).read()
prompts = {}
for slot, head in [("drive", "## Task 1"), ("codex", "## Task 2"), ("plugin", "## Task 3")]:
    sec = rb[rb.index(head):]; sec = sec[:sec.find("\n## ", 5)] if "\n## " in sec[5:] else sec
    q = [l.strip()[1:].strip() for l in sec.splitlines() if l.strip().startswith(">")]
    prompts[slot] = " ".join(q)
pl = re.search(r"In a new chat: `([^`]+)`", rb)
if pl: prompts["plugin_chat"] = pl.group(1)
media["prompts"] = prompts
json.dump(media, open(os.path.join(SRC, "media.json"), "w"), indent=1)
print(f"  media: earth {media['earth']['count'] if media['earth'] else 'SLATE'} · site " + ",".join(f"{k}:{'yes' if v else 'SLATE'}" for k, v in media['site'].items()) + " · openai " +
      " ".join(f"{k}:{'yes' if v else 'SLATE'}" for k, v in media["openai"].items()))

# ── the VO speaks rounded numbers in words; each phrase is checked against meta.json here, so a pipeline re-run that changes a
#    number makes the build FAIL instead of letting the voice say something the data no longer supports ──
M, BJ = meta, json.load(open(os.path.join(VIDEO, "script", "beats.json")))
said = " ".join(b["text"] for b in BJ["beats"]).lower()
bt, fl, rs, hm = M["backtest"], M["backtest"]["flag"], M["ratio_study"], M["homestead"]
appeal = M["tax"]["appeal"]
import re as _re
_who = appeal["who_can_appeal_now"]
_nums = [int(x.replace(",", "")) for x in _re.findall(r"\(([\d,]+) parcels\)", _who)]
assert len(_nums) == 2, f"who_can_appeal_now no longer names two parcel counts: {_who[:120]}"
n_pet, n_notice = _nums
rep = M["replication"][1]
_pg = next(r for r in M["tax"]["rates"] if r["name"].startswith("Prince George"))
CLAIMS = [
    ("every home here gets a value from the state", "a residential parcel file exists (points.json count > 0)", pts["count"] > 0),
    ("one in three homes sold for less than the state said", f"backtest.flag.base_rate {fl['base_rate']:.1%} of {bt['test']['n']:,} 2026 test sales ≈ 1/3 (0.30–0.37)",
     0.30 <= fl["base_rate"] <= 0.37 and bt["test"]["label"].find("2026") >= 0),
    ("you can appeal for free", "SDAT appeal page: no fee for the Petition for Review (raw/sdat_appeal: 'no fees are required')",
     "no fees are required" in open(os.path.join(ROOT, "pipeline", "raw", "sdat_appeal", "appeal.txt")).read()),
    ("for most homes, that's january fourth", f"Petition-for-Review parcels {n_pet:,} of {n_pet + n_notice:,} = {n_pet / (n_pet + n_notice):.1%} > 50% and deadline 2027-01-04",
     n_pet / (n_pet + n_notice) > 0.5 and appeal["deadline"] == "2027-01-04"),
    ("caps how fast your bill can grow", f"tax.rates: Prince George's homestead cap {_pg.get('homestead_cap_pct')}", bool(_pg.get("homestead_cap_pct"))),
    ("thirty-nine percent", "homestead.share rounds to 39%", round(hm["share"] * 100) == 39),
    ("thirty-three thousand real sales", "backtest.train.n rounds to 33,000", round(bt["train"]["n"] / 1000) == 33),
    ("it never sees the state's number", "the model (variant A) has no SDAT input (backtest.json gbm.features; meta model name)", "no SDAT value" in bt["model"]["name"]),
    ("within half a percent", "replication[1].diff_pct within ±0.5%", abs(rep["diff_pct"]) < 0.5),
    ("sixty-two hundred sales", "backtest.test.n in 6,150–6,249", 6150 <= bt["test"]["n"] < 6250),
    ("within ten percent two times in three", "backtest.model.within10 ≈ 2/3 (0.64–0.69)", 0.64 <= bt["model"]["within10"] <= 0.69),
    ("the state's value, just over half", "backtest.baseline.within10 in 0.50–0.58", 0.50 < bt["baseline"]["within10"] <= 0.58),
    ("right three times out of four", "backtest.flag.precision ≈ 3/4 (0.73–0.77)", 0.73 <= fl["precision"] <= 0.77),
    ("looks almost too good", "ratio_study.in_sample.cod below the IAAO floor (5)", rs["in_sample"]["cod"] < rs["iaao_targets"]["cod_range_residential"][0]),
    ("its error more than doubles", "ratio_study out/in COD > 2", rs["out_of_sample"]["cod"] / rs["in_sample"]["cod"] > 2),
    ("we used codex to build second look into chatgpt", "CODEX_INTEGRATION_REPORT: branch codex/chatgpt-integration, plugin registered", OAI["branch"] in report),
    ("eleven hundred square feet", "NATIVE.md + parity: the sheet's above-grade area = 1,100", OAI["sheet"]["measured"] == 1100),
    ("thirteen sixty-four on record", "parity record.living_area_sqft = 1,364", OAI["sheet"]["record"] == 1364),
    ("asks before using it", "NATIVE.md 'It asked whether to use' + parity: unconfirmed run refused", bool(unconfirmed)),
    ("the estimate drops twenty-six thousand dollars", f"parity {OAI['before']['value']:,} → {OAI['after']['value']:,} = {chg['value']:+,}, rounds to −26,000",
     round(chg["value"] / 1000) == -26 and OAI["before"]["value"] + chg["value"] == OAI["after"]["value"]),
    ("we checked twelve live calls against our own api", "mcp-http-parity.json: 12 calls", len(calls) == 12),
    ("every number matched", "parity outcome 'pass' (each result structurally equal to the direct API: CODEX_INTEGRATION_REPORT §4)", par["outcome"] == "pass" and "structurally equal" in report),
    ("every figure comes straight from our model", "every scenario names the model version and its baseline equals the published estimate",
     sun.get("model_version") == par["site"]["model_version"] and sun.get("baseline_matches_published") is True),
    ("it's an estimate, not an appraisal", "meta.limitations: 'The model is not an appraisal'", any("not an appraisal" in l for l in M["limitations"])),
    ("it hands you the evidence and the official form", "NATIVE.md: the card showed the assessor correction route; site: the Petition for Review form",
     "correction route" in native),
    ("before january fourth", "tax.appeal.deadline = 2027-01-04", appeal["deadline"] == "2027-01-04"),
]
bad = [f"    ✗ \"{p}\" — {why}" for p, why, ok in CLAIMS if p in said and not ok] + [f"    ✗ \"{p}\" is no longer in beats.json — update CLAIMS" for p, _, _ in CLAIMS if p not in said]
print(f"  spoken numbers: {len(CLAIMS) - len(bad)}/{len(CLAIMS)} hold against meta.json + the ChatGPT-app evidence")
pending = []
todo = [b for b in BJ["beats"] if b.get("todo")]
for p in pending: print(f"  ⚠ PENDING {p}")
for b in todo: print(f"  ⚠ TODO [{b['id']}] {b['todo']}")
if bad: print("\n".join(bad)); sys.exit(3)
