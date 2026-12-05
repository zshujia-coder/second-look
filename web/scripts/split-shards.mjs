#!/usr/bin/env node
/**
 * Derives smaller files from the pipeline's parcels/<zip>.json so the browser never downloads a
 * whole 9 MB shard. It only REARRANGES the pipeline's rows (no value is computed or changed):
 *
 *   public/split/manifest.json          { v, generated_from, zips: { "<zip>": { chunks, rows } } }
 *   public/split/idx/<zip>.json         search index: { zip, cols, rows } with acct, addr, use, assess_cur, flag
 *   public/split/acct/<zip>/<k>.json    a shard in the CONTRACT format holding the parcels whose
 *                                       account number % chunks == k, plus only the sales their comps
 *                                       cite, with comps re-indexed into that smaller sales array.
 *
 * Output goes to public/split/ (never public/data/, which belongs to the pipeline).
 * Run: node scripts/split-shards.mjs   (also runs before `next build`).
 */
import fs from "node:fs";
import path from "node:path";

const ROOT = path.resolve(import.meta.dirname, "..");
const SRC = path.join(ROOT, "public/data/parcels");
const OUT = path.join(ROOT, "public/split");
const TARGET_BYTES = 350_000;
const IDX_COLS = ["acct", "addr", "use", "assess_cur", "flag"];

if (!fs.existsSync(SRC)) {
  console.log("split-shards: public/data/parcels not found; nothing to split (the app falls back to full shards).");
  process.exit(0);
}

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, "idx"), { recursive: true });

const manifest = { v: 1, generated_at: new Date().toISOString(), generated_from: "public/data/parcels/*.json", zips: {} };
let files = 0;
for (const f of fs.readdirSync(SRC).filter((x) => /^\d{5}\.json$/.test(x)).sort()) {
  const raw = fs.readFileSync(path.join(SRC, f), "utf8");
  const s = JSON.parse(raw);
  const col = Object.fromEntries(s.cols.map((c, i) => [c, i]));
  for (const c of ["acct", "addr", "comps"]) if (col[c] == null) throw new Error(`${f}: column ${c} missing`);

  // search index
  const idxRows = s.rows.map((r) => IDX_COLS.map((c) => (col[c] == null ? null : r[col[c]])));
  fs.writeFileSync(path.join(OUT, "idx", f), JSON.stringify({ zip: s.zip, cols: IDX_COLS, rows: idxRows }));

  // account chunks
  const chunks = Math.max(1, Math.ceil(Buffer.byteLength(raw) / TARGET_BYTES));
  const buckets = Array.from({ length: chunks }, () => []);
  for (const r of s.rows) buckets[bucketOf(String(r[col.acct]), chunks)].push(r);
  const dir = path.join(OUT, "acct", s.zip);
  fs.mkdirSync(dir, { recursive: true });
  buckets.forEach((rows, k) => {
    const used = new Map();
    const sales = [];
    const out = rows.map((r) => {
      const comps = Array.isArray(r[col.comps]) ? r[col.comps] : [];
      const re = comps.map((i) => {
        if (!used.has(i)) {
          used.set(i, sales.length);
          sales.push(s.sales[i]);
        }
        return used.get(i);
      });
      const copy = r.slice();
      copy[col.comps] = re;
      return copy;
    });
    fs.writeFileSync(path.join(dir, `${k}.json`), JSON.stringify({ zip: s.zip, cols: s.cols, rows: out, sales_cols: s.sales_cols, sales, generated_at: s.generated_at ?? null, split: { chunk: k, of: chunks } }));
    files++;
  });
  manifest.zips[s.zip] = { chunks, rows: s.rows.length };
}
fs.writeFileSync(path.join(OUT, "manifest.json"), JSON.stringify(manifest));
console.log(`split-shards: ${Object.keys(manifest.zips).length} zips → ${files} account chunks + search indexes in public/split/`);

/** Same function as src/lib/split.ts: the last 6 digits of the account number, mod chunks. */
function bucketOf(acct, chunks) {
  const n = parseInt(acct.replace(/\D/g, "").slice(-6) || "0", 10);
  return n % chunks;
}
