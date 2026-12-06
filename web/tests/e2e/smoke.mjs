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
await page.locator('svg[aria-label^="Map of Prince George"]').waitFor({ timeout: 30000 });
ok(await page.locator('svg[aria-label^="Map of Prince George"] path').count() > 20, "/ draws the county product map from the real zip geometry");
await page.getByRole("link", { name: /^Open the example home/ }).waitFor({ timeout: 30000 });
ok(true, "/ hero shows the live example result card");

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
await page.locator("#equity, [id*=equity]").first().waitFor({ timeout: 30000 });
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

// 7. the guide (GUIDE.md): tracker, search coaching, opt-in tour across pages, checklist, glossary, offer rules
{
  const g = await b.newContext({ viewport: { width: 1280, height: 860 } });
  const gp = await g.newPage();
  gp.on("pageerror", (e) => errors.push(`${gp.url()} :: pageerror ${String(e).slice(0, 240)}`));
  await gp.goto(BASE + "/", { waitUntil: "networkidle" });
  const journey = gp.locator('[data-guide="journey"]');
  ok(await journey.isVisible(), "guide: landing shows the 4-step tracker");
  ok((await journey.locator('[aria-current="step"]').innerText()).includes("Find your home"), "guide: landing tracker is on step 1");
  await gp.waitForTimeout(2500);
  ok((await gp.locator("[data-guide-offer]").count()) === 0, "guide: no auto-offer under automation (navigator.webdriver)");

  const box = gp.getByRole("combobox").first();
  await box.click();
  await box.fill("zzqxw");
  await gp.getByText(/No Prince George's County street matches/).waitFor({ timeout: 10000 });
  ok(await gp.getByText(/Type just the street name/).isVisible(), "guide: no-match state says what to try next");
  await box.fill("baltimore ave 20740");
  await gp.getByRole("option").first().waitFor({ timeout: 15000 });
  await gp.keyboard.press("Enter");
  await gp.getByText(/type your house number to jump to it/i).waitFor({ timeout: 15000 });
  ok(true, "guide: after picking the street, the list asks for the house number");
  ok(/Now your house number/.test(await gp.locator("[data-guide-coach]").innerText()), "guide: the coaching line moves to step 2");
  await gp.keyboard.press("Escape");
  await gp.keyboard.press("Escape");

  // opt-in tour on the landing page, handed over to the result page by "Open an example"
  await gp.goto(BASE + "/", { waitUntil: "networkidle" });
  await gp.getByRole("button", { name: "Show me how it works" }).first().click();
  const cm = gp.locator("[data-guide-coachmark]");
  await cm.waitFor({ timeout: 10000 });
  ok(/1 of 3/.test(await cm.innerText()), "guide: landing tour opens at 1 of 3");
  ok(await gp.evaluate(() => document.activeElement?.closest("[data-guide-coachmark]") != null), "guide: focus moves into the coach mark");
  await gp.keyboard.press("ArrowRight");
  await gp.keyboard.press("ArrowRight");
  await gp.waitForTimeout(400);
  ok(/3 of 3/.test(await cm.innerText()), "guide: arrow keys step the tour");
  await cm.getByRole("button", { name: "Open an example" }).click();
  await gp.waitForURL(/\/home\/\d{5}\/\d+/, { timeout: 30000 });
  await cm.waitFor({ timeout: 20000 });
  const total = Number((await cm.innerText()).match(/1 of (\d+)/)?.[1] ?? 0);
  ok(total >= 6, `guide: result tour continues after the hand-over (${total} stops)`);
  let lit = 0;
  for (let i = 1; i <= total; i++) {
    await gp.waitForTimeout(700);
    const inView = await gp.evaluate(() => {
      const r = document.querySelector("[data-guide-spotlight]")?.getBoundingClientRect();
      return !!r && r.bottom > 0 && r.top < innerHeight && r.width > 0;
    });
    if (inView) lit++;
    const btn = cm.getByRole("button", { name: i === total ? "Finish" : "Next" });
    await btn.click();
  }
  ok(lit === total, `guide: every tour stop spotlights a visible target (${lit}/${total})`);
  await gp.waitForTimeout(400);
  ok((await cm.count()) === 0, "guide: Finish closes the tour");
  const stored = await gp.evaluate(() => JSON.parse(localStorage.getItem("secondlook.guide.v1") || "{}"));
  ok(stored.seen?.includes("result") && stored.seen?.includes("landing"), "guide: finished tours are remembered");

  // tour stops on Esc
  await gp.getByRole("button", { name: /Show me how it works/ }).first().click();
  await cm.waitFor({ timeout: 10000 });
  await gp.keyboard.press("Escape");
  await gp.waitForTimeout(400);
  ok((await cm.count()) === 0, "guide: Esc ends the tour");

  // the sticky bar follows the reader; next-step CTA scrolls to the evidence
  await gp.evaluate(() => window.scrollTo(0, 0));
  await gp.waitForTimeout(500);
  const bar = gp.locator("[data-guide-bar]");
  ok((await bar.locator('[aria-current="step"]').innerText()).includes("Read the verdict"), "guide: result bar starts at step 2");
  await bar.getByRole("button", { name: /Next/ }).click();
  await gp.waitForTimeout(1500);
  ok((await bar.locator('[aria-current="step"]').innerText()).includes("Check the evidence"), "guide: the bar's next action moves to step 3");
  ok((await gp.locator("[data-guide-next]").count()) >= 3, "guide: sections end with a next-step action");

  // jargon popover
  await gp.locator("[data-guide-terms]").first().getByRole("button").first().click();
  ok(await gp.getByRole("dialog").filter({ hasText: /SDAT/ }).first().isVisible(), "guide: a jargon chip opens its plain definition");
  await gp.keyboard.press("Escape");

  // checklist persists
  const list = gp.locator('[data-guide="checklist"]');
  ok(/January 4/.test(await gp.locator("#appeal").innerText()), "#appeal still names January 4");
  const first = list.getByRole("checkbox").first();
  await first.check();
  await gp.waitForTimeout(200);
  const doneText = await list.getByText(/\d of \d done/).innerText();
  await gp.reload({ waitUntil: "networkidle" });
  await list.waitFor({ timeout: 30000 });
  ok((await list.getByRole("checkbox").first().isChecked()) && /^1 of/.test(doneText), "guide: checklist ticks survive a reload");

  // packet page: step 3, next action
  await gp.goto(gp.url().replace(/[?#].*$/, "") + "/packet", { waitUntil: "networkidle" });
  ok(await gp.getByRole("link", { name: /Next: file the appeal/ }).isVisible(), "guide: packet page shows the next step");
  await g.close();

  // the first-visit offer for a real (non-automated) browser: once, then remembered; never with ?tour=0
  const h = await b.newContext({ viewport: { width: 1280, height: 860 } });
  await h.addInitScript(() => Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false }));
  const hp = await h.newPage();
  await hp.goto(BASE + "/?tour=0", { waitUntil: "networkidle" });
  await hp.waitForTimeout(2500);
  ok((await hp.locator("[data-guide-offer]").count()) === 0, "guide: ?tour=0 suppresses the offer");
  await hp.goto(BASE + "/", { waitUntil: "networkidle" });
  await hp.locator("[data-guide-offer]").waitFor({ timeout: 8000 });
  ok(true, "guide: a first-time human visitor is offered the tour");
  await hp.locator("[data-guide-offer]").getByRole("button", { name: "No thanks" }).click();
  await hp.reload({ waitUntil: "networkidle" });
  await hp.waitForTimeout(2500);
  ok((await hp.locator("[data-guide-offer]").count()) === 0, "guide: a dismissed offer stays dismissed");
  await h.close();
}

const real = errors.filter((e) => !/no-such-page/.test(e));
ok(real.length === 0, `no console errors${real.length ? ":\n  " + real.join("\n  ") : ""}`);
await b.close();
console.log(fails.length ? `\n${fails.length} failed` : "\nall smoke checks passed");
process.exit(fails.length ? 1 : 0);
