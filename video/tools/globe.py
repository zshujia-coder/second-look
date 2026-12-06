#!/usr/bin/env python3
"""THE OPENING GLOBE, baked offline (owner: "open the video with the globe spinning in full green and blue detail … zoom in on prince
george's county"). Same method as codepop's daily hook (data/dailyhook/bake.py: an equirect for the three.js sphere + detail patches in
the DISC coordinates of the globe at rest, so a patch sits on the sphere with no seam), but in natural colour: the daily hook greys its
water; this one keeps the Blue Marble's own greens and blues.

    PY=~/Desktop/untitled\\ folder/.venv/bin/python
    $PY -I video/tools/globe.py            (≈ 1–2 min; skipped if the outputs exist, --force to rebuild)

Sources (all public domain):
  NASA Blue Marble Next Generation, JULY 2004, topography + bathymetry (Reto Stöckli, NASA Earth Observatory): the green season (the
     daily hook's December files are winter-brown). Downloaded on first run into video/raw/globe_cache/:
     global 21600 × 10800 (~1.85 km/px) + tile B1 21600 × 21600 (500 m/px, 90°W–0°, 0°–90°N), from BMNG below
  Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016), CC BY 4.0: z8 + z11 tiles
     around the county (https://s2maps.eu; the 2016 layer is the CC BY one, later years are non-commercial)
  U.S. Census Bureau TIGERweb, Prince George's County boundary (GEOID 24033)

→ video/public/secondlook/globe/{earth.webp, p1.webp, p2.webp}
→ codepop/src/secondlook/data/globe.json   {face, patches[{file, x, y}], county[[lon, lat]], credits}
"""
import io, json, math, os, sys, urllib.request
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
HERE = os.path.dirname(os.path.abspath(__file__))
VIDEO = os.path.dirname(HERE)
CODEPOP = os.path.expanduser("~/Desktop/untitled folder/codepop")
SRC = os.path.join(CODEPOP, "data", "dailyhook", "src")
OUT = os.path.join(VIDEO, "public", "secondlook", "globe")
CACHE = os.path.join(VIDEO, "raw", "globe_cache")
JS = os.path.join(CODEPOP, "src", "secondlook", "data", "globe.json")
os.makedirs(OUT, exist_ok=True); os.makedirs(CACHE, exist_ok=True)

COUNTY_URL = ("https://tigerweb.geo.census.gov/arcgis/rest/services/TIGERweb/State_County/MapServer/1/query?"
              "where=GEOID%3D%2724033%27&outFields=NAME,GEOID&outSR=4326&f=geojson")


def get(url, path):
    if not os.path.exists(path):
        req = urllib.request.Request(url, headers={"User-Agent": "secondlook-film/1.0"})
        with urllib.request.urlopen(req, timeout=60) as r:
            open(path, "wb").write(r.read())
    return path


# ── the county outline ──
cj = json.load(open(get(COUNTY_URL, os.path.join(CACHE, "county_24033.json"))))
ring = cj["features"][0]["geometry"]["coordinates"][0]
assert cj["features"][0]["properties"]["GEOID"] == "24033"
lons = [p[0] for p in ring]; lats = [p[1] for p in ring]
LAT0, LON0 = (min(lats) + max(lats)) / 2, (min(lons) + max(lons)) / 2      # the globe comes to rest facing the county's centre


def thin(pts, tol):
    """Douglas–Peucker in degrees"""
    pts = np.asarray(pts)
    def rec(a, b):
        if b <= a + 1: return [a]
        p, q = pts[a], pts[b]; d = q - p; L = np.hypot(*d) or 1e-12
        seg = pts[a + 1:b]; dist = np.abs(d[0] * (seg[:, 1] - p[1]) - d[1] * (seg[:, 0] - p[0])) / L
        i = int(np.argmax(dist))
        return rec(a, a + 1 + i) + rec(a + 1 + i, b) if dist[i] > tol else [a]
    keep = rec(0, len(pts) - 1) + [len(pts) - 1]
    return pts[keep].tolist()


