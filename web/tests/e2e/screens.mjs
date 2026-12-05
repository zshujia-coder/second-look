// Full-page screenshots of every route at desktop and mobile → tests/screens/<route>-<desktop|mobile>.png
//   node tests/e2e/screens.mjs
import { mkdir } from "node:fs/promises";
import { BASE, launch, scrollThrough } from "./browser.mjs";
import { routes } from "./routes.mjs";

const out = new URL("../screens/", import.meta.url);
await mkdir(out, { recursive: true });
const b = await launch();
for (const [tag, vp, dpr] of [["desktop", { width: 1440, height: 900 }, 1], ["mobile", { width: 390, height: 844 }, 1]]) {
  const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: dpr, isMobile: tag === "mobile", hasTouch: tag === "mobile" });
  const page = await ctx.newPage();
  for (const [name, path] of await routes(page)) {
    await page.goto(BASE + path, { waitUntil: "networkidle" });
    await scrollThrough(page);
    await page.waitForTimeout(name === "landing" ? 3500 : 1500);
    const file = new URL(`${name}-${tag}.png`, out);
    await page.screenshot({ path: file.pathname, fullPage: true, timeout: 180_000 });
    console.log(file.pathname);
  }
  await ctx.close();
}
await b.close();
