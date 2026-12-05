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
  console.log(`build-data: ${files.length} zips, ${nRows} parcels -> ${path.relative(ROOT, OUT)}`);
}

if (import.meta.url === `file://${process.argv[1]}`) main();