mid = len(ring) // 2   # a closed ring: thin each half (its two ends coincide, so one pass would keep only them)
county = [[round(x, 5), round(y, 5)] for x, y in thin(ring[:mid + 1], 0.0006)[:-1] + thin(ring[mid:], 0.0006)]

# ── projection (codepop bake.py inv): disc X right, Y up, unit radius, orthographic about (LAT0, LON0) ──
def inv(X, Y):
    rho = np.sqrt(X * X + Y * Y)
    c = np.arcsin(np.clip(rho, 0, 1)); sinc, cosc = np.sin(c), np.cos(c)
    p0, l0 = math.radians(LAT0), math.radians(LON0)
    with np.errstate(invalid="ignore", divide="ignore"):
        lat = np.arcsin(np.clip(cosc * math.sin(p0) + np.where(rho > 0, Y * sinc * math.cos(p0) / np.maximum(rho, 1e-12), 0), -1, 1))
        lon = l0 + np.arctan2(X * sinc, rho * cosc * math.cos(p0) - Y * sinc * math.sin(p0))
    return np.degrees(lat), (np.degrees(lon) + 180) % 360 - 180


def bilinear(T, u, v, wrap):
    H, W, _ = T.shape
    u0 = np.floor(u).astype(np.int64); v0 = np.clip(np.floor(v).astype(np.int64), 0, H - 2)
    fu, fv = (u - u0)[..., None], np.clip(v - v0, 0, 1)[..., None]
    u1 = (u0 + 1) % W if wrap else np.clip(u0 + 1, 0, W - 1)
    u0 = u0 % W if wrap else np.clip(u0, 0, W - 1)
    a, b, c, d = T[v0, u0], T[v0, u1], T[v0 + 1, u0], T[v0 + 1, u1]
    return (a * (1 - fu) + b * fu) * (1 - fv) + (c * (1 - fu) + d * fu) * fv


_T = {}
BMNG_URL = "https://assets.science.nasa.gov/content/dam/science/esd/eo/images/bmng/bmng-topography-bathymetry/july/"
def tex(name):
    if name not in _T:
        f, url = {"global": ("bmng_200407_21600.jpg", "world.topo.bathy.200407.3x21600x10800.jpg"),
                  "B1": ("bmng_200407_B1.jpg", "world.topo.bathy.200407.3x21600x21600.B1.jpg")}[name]
        p = get(BMNG_URL + url, os.path.join(CACHE, f))
        print(f"  reading {f} …", flush=True)
        _T[name] = np.asarray(Image.open(p).convert("RGB")).astype(np.float32) / 255
    return _T[name]


def grade(px):
    """natural colour, lifted a little: BMNG's deep ocean is near-black navy (2, 5, 20); a gentle gamma + saturation lets the water read
    BLUE and the land GREEN on a black frame without changing any hue"""
    px = np.clip(px, 0, 1) ** 0.86
    lum = (0.2126 * px[..., 0] + 0.7152 * px[..., 1] + 0.0722 * px[..., 2])[..., None]
    return np.clip(lum + (px - lum) * 1.22, 0, 1)


def sample_bmng(lat, lon, hi):
    G = tex("global"); H, W, _ = G.shape
    px = bilinear(G, (lon + 180) / 360 * W - 0.5, (90 - lat) / 180 * H - 0.5, True)
    if hi:
        inb = (lon >= -90) & (lon < 0) & (lat > 0) & (lat <= 90)
        if inb.any():
            B = tex("B1"); n = B.shape[0]
            px[inb] = bilinear(B, (lon[inb] + 90) / 90 * n - 0.5, (90 - lat[inb]) / 90 * n - 0.5, False)
    return px


# ── Sentinel-2 cloudless 2016 (EOX, CC BY 4.0) tiles: one web-mercator mosaic per detail level, sampled by lat/lon ──
TILE = "https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless_3857/default/g/{z}/{y}/{x}.jpg"


