import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import { evidenceVisuals, rangePosition, saleCoordinates } from "../src/visual-data.js";

const fixture = async (name) => JSON.parse(await readFile(new URL(`../../web/public/card/fixtures/${name}.json`, import.meta.url), "utf8"));

test("the evidence explorer carries the assessment, intervals, and signed gaps from the same API record", async () => {
  const evidence = await fixture("sunrise-evidence");
  const scenario = await fixture("sunrise-scenario-1100");
  const before = evidenceVisuals(evidence);
  const data = evidenceVisuals(evidence, scenario);
  assert.equal(before.alternate, null);
  assert.equal(data.state, before.state);
  assert.deepEqual(data.baseline, { value: 443500, low: 379700, high: 517900 });
  assert.deepEqual(data.alternate, { value: 417300, low: 357300, high: 487300 });
  assert.deepEqual(data.scenario.gap, scenario.gap);
  assert.equal(data.median, evidence.comp_check.median_price_at_val_date);
  assert.deepEqual(data.sales, evidence.comps);
  assert.equal(evidenceVisuals(evidence, { ...scenario, model_version: "wrong" }).alternate, null);
  assert.equal(evidenceVisuals(evidence, { ...scenario, state_value: { full_cash_value: 1 } }).alternate, null);
  assert.equal(evidenceVisuals(evidence, { ...scenario, baseline_matches_published: false }).alternate, null);
  assert.equal(evidenceVisuals({ ...evidence, valuation: null }), null);
});

test("chart projections share a scale and preserve ordering of nearby sale prices", async () => {
  const data = evidenceVisuals(await fixture("sunrise-evidence"), await fixture("sunrise-scenario-1100"));
  const x = rangePosition(data);
  assert.ok(x(data.alternate.low) < x(data.baseline.low));
  assert.ok(x(data.state) < x(data.baseline.high));
  assert.ok(x(data.alternate.low) >= 0 && x(data.baseline.high) <= 100);
  const scene = saleCoordinates(data.home, data.sales, data.state);
  assert.deepEqual(scene.points.map((p) => p.sale), data.sales);
  assert.ok(scene.points.every((p) => (p.sale.price_at_val_date >= data.state) === (p.z >= scene.stateHeight)));
  const sameLocation = saleCoordinates(data.home, [{ ...data.home, price_at_val_date: data.state }], data.state);
  assert.deepEqual([sameLocation.points[0].x, sameLocation.points[0].y, sameLocation.points[0].z], [0, 0, 1]);
});
