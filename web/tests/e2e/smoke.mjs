// Smoke test against a running server (npm run dev, or npm run build && npm start).
//   node tests/e2e/smoke.mjs        BASE=http://localhost:3417 by default
// Uses a REAL 20740 address, chosen at run time from the shipped index (never hard-coded).
import { readFile } from "node:fs/promises";
import { BASE, launch } from "./browser.mjs";

const IGNORE = [/GL Driver Message/, /GPU stall/, /WebGL/i, /Download the React DevTools/];
const fails = [];
const ok = (cond, msg) => {
  console.log(`${cond ? "PASS" : "FAIL"}  ${msg}`);
  if (!cond) fails.push(msg);
};

// a real modelled home whose house number is unique on its street
const idx = JSON.parse(await readFile(new URL("../../public/split/idx/20740.json", import.meta.url), "utf8"));
const col = Object.fromEntries(idx.cols.map((c, i) => [c, i]));
const rows = idx.rows.filter((r) => r[col.flag] != null && /^\d+ [A-Z]/.test(r[col.addr]) && !/ (UNIT|APT|#)/.test(r[col.addr]));
const count = new Map();
for (const r of rows) count.set(r[col.addr], (count.get(r[col.addr]) ?? 0) + 1);
const home = rows.find((r) => count.get(r[col.addr]) === 1 && r[col.flag] === 2) ?? rows.find((r) => count.get(r[col.addr]) === 1);
if (!home) throw new Error("no usable 20740 home in public/split/idx/20740.json (run the split script)");
const [acct, addr] = [home[col.acct], home[col.addr]];
console.log(`address under test: ${addr}, 20740 (acct ${acct})`);

const b = await launch();
const ctx = await b.newContext({ viewport: { width: 1280, height: 860 } });
const page = await ctx.newPage();
const errors = [];
page.on("console", (m) => m.type() === "error" && !IGNORE.some((r) => r.test(m.text())) && errors.push(`${page.url()} :: ${m.text().slice(0, 240)}`));
page.on("pageerror", (e) => errors.push(`${page.url()} :: pageerror ${String(e).slice(0, 240)}`));

// 1. landing
await page.goto(BASE + "/", { waitUntil: "networkidle" });
ok((await page.locator("h1").first().innerText()).length > 0, "/ renders a headline");
ok(await page.locator("canvas").count() > 0, "/ mounts the WebGL parcel field");

// 2. search: type the address, choose the street; a unique house number opens the result directly
const input = page.getByRole("combobox").first();
await input.click();
await input.fill(`${addr.toLowerCase()} 20740`);
await page.getByRole("option").first().waitFor({ timeout: 15000 });
await page.keyboard.press("Enter");
await page.waitForURL(new RegExp(`/home/20740/${acct}`), { timeout: 30000 });
ok(true, `search "${addr} 20740" opens /home/20740/${acct}`);

// 3. result page
await page.getByRole("heading", { level: 1 }).waitFor({ timeout: 30000 });
await page.getByRole("slider").first().waitFor({ timeout: 30000 });
const h1 = await page.getByRole("heading", { level: 1 }).innerText();
ok(h1.toUpperCase().includes(addr.split(" ")[0]), `result headline names the home (${h1.replace(/\s+/g, " ")})`);
ok(await page.getByText(/not an appraisal/i).count() > 0, "result page says it is not an appraisal");
ok(await page.getByText(/confirm on SDAT/i).count() > 0, "homestead panel carries the inferred-codes caveat");
const slider = page.getByRole("slider").first();
const before = await slider.getAttribute("aria-valuenow");
await slider.focus();
for (let i = 0; i < 10; i++) await page.keyboard.press("ArrowRight");
await page.waitForTimeout(300);
const after = await slider.getAttribute("aria-valuenow");
ok(before !== after, `what-if slider moves (${before} → ${after})`);

// 4. evidence
await page.goto(BASE + "/evidence", { waitUntil: "networkidle" });
await page.getByText(/FIG 7/).waitFor({ timeout: 30000 });
ok(await page.locator(".recharts-surface").count() >= 4, "/evidence draws its charts");

// 5. map: hover a zip shows the tooltip, a list click selects it
await page.goto(BASE + "/map", { waitUntil: "networkidle" });
await page.locator(".maplibregl-canvas").waitFor({ timeout: 30000 });
await page.waitForTimeout(1500);
const box = await page.locator(".maplibregl-canvas").boundingBox();
let tip = false;
for (const [fx, fy] of [[0.5, 0.5], [0.45, 0.4], [0.55, 0.6], [0.4, 0.3]]) {
  await page.mouse.move(box.x + box.width * fx, box.y + box.height * fy);
  await page.waitForTimeout(250);
  if (await page.getByText(/Click to zoom/).count()) {
    tip = true;
    break;
  }
}
ok(tip, "/map hover shows a tooltip");
await page.getByRole("tab", { name: "% flagged" }).click();
await page.getByRole("complementary", { name: "Zip code figures" }).getByRole("button").first().click();
ok(await page.getByText("Likely over-assessed").count() > 0, "/map selecting a zip lists its figures");

// 6. method + 404
await page.goto(BASE + "/method", { waitUntil: "networkidle" });
ok(await page.locator("#limits li").count() >= 5, "/method lists the limitations");
const r404 = await page.goto(BASE + "/no-such-page", { waitUntil: "networkidle" });
ok(r404?.status() === 404, "unknown route returns 404");

const real = errors.filter((e) => !/no-such-page/.test(e));
ok(real.length === 0, `no console errors${real.length ? ":\n  " + real.join("\n  ") : ""}`);
await b.close();
console.log(fails.length ? `\n${fails.length} failed` : "\nall smoke checks passed");
process.exit(fails.length ? 1 : 0);
