import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { confirmationReceipts, receiptKey } from "../src/confirmation.js";
import { createSecondLook } from "../src/mcp.js";

const fixture = async (name) => JSON.parse(await readFile(new URL(`../../web/public/card/fixtures/${name}.json`, import.meta.url), "utf8"));
const source = async (name) => readFile(new URL(`../../web/public/demo-docs/${name}.html`, import.meta.url), "utf8");

test("MCP preserves values and requires a widget receipt before sending any scenario request", async (t) => {
  const cases = {
    "17020093997": { evidence: await fixture("sunrise-evidence"), scenario: await fixture("sunrise-scenario-1100") },
    "17010004275": { evidence: await fixture("edgewood-evidence"), scenario: await fixture("edgewood-scenario-760") },
  };
  const search = await fixture("search-westchester-507");
  const docs = {
    "/demo-docs/sunrise-dr-measurement.html": await source("sunrise-dr-measurement"),
    "/demo-docs/sunrise-dr-appraisal-excerpt.html": await source("sunrise-dr-appraisal-excerpt"),
    "/demo-docs/edgewood-rd-measurement.html": await source("edgewood-rd-measurement"),
  };
  const urls = [];
  const fetcher = async (url) => {
    url = new URL(url);
    urls.push(url);
    if (url.pathname in docs) return new Response(docs[url.pathname]);
    const acct = url.searchParams.get("acct");
    if (url.pathname === "/api/search") return Response.json(search);
    if (url.pathname === "/api/parcel") return Response.json(cases[acct].evidence);
    if (url.pathname === "/api/scenario") return Response.json(cases[acct].scenario);
    throw new Error(`Unexpected URL: ${url}`);
  };
  const server = createSecondLook({ fetcher, today: "2026-12-05" });
  const client = new Client({ name: "second-look-test", version: "1.0.0" });
  const [a, b] = InMemoryTransport.createLinkedPair();
  await server.connect(a);
  await client.connect(b);
  t.after(async () => { await client.close(); await server.close(); });

  const call = (name, args, receipt) => client.callTool({ name, arguments: args, ...(receipt ? { _meta: { [receiptKey]: receipt } } : {}) });
  const tools = (await client.listTools()).tools;
  assert.deepEqual(tools.map((tool) => tool.name), ["find_home", "check_home", "test_living_area"]);
  assert.deepEqual(tools[2]._meta.ui.visibility, ["app"]);
  assert.deepEqual(Object.keys(tools[2].inputSchema.properties), ["acct", "living_area_sqft"]);
  const widget = (await client.readResource({ uri: tools[0]._meta["openai/outputTemplate"] })).contents[0];
  assert.equal(widget.mimeType, "text/html+skybridge");
  assert.match(widget.text, /second-look-card\.js/);
  assert.match(widget.text, /fromOpenAI/);
  assert.deepEqual(widget._meta["openai/widgetCSP"].resource_domains, ["https://second-look-flax.vercel.app"]);

  const found = await call("find_home", { q: search.query });
  assert.deepEqual(found.structuredContent, { search });
  assert.equal(urls.filter((u) => u.pathname === "/api/parcel").length, 0);

  const rejected = await call("test_living_area", { acct: "17020093997", living_area_sqft: 1100 });
  assert.equal(rejected.structuredContent.scenario.error, "confirmation_required");
  const home = await call("check_home", { acct: "17020093997", zip: "20706", notice_date: "2026-12-01" });
  assert.deepEqual(home.structuredContent, { evidence: cases["17020093997"].evidence, scenario: null });
  assert.match(home.content[1].text, /worksheet[\s\S]*1,100[\s\S]*264/);
  assert.match(home.content[2].text, /appraisal[\s\S]*1,100[\s\S]*264/);
  assert.doesNotMatch(home.content.slice(1).map((c) => c.text).join(""), /\?sqft=|Why this document|44 × 25/);
  const receipt = home._meta[receiptKey];
  assert.ok(receipt);
  assert.doesNotMatch(JSON.stringify(home.structuredContent), /confirmation-receipt/);
  const wrongHome = await call("test_living_area", { acct: "17010004275", living_area_sqft: 760 }, receipt);
  const sameSize = await call("test_living_area", { acct: "17020093997", living_area_sqft: 1364 }, receipt);
  assert.equal(wrongHome.structuredContent.scenario.error, "confirmation_required");
  assert.equal(sameSize.structuredContent.scenario.error, "confirmation_required");
  assert.equal(urls.filter((u) => u.pathname === "/api/scenario").length, 0);

  const result = await call("test_living_area", { acct: "17020093997", living_area_sqft: 1100 }, receipt);
  assert.deepEqual(result.structuredContent, cases["17020093997"]);
  const parcelCall = urls.filter((u) => u.pathname === "/api/parcel").at(-1);
  assert.equal(parcelCall.searchParams.get("today"), "2026-12-05");
  assert.equal(parcelCall.searchParams.get("zip"), "20706");
  assert.equal(parcelCall.searchParams.get("notice_date"), "2026-12-01");

  const edge = await call("check_home", { acct: "17010004275", zip: "20740" });
  assert.match(edge.content[1].text, /interior[\s\S]*760/);
  const comparison = await call("test_living_area", { acct: "17010004275", living_area_sqft: 760 }, edge._meta[receiptKey]);
  assert.deepEqual(comparison.structuredContent, cases["17010004275"]);
  assert.match(comparison.structuredContent.scenario.warnings.join(" "), /moved the other way/);
});

test("receipts reject edits, expired widget state and a different property", () => {
  let now = 0;
  const receipts = confirmationReceipts("unit-test-only", () => now);
  const value = receipts.issue({ acct: "17020093997", zip: "20706" }, 1364);
  assert.equal(receipts.verify(value, "17020093997").recordedArea, 1364);
  const [payload, signature] = value.split(".");
  assert.equal(receipts.verify(`${payload}A.${signature}`, "17020093997"), null);
  assert.equal(receipts.verify(value, "17010004275"), null);
  now += 16 * 60_000;
  assert.equal(receipts.verify(value, "17020093997"), null);
});
