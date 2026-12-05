import assert from "node:assert/strict";
import { writeFile } from "node:fs/promises";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { StreamableHTTPClientTransport } from "@modelcontextprotocol/sdk/client/streamableHttp.js";
import { receiptKey } from "../src/confirmation.js";
import { SITE } from "../src/upstream.js";

const endpoint = new URL(process.env.SL_MCP_URL ?? "http://127.0.0.1:8787/mcp");
const fixtureDate = "2026-12-05";
async function fromSite(path, args = {}) {
  const url = new URL(`/api/${path}`, SITE);
  for (const [k, v] of Object.entries(args)) url.searchParams.set(k, v);
  const response = await fetch(url);
  return response.json();
}

const client = new Client({ name: "second-look-parity", version: "1.0.0" });
await client.connect(new StreamableHTTPClientTransport(endpoint));
const transcript = {
  surface: "MCP Streamable HTTP client, not ChatGPT", captured_at: new Date().toISOString(), endpoint: endpoint.href,
  site: await fromSite("version"), fixture_date: fixtureDate, calls: [],
};

async function call(name, args, receipt) {
  const response = await client.callTool({ name, arguments: args, ...(receipt ? { _meta: { [receiptKey]: receipt } } : {}) });
  transcript.calls.push({ name, arguments: args, widget_confirmation_receipt: receipt ? "present, omitted from evidence" : "absent", structuredContent: response.structuredContent, content: response.content });
  return response;
}

try {
  const inputs = [
    { address: "7113 Sunrise Dr", acct: "17020093997", zip: "20706", area: 1100, record: [1364, 443500, 379700, 517900], changed: [1100, 417300, 357300, 487300], delta: [-26200, -5.9], state: 446900, gap: [3400, 29600], reading: ["material", "error_review"] },
    { address: "5010 Edgewood Rd", acct: "17010004275", zip: "20740", area: 760, record: [816, 422100, 361500, 493000], changed: [760, 422900, 362100, 493900], delta: [800, 0.2], state: 430900, gap: [8800, 8000], reading: ["small", null] },
  ];
  for (const c of inputs) {
    const search = (await call("find_home", { q: c.address })).structuredContent.search;
    assert.deepEqual(search, await fromSite("search", { q: c.address }));
    assert.equal(search.candidates.length, 1);
    assert.deepEqual([search.candidates[0].acct, search.candidates[0].zip], [c.acct, c.zip]);
    const rejected = await call("test_living_area", { acct: c.acct, living_area_sqft: c.area });
    assert.equal(rejected.structuredContent.scenario.error, "confirmation_required");
    const selection = { acct: c.acct, zip: c.zip };
    const home = await call("check_home", selection);
    const directEvidence = await fromSite("parcel", { ...selection, today: fixtureDate });
    assert.deepEqual(home.structuredContent.evidence, directEvidence);
    if (c.area === 1100) {
      assert.equal(directEvidence.routes.ask.question, "What date is printed on your assessment notice?");
      assert.equal(directEvidence.routes.steps.find((r) => r.id === "notice_appeal").deadline, null);
      assert.match(home.content[1].text, /worksheet[\s\S]*1,100[\s\S]*264/);
      assert.match(home.content[2].text, /appraisal[\s\S]*1,100[\s\S]*264/);
      const recorded = await call("test_living_area", { acct: c.acct, living_area_sqft: 1364 }, home._meta[receiptKey]);
      assert.equal(recorded.structuredContent.scenario.error, "confirmation_required");
    }
    const args = { acct: c.acct, living_area_sqft: c.area };
    const tested = (await call("test_living_area", args, home._meta[receiptKey])).structuredContent;
    assert.deepEqual(tested, { evidence: directEvidence, scenario: await fromSite("scenario", args) });
    const sc = tested.scenario;
    const values = (v) => [v.living_area_sqft, v.model_value, v.model_lo, v.model_hi];
    assert.deepEqual(values(sc.record), c.record);
    assert.deepEqual(values(sc.scenario), c.changed);
    assert.deepEqual([sc.change.value, sc.change.pct], c.delta);
    assert.deepEqual([sc.state_value.full_cash_value, tested.evidence.valuation.state_full_cash_value], [c.state, c.state]);
    assert.deepEqual([sc.gap.state_minus_record, sc.gap.state_minus_scenario], c.gap);
    assert.deepEqual([sc.reading.size, sc.reading.route_hint], c.reading);
    assert.equal(sc.baseline_matches_published, true);
    assert.equal(sc.model_version, "avm-a-2026-12-05");
    if (c.area === 760) assert.match(sc.warnings.join(" "), /moved the other way/);
  }
  for (const [q, outside] of [["6100 Westchester Park Dr", false], ["1600 Pennsylvania Ave NW, Washington DC 20500", true]]) {
    const r = (await call("find_home", { q })).structuredContent.search;
    assert.deepEqual(r, await fromSite("search", { q }));
    assert.equal(r.outside, outside);
    assert.ok(outside ? r.candidates.length === 0 && r.note : r.candidates.length > 1);
  }
  const badDate = { acct: "17020093997", zip: "20706", notice_date: "bad-date" };
  const conflict = (await call("check_home", badDate)).structuredContent.evidence;
  assert.deepEqual(conflict, await fromSite("parcel", { ...badDate, today: fixtureDate }));
  assert.ok(conflict.routes.conflicts.length && conflict.routes.ask.question);
  transcript.outcome = "pass";
} catch (error) {
  transcript.outcome = "fail";
  transcript.failure = String(error).slice(0, 2000);
  throw error;
} finally {
  await client.close();
  const file = process.env.SL_EVIDENCE_FILE ?? "evidence/mcp-http-parity.json";
  await writeFile(file, `${JSON.stringify(transcript, null, 2)}\n`);
  console.log(`${transcript.outcome}: ${transcript.calls.length} calls captured in ${file}`);
}
