#!/usr/bin/env python3
"""Bring the REAL data into the film. Nothing here types a number: every value the film shows is read from these copies.

    $PY video/tools/data.py

  web/public/data/meta.json, zips.json, zips.geojson, points.json → codepop/src/secondlook/data/   (imported by the comp at bundle time)
  web/public/data/points.bin                                    → video/public/secondlook/data/  (fetched by the comp)
  script/film.json                                              → codepop/src/secondlook/data/film.json
  pipeline/raw SDAT press release p.3 + IAAO standard p.43      → video/public/secondlook/docs/*.png + docs.json (word boxes)
  verify/drive_answers.json, raw/openai/codex_values.json       → codepop/src/secondlook/data/checks.json (compared with meta.json)
"""
import json, os, shutil, struct, sys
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

# ── the OpenAI checks: what ChatGPT / Codex reported vs our pipeline. A row is 'match' only if the numbers agree. ──
checks = {"drive": None, "codex": None}
da = os.path.join(ROOT, "verify", "drive_answers.json")
if os.path.exists(da):
    ans = json.load(open(da))
    rep = {r["label"]: r for r in meta["replication"]}
    pub = lambda key: next(r["published"] for k, r in rep.items() if key in k)
    rates = {r["name"]: r["rate_per_100"] for r in meta["tax"]["rates"]}
    county = next(v for k, v in rates.items() if k.startswith("Prince George"))
    rows = [("PG residential value, new", ans.get("res_new_usd"), pub("(new)"), 0.0005, "usd"),
            ("PG County rate per $100", ans.get("county_rate_per_100"), county, 0.0, "rate"),
            ("State rate per $100", ans.get("state_rate_per_100"), rates["State of Maryland"], 0.0, "rate")]
    out = []
    for name, got, want, tol, kind in rows:
        ok = got is not None and abs(float(got) - float(want)) <= tol * max(1.0, abs(float(want)))
        out.append({"name": name, "theirs": got, "ours": want, "kind": kind, "match": bool(ok)})
    rule = (ans.get("petition_deadline_rule") or "").lower()
    out.append({"name": "Petition deadline", "theirs": "first working day after Jan 1" if ("first" in rule and "january 1" in rule) else None,
                "ours": meta["tax"]["appeal"]["deadline"], "kind": "date", "match": "first" in rule and "january 1" in rule})
    checks["drive"] = out
cv = os.path.join(VIDEO, "raw", "openai", "codex_values.json")
if os.path.exists(cv):
    c = json.load(open(cv)); out = []
    for samp in ["in_sample", "out_of_sample"]:
        for k, tol in [("cod", 0.01), ("prd", 0.001), ("prb", 0.001)]:
            got, want = (c.get(samp) or {}).get(k), meta["ratio_study"][samp][k]
            out.append({"name": f"{k.upper()} · {'sales the assessor saw' if samp == 'in_sample' else 'later sales'}", "theirs": got, "ours": round(want, 4),
                        "kind": "stat", "match": got is not None and abs(float(got) - want) <= tol})
    checks["codex"] = out
json.dump(checks, open(os.path.join(SRC, "checks.json"), "w"), indent=1)
print(f"  checks: drive {'filled' if checks['drive'] else 'not yet (verify/drive_answers.json)'} · codex {'filled' if checks['codex'] else 'not yet (raw/openai/codex_values.json)'}")

# ── the sales behind the comps (every shard's arm's-length sales, deduplicated) → sales.bin [lon, lat] float32 ──
import glob
seen, rows = set(), []
for f in sorted(glob.glob(os.path.join(DATA, "parcels", "*.json"))):
    d = json.load(open(f)); c = d["sales_cols"]; il, io, idt = c.index("lat"), c.index("lon"), c.index("date")
    for r in d["sales"]:
        k = (r[il], r[io], r[idt])
        if r[il] is None or k in seen:
            continue
        seen.add(k); rows.append((r[io], r[il]))
