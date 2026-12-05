"""Census ZCTA polygons for the PG zips -> web/public/data/zips.geojson.

Source: US Census Bureau TIGERweb, "2020 Census ZIP Code Tabulation Areas" (public domain),
https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/PUMA_TAD_TAZ_UGA_ZCTA/MapServer/1
Downloaded once to raw/tiger_zcta/zcta_pg.geojson (full resolution), then simplified locally with
shapely (Douglas-Peucker, topology-preserving) and clipped to nothing: ZCTAs that straddle the county
line keep their full shape.
"""
import json
import os
import sys
import urllib.parse
import urllib.request

from shapely.geometry import mapping, shape

HERE = os.path.dirname(os.path.abspath(__file__))
RAW = os.path.join(HERE, "raw", "tiger_zcta")
URL = "https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/PUMA_TAD_TAZ_UGA_ZCTA/MapServer/1/query"
sys.path.insert(0, HERE)


def download(zips):
    os.makedirs(RAW, exist_ok=True)
    path = os.path.join(RAW, "zcta_pg.geojson")
    if os.path.exists(path):
        return path
    feats = []
    for i in range(0, len(zips), 20):
        chunk = zips[i:i + 20]
        q = urllib.parse.urlencode({"where": "ZCTA5 IN (%s)" % ",".join("'%s'" % z for z in chunk),
                                    "outFields": "ZCTA5", "outSR": 4326, "f": "geojson"})
        with urllib.request.urlopen(URL + "?" + q, timeout=300) as r:
            feats += json.load(r)["features"]
    json.dump({"type": "FeatureCollection", "features": feats}, open(path, "w"))
    return path


def build(zips, out_path, tol=0.0002, max_bytes=1_500_000):
    src = json.load(open(download(zips)))
    while True:
        feats = []
        for f in src["features"]:
            z = f["properties"]["ZCTA5"]
            g = shape(f["geometry"]).simplify(tol, preserve_topology=True)
            gj = json.loads(json.dumps(mapping(g)), parse_float=lambda x: round(float(x), 5))
            feats.append({"type": "Feature", "properties": {"zip": z}, "geometry": gj})
        txt = json.dumps({"type": "FeatureCollection", "features": feats,
                          "source": "US Census Bureau TIGERweb 2020 ZCTA (public domain)",
                          "simplify_tolerance_deg": tol}, separators=(",", ":"))
        if len(txt) <= max_bytes or tol > 0.01:
            break
        tol *= 1.5
    open(out_path, "w").write(txt)
    got = {f["properties"]["zip"] for f in feats}
    return {"n": len(feats), "bytes": len(txt), "tol": tol, "missing": sorted(set(zips) - got)}


if __name__ == "__main__":
    from export import WEB
    zips = [z["zip"] for z in json.load(open(os.path.join(WEB, "zips.json"))) if z["n_residential"] >= 50]
    print(build(zips, os.path.join(WEB, "zips.geojson")))