class Mosaic:
    def __init__(self, z, box):
        self.z = z; n = 2 ** z
        tx = lambda lon: (lon + 180) / 360 * n
        ty = lambda lat: (1 - math.asinh(math.tan(math.radians(lat))) / math.pi) / 2 * n
        self.TX = range(int(tx(box[0])), int(tx(box[2])) + 1); self.TY = range(int(ty(box[3])), int(ty(box[1])) + 1)
        p = os.path.join(CACHE, f"s2_z{z}_{self.TX[0]}_{self.TY[0]}_{len(self.TX)}x{len(self.TY)}.png")
        if not os.path.exists(p):
            M = Image.new("RGB", (256 * len(self.TX), 256 * len(self.TY)))
            for j, y in enumerate(self.TY):
                for i, x in enumerate(self.TX):
                    f = os.path.join(CACHE, f"s2_{z}_{y}_{x}.jpg")
                    get(TILE.format(z=z, y=y, x=x), f)
                    M.paste(Image.open(f).convert("RGB"), (256 * i, 256 * j))
                print(f"    s2 z{z} row {j + 1}/{len(self.TY)}", end="\r", flush=True)
            M.save(p); print()
        self.M = np.asarray(Image.open(p).convert("RGB")).astype(np.float32) / 255

    def sample(self, lat, lon):
        n = 2 ** self.z
        u = ((lon + 180) / 360 * n - self.TX[0]) * 256 - 0.5
        v = ((1 - np.arcsinh(np.tan(np.radians(lat))) / np.pi) / 2 * n - self.TY[0]) * 256 - 0.5
        return bilinear(self.M, u, v, False)


def box_of(xa, xb, ya, yb, pad=1.08):
    """the lon/lat box a disc window covers (sampled on its edge), padded"""
    t = np.linspace(0, 1, 60)
    X = np.concatenate([xa + (xb - xa) * t, np.full(60, xb), xa + (xb - xa) * t, np.full(60, xa)])
    Y = np.concatenate([np.full(60, ya), ya + (yb - ya) * t, np.full(60, yb), ya + (yb - ya) * t])
    la, lo = inv(X, Y); cx, cy = (lo.min() + lo.max()) / 2, (la.min() + la.max()) / 2
    return (cx - (cx - lo.min()) * pad, cy - (cy - la.min()) * pad, cx + (lo.max() - cx) * pad, cy + (la.max() - cy) * pad)


class _BM:
    """the Blue Marble as a patch source (500 m tile B1 where it covers, else the global mosaic); never colour-matched (it IS the reference)"""
    def sample(self, lat, lon):
        return sample_bmng(lat, lon, True)


BMNG = _BM()


def blur(a, r, n=3):
    """a separable box blur, run n times (≈ a gaussian of sigma ≈ r·sqrt(n/3)), edges clamped; numpy only"""
    for _ in range(n):
        for ax in (0, 1):
            pad = [(0, 0)] * a.ndim; pad[ax] = (r + 1, r)
            c = np.cumsum(np.pad(a, pad, mode="edge"), axis=ax, dtype=np.float64)
            sl = lambda i, j: tuple(slice(i, j) if k == ax else slice(None) for k in range(a.ndim))
            a = ((c[sl(2 * r + 1, None)] - c[sl(0, -2 * r - 1)]) / (2 * r + 1)).astype(np.float32)
    return a


def render(xa, xb, ya, yb, Wp, Hp, src, feather=0.08):
    """disc window → RGBA: the chosen source, natural colour, alpha feathered at the edges so the patch melts into what is under it.
    A non-Blue-Marble source (Sentinel-2) is colour-matched LOCALLY: its own detail, times the ratio of the Blue Marble's low-pass colour
    to its own low-pass colour over the same ground (sigma ≈ 4 km), so at the scale the sphere shows they are the same picture."""
    xs = xa + (np.arange(Wp) + 0.5) / Wp * (xb - xa)
    ys = yb - (np.arange(Hp) + 0.5) / Hp * (yb - ya)
    X, Y = np.meshgrid(xs, ys)
    lat, lon = inv(X, Y)
    col = src.sample(lat, lon)
    if src is not BMNG:
        ref = sample_bmng(lat, lon, True)
        km = 2 * (xb - xa) / 2 * 6371 / Wp; r = max(4, int(round(4.0 / km / 1.0)))
        k = (blur(ref, r) + 0.004) / (blur(col, r) + 0.004)
        col = col * np.clip(k, 0.25, 4.0)
    fx = np.clip(np.minimum(np.arange(Wp) + 0.5, Wp - np.arange(Wp) - 0.5) / (feather * Wp), 0, 1)
    fy = np.clip(np.minimum(np.arange(Hp) + 0.5, Hp - np.arange(Hp) - 0.5) / (feather * Hp), 0, 1)
    out = np.zeros((Hp, Wp, 4), np.uint8)
    out[..., :3] = np.clip(grade(col) * 255 + 0.5, 0, 255).astype(np.uint8)
    a = np.minimum(fx[None, :], fy[:, None]); a = a * a * (3 - 2 * a)
    out[..., 3] = np.clip(a * 255 + 0.5, 0, 255).astype(np.uint8)
    return out