np.array(rows, dtype="<f4").tofile(os.path.join(PUB, "data", "sales.bin"))
print(f"  sales: {len(rows):,} arm's-length sales from the shards")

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
for seg in ["main", "evidence"]:                      # tools/capture.mjs writes capture/<seg>.mp4 + capture/<seg>.json
    cap = os.path.join(VIDEO, "capture", f"{seg}.mp4")
    if os.path.exists(cap):
        shutil.copy(cap, os.path.join(PUB, "capture", f"{seg}.mp4"))
        media["site"][seg] = {"file": f"secondlook/capture/{seg}.mp4", **json.load(open(os.path.join(VIDEO, "capture", f"{seg}.json")))}
    else:
        media["site"][seg] = None
for slot, name in [("drive", "1_drive"), ("codex", "2_codex_check"), ("plugin", "3_chatgpt_plugin")]:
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
json.dump(media, open(os.path.join(SRC, "media.json"), "w"), indent=1)
print(f"  media: earth {media['earth']['count'] if media['earth'] else 'SLATE'} · site " + ",".join(f"{k}:{'yes' if v else 'SLATE'}" for k, v in media['site'].items()) + " · openai " +
      " ".join(f"{k}:{'yes' if v else 'SLATE'}" for k, v in media["openai"].items()))

# ── the VO speaks rounded numbers in words; each phrase is checked against meta.json here, so a pipeline re-run that changes a
#    number makes the build FAIL instead of letting the voice say something the data no longer supports ──
M, BJ = meta, json.load(open(os.path.join(VIDEO, "script", "beats.json")))
said = " ".join(b["text"] for b in BJ["beats"]).lower()
bt, fl, rs, hm = M["backtest"], M["backtest"]["flag"], M["ratio_study"], M["homestead"]
appeal = M["tax"]["appeal"]
CLAIMS = [
    ("thirty-nine percent", "homestead.share rounds to 39%", round(hm["share"] * 100) == 39),
    ("within half a percent", "replication[1].diff_pct within ±0.5%", abs(M["replication"][1]["diff_pct"]) < 0.5),
    ("sixty-two hundred sales", "backtest.test.n in 6,150–6,249", 6150 <= bt["test"]["n"] < 6250),
    ("two times in three", "backtest.model.within10 ≈ 2/3 (0.64–0.69)", 0.64 <= bt["model"]["within10"] <= 0.69),
    ("just over half", "backtest.baseline.within10 in 0.50–0.58", 0.50 < bt["baseline"]["within10"] <= 0.58),
    ("eighty percent ranges", "backtest.interval.nominal = 0.80", abs(bt["interval"]["nominal"] - 0.8) < 1e-9),
    ("cover eighty-three percent", "backtest.interval.empirical_coverage rounds to 83%", round(bt["interval"]["empirical_coverage"] * 100) == 83),
    ("right three times in four", "backtest.flag.precision ≈ 3/4 (0.73–0.77)", 0.73 <= fl["precision"] <= 0.77),
    ("one in three by chance", "backtest.flag.base_rate ≈ 1/3 (0.30–0.36)", 0.30 <= fl["base_rate"] <= 0.36),
    ("it misses most", "backtest.flag.recall < 0.5", fl["recall"] < 0.5),
    ("on later sales, its error more than doubles", "ratio_study out/in COD > 2", rs["out_of_sample"]["cod"] / rs["in_sample"]["cod"] > 2),
    ("only on sales the assessor already saw", "ratio_study.in_sample.cod below the IAAO floor", rs["in_sample"]["cod"] < rs["iaao_targets"]["cod_range_residential"][0]),
    ("the deadline is january fourth", "tax.appeal.deadline = 2027-01-04", appeal["deadline"] == "2027-01-04"),
]
bad = [f"    ✗ \"{p}\" — {why}" for p, why, ok in CLAIMS if p in said and not ok] + [f"    ✗ \"{p}\" is no longer in beats.json — update CLAIMS" for p, _, _ in CLAIMS if p not in said]
print(f"  spoken numbers: {len(CLAIMS) - len(bad)}/{len(CLAIMS)} hold against meta.json")
if bad: print("\n".join(bad)); sys.exit(3)
