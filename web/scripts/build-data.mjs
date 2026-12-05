// Split the pipeline's ZIP shards (web/public/data/parcels/<zip>.json, up to 9 MB) into small street
// buckets a phone can load in one request: web/public/d/p/<zip>/<bucket>.json.
// Also writes web/public/d/manifest.json (bucket counts, cities) and web/public/d/index.json
// (the repeat-sales index the model and the comp date-alignment use).
// Every value is copied from the pipeline output; nothing is computed here except the bucketing.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SRC = path.join(ROOT, "public", "data");
const OUT = path.join(ROOT, "public", "d");
const TARGET_BYTES = 120_000;

// Must match bucketOf() in src/lib/address.ts
export function fnv1a(s) {
  let h = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 0x01000193) >>> 0;
  }
  return h >>> 0;
}

export function streetOf(addr) {
  let s = (addr || "").toUpperCase().replace(/\s+/g, " ").trim();
  s = s.replace(/ UNIT .*$/, "");
  s = s.replace(/^\d+[A-Z0-9/-]*\s+/, "");
  return s.trim();
}

function main() {
  fs.rmSync(OUT, { recursive: true, force: true });
  fs.mkdirSync(path.join(OUT, "p"), { recursive: true });
  const zips = JSON.parse(fs.readFileSync(path.join(SRC, "zips.json"), "utf8"));
  const cityOf = Object.fromEntries(zips.map((z) => [z.zip, z.city]));
  const files = fs.readdirSync(path.join(SRC, "parcels")).filter((f) => f.endsWith(".json"));
  const manifest = { generated_at: null, buckets: {}, cities: {} };
  let nRows = 0;
  for (const f of files) {
    const raw = fs.readFileSync(path.join(SRC, "parcels", f), "utf8");
    const sh = JSON.parse(raw);
    manifest.generated_at = sh.generated_at;
    const n = Math.max(1, Math.ceil(Buffer.byteLength(raw) / TARGET_BYTES));
    const iComps = sh.cols.indexOf("comps");
    const iAddr = sh.cols.indexOf("addr");
    const groups = Array.from({ length: n }, () => []);
    for (const r of sh.rows) groups[fnv1a(streetOf(r[iAddr])) % n].push(r);
    fs.mkdirSync(path.join(OUT, "p", sh.zip), { recursive: true });
    groups.forEach((rows, b) => {
      const used = new Map();
      const sales = [];
      const out = rows.map((r) => {
        const c = r[iComps];
        if (!Array.isArray(c)) return r;
        const local = c.map((gi) => {
          if (!used.has(gi)) {
            used.set(gi, sales.length);
            sales.push(sh.sales[gi]);
          }
          return used.get(gi);
        });
        const copy = r.slice();
        copy[iComps] = local;
        return copy;
      });
      nRows += out.length;
      fs.writeFileSync(
        path.join(OUT, "p", sh.zip, `${b}.json`),
        JSON.stringify({ zip: sh.zip, bucket: b, cols: sh.cols, rows: out, sales_cols: sh.sales_cols, sales, generated_at: sh.generated_at }),
      );
    });
    manifest.buckets[sh.zip] = n;
    manifest.cities[sh.zip] = cityOf[sh.zip] ?? null;
  }
  fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify(manifest));
  const model = JSON.parse(fs.readFileSync(path.join(ROOT, "scorer", "avm-a.json"), "utf8"));
  fs.writeFileSync(
    path.join(OUT, "index.json"),
    JSON.stringify({ method: model.index.method, mid_ms: model.index.mid_ms, logq: model.index.logq, model_version: model.version, q_log: model.q_log, ref_date: model.ref_date }),
  );
  // County dot field for the home page: every 3rd modeled home (~50k), quantized to 5 bytes:
  // uint16 x, uint16 y across the county bounds, uint8 class of state value / model value.
  const pj = JSON.parse(fs.readFileSync(path.join(SRC, "points.json"), "utf8"));
  const buf = fs.readFileSync(path.join(SRC, "points.bin"));
  const f32 = new Float32Array(buf.buffer, buf.byteOffset, buf.byteLength / 4);
  const [x0, y0, x1, y1] = pj.bounds;
  const n = Math.floor(pj.count / 3);
  const q = Buffer.alloc(n * 5);
  const cls = { below: 0, inline: 0, look: 0, high: 0 };
  for (let k = 0; k < n; k++) {
    const i = k * 3 * 3;
    const lon = f32[i], lat = f32[i + 1], r = f32[i + 2];
    q.writeUInt16LE(Math.round(((lon - x0) / (x1 - x0)) * 65535), k * 5);
    q.writeUInt16LE(Math.round(((lat - y0) / (y1 - y0)) * 65535), k * 5 + 2);
    // same thresholds as the published flags (meta.backtest.flag): 0.985112 and 1.072508
    const c = r > 1.072508 ? 3 : r > 0.985112 ? 2 : r >= 0.9 ? 1 : 0;
    q.writeUInt8(c, k * 5 + 4);
    cls[["below", "inline", "look", "high"][c]]++;
  }
  fs.writeFileSync(path.join(OUT, "field.bin"), q);
  // The 3D county scene: all ~150k sampled homes, 5 bytes each: uint16 x, uint16 y across the county
  // bounds, uint8 state value / model value quantized over [0.6, 1.4].
  const m = pj.count;
  const sq = Buffer.alloc(m * 5);
  for (let k = 0; k < m; k++) {
    const lon = f32[k * 3], lat = f32[k * 3 + 1], r = f32[k * 3 + 2];
    sq.writeUInt16LE(Math.round(((lon - x0) / (x1 - x0)) * 65535), k * 5);
    sq.writeUInt16LE(Math.round(((lat - y0) / (y1 - y0)) * 65535), k * 5 + 2);
    sq.writeUInt8(Math.max(0, Math.min(255, Math.round(((r - 0.6) / 0.8) * 255))), k * 5 + 4);
  }
  fs.writeFileSync(path.join(OUT, "scene.bin"), sq);
  fs.writeFileSync(path.join(OUT, "scene.json"), JSON.stringify({ n: m, bounds: pj.bounds, ratio: [0.6, 1.4], flags: [0.9, 0.985112, 1.072508], downsampled_from: pj.downsampled_from }));
  fs.writeFileSync(path.join(OUT, "field.json"), JSON.stringify({ n, bounds: pj.bounds, sampled_from: pj.count, every: 3, classes: cls, note: "class 3 = state value > 1.0725 x model (flag 2); 2 = > 0.9851 (flag 1); 1 = 0.90 to 0.985; 0 = below 0.90" }));
  fs.writeFileSync(path.join(OUT, "outline.json"), JSON.stringify(countyOutline(f32, pj.count, pj.bounds, zips)));
  console.log(`build-data: ${files.length} zips, ${nRows} parcels -> ${path.relative(ROOT, OUT)}`);
}