def main():
    force = "--force" in sys.argv
    files = [os.path.join(OUT, f) for f in ("earth.webp", "p1.webp", "p2.webp")]
    if all(os.path.exists(f) for f in files) and os.path.exists(JS) and not force and "--patches" not in sys.argv:
        print("  globe: cached"); return
    # 1 · the sphere's texture: the whole Earth, equirectangular, natural colour
    W = 8192; H = W // 2; eq = np.zeros((H, W, 3), np.uint8)
    if os.path.exists(files[0]) and not force: print("  earth.webp: kept"); W = 0
    lon = -180 + (np.arange(W) + 0.5) / W * 360
    for r0 in range(0, H if W else 0, 512):
        r1 = min(H, r0 + 512); lat = 90 - (np.arange(r0, r1) + 0.5) / H * 180
        LO, LA = np.meshgrid(lon, lat)
        eq[r0:r1] = np.clip(grade(sample_bmng(LA, LO, False)) * 255 + 0.5, 0, 255).astype(np.uint8)
    if W:
        Image.fromarray(eq).save(files[0], "WEBP", quality=90, method=4); print(f"  earth.webp {W}x{H}")
    # 2 · patches in the disc coords of the globe at rest (facing the county): Sentinel-2 cloudless, z8 (≈ 0.47 km/px) and z11 (≈ 0.06 km/px)
    # p1 = the Blue Marble's own 500 m tile (same colour as the sphere); p2 = Sentinel-2, colour-matched locally to the Blue Marble (render)
    levels = [("p1", 0.075, 2200, None, 0.08), ("p2", 0.0135, 2600, 11, 0.16)]
    mos = {name: (Mosaic(z, box_of(-h, h, -h * 0.75, h * 0.75)) if z else BMNG) for name, h, _, z, _f in levels}
    patches = []
    for name, half, px, z, fe in levels:
        xa, xb, ya, yb = -half, half, -half * 0.75, half * 0.75
        im = render(xa, xb, ya, yb, px, int(px * 0.75), mos[name], fe)
        Image.fromarray(im, "RGBA").save(os.path.join(OUT, f"{name}.webp"), "WEBP", quality=90, method=4)
        patches.append({"file": f"secondlook/globe/{name}.webp", "x": [xa, xb], "y": [ya, yb], "px": [px, int(px * 0.75)],
                        "km_per_px": round(2 * half * 6371 / px, 3)})
        print(f"  {name} {px}x{int(px * 0.75)} ({'Sentinel-2 z%d' % z if z else 'Blue Marble B1'}, {2 * half * 6371 / px:.3f} km/px)")
    json.dump({"face": {"lat": LAT0, "lon": LON0}, "earth": "secondlook/globe/earth.webp", "patches": patches, "county": county,
               "county_bbox": [min(lons), min(lats), max(lons), max(lats)],
               "credits": ["NASA Blue Marble Next Generation (Reto Stöckli, NASA Earth Observatory), public domain",
                           "Sentinel-2 cloudless 2016 by EOX IT Services GmbH (contains modified Copernicus Sentinel data 2016), CC BY 4.0", "U.S. Census Bureau TIGER/Line county boundary"]},
              open(JS, "w"), indent=1)
    print(f"  county outline {len(county)} points · face {LAT0:.3f}, {LON0:.3f} → {os.path.relpath(JS, CODEPOP)}")


if __name__ == "__main__":
    main()
