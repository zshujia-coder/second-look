// axe-core on every route, desktop and mobile. Fails on any violation.
//   node tests/e2e/axe.mjs
import { createRequire } from "node:module";
import { readFile } from "node:fs/promises";
import { BASE, launch, scrollThrough } from "./browser.mjs";
import { routes } from "./routes.mjs";

const require = createRequire(import.meta.url);
const axeSrc = await readFile(require.resolve("axe-core/axe.min.js"), "utf8");
const b = await launch();
let bad = 0;
for (const vp of [{ width: 1440, height: 900 }, { width: 390, height: 844 }]) {
  const ctx = await b.newContext({ viewport: vp, reducedMotion: "reduce" });
  const page = await ctx.newPage();
  for (const [name, path] of await routes(page)) {
    await page.goto(BASE + path, { waitUntil: "networkidle" });
    await scrollThrough(page);
    await page.waitForTimeout(800);
    await page.addScriptTag({ content: axeSrc });
    const res = await page.evaluate(async () => {
      const r = await axe.run(document, { runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "best-practice"] } });
      return r.violations.map((v) => ({ id: v.id, impact: v.impact, n: v.nodes.length, help: v.help, targets: v.nodes.slice(0, 3).map((n) => n.target.join(" ")) }));
    });
    bad += res.length;
    console.log(`${res.length ? "FAIL" : "PASS"}  ${name} @${vp.width}`);
    for (const v of res) console.log(`      ${v.impact} ${v.id} ×${v.n}: ${v.help}\n        ${v.targets.join("\n        ")}`);
  }
  await ctx.close();
}
await b.close();
console.log(bad ? `\n${bad} violation group(s)` : "\naxe clean on every route");
process.exit(bad ? 1 : 0);