// The county's shape for the 3D scene, drawn from where the modeled homes are: every home marks a grid
// cell, the mask is closed (dilate 2, fill holes, erode 1), and the outer edge of the largest piece is
// traced and smoothed. It is the settled footprint of the county, not a legal boundary; the scene says so.
// Place labels are the postal towns, placed at the residential-weighted centre of their ZIPs.
export function countyOutline(f32, count, bounds, zips) {
  const [x0, y0, x1, y1] = bounds;
  const CELL = 0.0035;
  const W = Math.ceil((x1 - x0) / CELL) + 8;
  const H = Math.ceil((y1 - y0) / CELL) + 8;
  const g = new Uint8Array(W * H);
  for (let k = 0; k < count; k++) {
    const i = Math.floor((f32[k * 3] - x0) / CELL) + 4;
    const j = Math.floor((f32[k * 3 + 1] - y0) / CELL) + 4;
    g[j * W + i] = 1;
  }
  const morph = (src, r, grow) => {
    const out = new Uint8Array(W * H);
    for (let j = 0; j < H; j++)
      for (let i = 0; i < W; i++) {
        let hit = !grow;
        for (let dj = -r; dj <= r && hit !== grow; dj++)
          for (let di = -r; di <= r; di++) {
            if (di * di + dj * dj > r * r) continue;
            const a = i + di, b = j + dj;
            const v = a >= 0 && b >= 0 && a < W && b < H ? src[b * W + a] : 0;
            if (grow && v) { hit = true; break; }
            if (!grow && !v) { hit = false; break; }
          }
        out[j * W + i] = hit ? 1 : 0;
      }
    return out;
  };
  let m = morph(g, 2, true);
  // fill holes: anything empty that the outside cannot reach is land
  const outside = new Uint8Array(W * H);
  const stack = [0];
  outside[0] = 1;
  while (stack.length) {
    const p = stack.pop();
    const i = p % W, j = (p - i) / W;
    for (const [a, b] of [[i + 1, j], [i - 1, j], [i, j + 1], [i, j - 1]]) {
      if (a < 0 || b < 0 || a >= W || b >= H) continue;
      const q = b * W + a;
      if (!outside[q] && !m[q]) { outside[q] = 1; stack.push(q); }
    }
  }
  for (let p = 0; p < W * H; p++) m[p] = outside[p] ? 0 : 1;
  m = morph(m, 1, false);
  // directed cell edges with land on the left, chained into loops; keep the longest
  const next = new Map();
  const at = (i, j) => (i >= 0 && j >= 0 && i < W && j < H ? m[j * W + i] : 0);
  const key = (i, j) => j * (W + 1) + i;
  const add = (a, b) => (next.get(key(...a)) ?? next.set(key(...a), []).get(key(...a))).push(b);
  for (let j = 0; j < H; j++)
    for (let i = 0; i < W; i++) {
      if (!at(i, j)) continue;
      if (!at(i, j - 1)) add([i, j], [i + 1, j]);
      if (!at(i + 1, j)) add([i + 1, j], [i + 1, j + 1]);
      if (!at(i, j + 1)) add([i + 1, j + 1], [i, j + 1]);
      if (!at(i - 1, j)) add([i, j + 1], [i, j]);
    }
  let best = [];
  while (next.size) {
    const startKey = next.keys().next().value;
    const s = [startKey % (W + 1), Math.floor(startKey / (W + 1))];
    const loop = [s];
    let cur = s;
    for (;;) {
      const k = key(...cur);
      const outs = next.get(k);
      if (!outs?.length) break;
      const n = outs.pop();
      if (!outs.length) next.delete(k);
      if (n[0] === s[0] && n[1] === s[1]) break;
      loop.push(n);
      cur = n;
    }
    if (loop.length > best.length) best = loop;
  }
  // smooth the staircase (Chaikin, three passes), then thin to a sensible vertex count
  let pts = best.map(([i, j]) => [x0 + (i - 4) * CELL, y0 + (j - 4) * CELL]);
  for (let it = 0; it < 3; it++) {
    const o = [];
    for (let k = 0; k < pts.length; k++) {
      const a = pts[k], b = pts[(k + 1) % pts.length];
      o.push([a[0] * 0.75 + b[0] * 0.25, a[1] * 0.75 + b[1] * 0.25], [a[0] * 0.25 + b[0] * 0.75, a[1] * 0.25 + b[1] * 0.75]);
    }
    pts = o;
  }
  const step = Math.max(1, Math.round(pts.length / 900));
  const ring = pts.filter((_, k) => k % step === 0).map(([x, y]) => [+x.toFixed(5), +y.toFixed(5)]);
  const TOWNS = ["LAUREL", "BELTSVILLE", "COLLEGE PARK", "GREENBELT", "HYATTSVILLE", "BOWIE", "UPPER MARLBORO", "CAPITOL HEIGHTS", "OXON HILL", "FORT WASHINGTON", "CLINTON", "BRANDYWINE", "ACCOKEEK"];
  const places = TOWNS.map((town) => {
    const rows = zips.filter((z) => z.city === town && z.lat && z.n_residential >= 500);
    const n = rows.reduce((s, z) => s + z.n_residential, 0);
    if (!n) return null;
    const name = town.toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
    return { name, lat: +(rows.reduce((s, z) => s + z.lat * z.n_residential, 0) / n).toFixed(4), lon: +(rows.reduce((s, z) => s + z.lon * z.n_residential, 0) / n).toFixed(4) };
  }).filter(Boolean);
  return { ring, cell_deg: CELL, places, note: "Outline traced from the modeled homes (closed mask, smoothed); not a legal boundary. Places: postal towns at the residential-weighted centre of their ZIPs." };
}

if (import.meta.url === `file://${process.argv[1]}`) main();
