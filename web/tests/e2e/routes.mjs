import { BASE } from "./browser.mjs";

/** Every route, with the result pages resolved from the live "Try a real example" pick (never a hard-coded account). */
export async function routes(page) {
  await page.goto(BASE + "/", { waitUntil: "networkidle" });
  await page.getByRole("button", { name: /Try a real example/ }).click();
  await page.waitForURL(/\/home\/\d{5}\/\d+/, { timeout: 60000 });
  const home = new URL(page.url()).pathname;
  return [
    ["landing", "/"],
    ["result", home],
    ["packet", home + "/packet"],
    ["evidence", "/evidence"],
    ["map", "/map"],
    ["method", "/method"],
    ["404", "/no-such-page"],
  ];
}
