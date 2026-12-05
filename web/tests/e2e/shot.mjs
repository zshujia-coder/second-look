// Ad-hoc screenshot: node tests/e2e/shot.mjs <path> <out.png> [width] [full=1] [waitMs]
import { BASE, launch, scrollThrough } from "./browser.mjs";
const [path = "/", out = "shot.png", width = "1440", full = "1", wait = "2500"] = process.argv.slice(2);
const b = await launch();
const ctx = await b.newContext({ viewport: { width: +width, height: +width < 700 ? 852 : 900 }, deviceScaleFactor: 1 });
const page = await ctx.newPage();
const logs = [];
page.on("console", (m) => ["error", "warning"].includes(m.type()) && logs.push(m.type() + ": " + m.text().slice(0, 300)));
page.on("pageerror", (e) => logs.push("pageerror: " + String(e).slice(0, 300)));
await page.goto(BASE + path, { waitUntil: "networkidle" });
if (full === "1") await scrollThrough(page);
await page.waitForTimeout(+wait);
await page.screenshot({ path: out, fullPage: full === "1", timeout: 180_000 });
console.log(logs.length ? logs.join("\n") : "no console errors");
await b.close();
