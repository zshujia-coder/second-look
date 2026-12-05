export function evidenceVisuals(evidence, scenario) {
  const valuation = evidence?.valuation;
  if (!valuation || ![
    valuation.state_full_cash_value, valuation.model_value, valuation.model_lo, valuation.model_hi,
  ].every(Number.isFinite)) return null;

  const baseline = { value: valuation.model_value, low: valuation.model_lo, high: valuation.model_hi };
  const alternate = scenario?.ok && scenario.acct === evidence.parcel.acct &&
    scenario.val_date === valuation.val_date && scenario.model_version === evidence.model_version &&
    scenario.state_value?.full_cash_value === valuation.state_full_cash_value && scenario.baseline_matches_published &&
    [scenario.scenario?.model_value, scenario.scenario?.model_lo, scenario.scenario?.model_hi].every(Number.isFinite)
    ? { value: scenario.scenario.model_value, low: scenario.scenario.model_lo, high: scenario.scenario.model_hi } : null;
  const sales = (evidence.comps ?? []).filter((sale) =>
    [sale.lat, sale.lon, sale.price_at_val_date].every(Number.isFinite) && sale.price_at_val_date > 0,
  );
  const parcel = evidence.parcel;
  return {
    acct: parcel.acct,
    date: valuation.val_date,
    state: valuation.state_full_cash_value,
    baseline,
    alternate,
    scenario: alternate ? scenario : null,
    median: evidence.comp_check?.median_price_at_val_date,
    home: [parcel.lon, parcel.lat].every(Number.isFinite) ? { lon: parcel.lon, lat: parcel.lat } : null,
    sales,
  };
}

// These transformations only place existing data on screen. Prices, gaps,
// percent changes, and all other homeowner figures come from the API.
export function rangePosition(data) {
  const values = [data.state, ...Object.values(data.baseline), ...Object.values(data.alternate ?? {})];
  if (Number.isFinite(data.median)) values.push(data.median);
  const low = Math.min(...values);
  const span = Math.max(Math.max(...values) - low, 1);
  return (v) => 3 + ((v - low) / span) * 94;
}

export function saleCoordinates(home, sales, state) {
  const longitudeScale = Math.cos(home.lat * Math.PI / 180);
  const points = sales.map((sale) => ({ sale,
    east: (sale.lon - home.lon) * longitudeScale,
    north: sale.lat - home.lat,
  }));
  const width = Math.max(0.0001, ...points.map((p) => Math.hypot(p.east, p.north)));
  const height = Math.max(1, state, ...sales.map((sale) => sale.price_at_val_date));
  return {
    stateHeight: state / height,
    points: points.map((p) => ({ sale: p.sale, x: p.east / width, y: p.north / width, z: p.sale.price_at_val_date / height })),
  };
}
