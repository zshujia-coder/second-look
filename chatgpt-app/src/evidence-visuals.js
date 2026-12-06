import { evidenceVisuals, rangePosition, saleCoordinates } from "./visual-data.js";
import css from "./evidence-visuals.css";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD", minimumFractionDigits: 0, maximumFractionDigits: 20 });
const dollars = (value) => usd.format(value).replace("-", "−");
const signed = (value) => value > 0 ? `+${dollars(value)}` : dollars(value);

function element(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function action(text, callback) {
  const button = element("button", null, text);
  button.type = "button";
  button.addEventListener("click", callback);
  return button;
}

function renderRanges(panel, data) {
  const place = rangePosition(data);
  const caption = element("p", "sl-viz-caption", `Values as of ${data.date}. The dashed line marks the state assessment.`);
  const anchor = element("div", "sl-viz-top sl-viz-legend");
  anchor.append(element("b", null, "State assessment"), element("span", "sl-viz-number", dollars(data.state)));
  panel.append(caption, anchor);

  const plots = [["Model using recorded area", data.baseline, ""]];
  if (data.alternate) plots.push(["Model using confirmed area", data.alternate, "sl-viz-alt"]);
  for (const [name, values, variant] of plots) {
    const row = element("section", `sl-viz-range ${variant}`);
    const label = element("div", "sl-viz-top");
    label.append(element("b", null, name), element("span", "sl-viz-number", dollars(values.value)));
    const track = element("div", "sl-viz-track");
    track.setAttribute("aria-hidden", "true");
    const band = element("span", "sl-viz-interval");
    band.style.left = `${place(values.low)}%`;
    band.style.right = `${100 - place(values.high)}%`;
    const estimate = element("span", "sl-viz-dot");
    estimate.style.left = `${place(values.value)}%`;
    const state = element("span", "sl-viz-state");
    state.style.left = `${place(data.state)}%`;
    track.append(band, estimate, state);
    const bounds = element("div", "sl-viz-bounds sl-viz-caption");
    bounds.append(element("span", null, "80% model range"), element("span", "sl-viz-number", `${dollars(values.low)} to ${dollars(values.high)}`));
    row.append(label, track, bounds);
    panel.append(row);
  }

  if (Number.isFinite(data.median)) {
    const median = element("div", "sl-viz-top sl-viz-caption");
    median.append(element("span", null, "Nearby sales median at valuation date"), element("span", "sl-viz-number", dollars(data.median)));
    panel.append(median);
  }
  const math = element("div", "sl-viz-formula");
  math.append(element("b", null, "State assessment − model estimate = gap"));
  if (data.scenario?.gap) {
    const g = data.scenario.gap;
    math.append(element("p", "sl-viz-number", `${signed(g.state_minus_record)} before → ${signed(g.state_minus_scenario)} after`));
    const inside = (r) => r.low <= data.state && data.state <= r.high;
    if (inside(data.baseline) && inside(data.alternate)) {
      math.append(element("p", null, "The state assessment still sits inside both model ranges."));
    }
  }
  math.append(element("p", "sl-viz-caption", "The range shows uncertainty around the model’s estimate. The scenario changes one input and keeps the state assessment fixed."));
  panel.append(math);
}

function renderSales(panel, data) {
  const caption = element("p", "sl-viz-caption");
  const map = element("canvas");
  map.setAttribute("role", "img");
  const controls = element("div", "sl-viz-actions");
  const select = element("div", "sl-viz-sale-select");
  select.setAttribute("role", "group");
  select.setAttribute("aria-label", "Comparable sale");
  const description = element("section", "sl-viz-sale");
  description.setAttribute("aria-live", "polite");
  const scene = saleCoordinates(data.home, data.sales, data.state);
  const paint = map.getContext("2d");
  let angle = -0.64;
  let flat = false;
  let selected = data.sales[0];
  let hitTargets = [];

  const viewButton = action("Top-down view", () => {
    flat = !flat;
    viewButton.textContent = flat ? "Show price height" : "Top-down view";
    left.hidden = right.hidden = flat;
    draw();
  });
  const left = action("Rotate left", () => { angle -= Math.PI / 8; draw(); });
  const right = action("Rotate right", () => { angle += Math.PI / 8; draw(); });
  controls.append(viewButton, left, right);

  function draw() {
    if (!paint || !panel.isConnected || panel.hidden || !map.clientWidth) return;
    const w = map.clientWidth;
    const h = map.clientHeight;
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    map.width = w * ratio;
    map.height = h * ratio;
    paint.setTransform(ratio, 0, 0, ratio, 0, 0);
    const gridScale = Math.min(w * 0.31, h * 0.37);
    const c = Math.cos(angle), s = Math.sin(angle);
    const project = (x, y, z) => flat
      ? [w / 2 + x * gridScale, h / 2 - y * gridScale]
      : [w / 2 + (x * c + y * s) * gridScale, h * 0.72 - (y * c - x * s) * gridScale * 0.50 - z * h * 0.42];
    const line = (from, to, color, thickness = 1) => {
      paint.beginPath(); paint.moveTo(...from); paint.lineTo(...to);
      paint.strokeStyle = color; paint.lineWidth = thickness; paint.stroke();
    };
    const label = (at, text, color, xOffset = 0, yOffset = 0) => {
      paint.font = "600 12px system-ui";
      paint.textAlign = "center";
      paint.fillStyle = color;
      paint.fillText(text, at[0] + xOffset, at[1] + yOffset);
    };
    for (const tick of [-1, -2 / 3, -1 / 3, 0, 1 / 3, 2 / 3, 1]) {
      line(project(tick, -1, 0), project(tick, 1, 0), "rgba(143,176,255,0.16)");
      line(project(-1, tick, 0), project(1, tick, 0), "rgba(143,176,255,0.16)");
    }
    label(project(0, 1, 0), "North", "#8d96a6", 0, -8);
    label(project(1, 0, 0), "East", "#8d96a6", 17, 8);

    if (!flat) {
      const plane = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([x, y]) => project(x, y, scene.stateHeight));
      paint.beginPath(); paint.moveTo(...plane[0]);
      for (const p of plane.slice(1)) paint.lineTo(...p);
      paint.closePath(); paint.fillStyle = "rgba(255,122,69,0.14)"; paint.fill();
      paint.strokeStyle = "#ff9a6e"; paint.lineWidth = 1; paint.setLineDash([4, 4]); paint.stroke(); paint.setLineDash([]);
    }

    const home = project(0, 0, 0);
    paint.fillStyle = "#ffd2b0";
    paint.fillRect(home[0] - 4, home[1] - 4, 8, 8);
    label(home, "Your home", "#ffd2b0", 0, 19);

    hitTargets = scene.points.map(({ x, y, z, sale }) => ({ base: project(x, y, 0), tip: project(x, y, z), sale }))
      .sort((a, b) => a.base[1] - b.base[1]);
    for (const point of hitTargets) {
      const active = point.sale === selected;
      const color = active ? "#f2c46b" : "#8fb0ff";
      if (!flat) line(point.base, point.tip, color, active ? 4 : 2);
      paint.beginPath(); paint.arc(...point.tip, active ? 6 : 4, 0, Math.PI * 2);
      paint.fillStyle = color; paint.fill();
      label(point.tip, point.sale.letter, color, 0, -11);
    }
    map.setAttribute("aria-label", flat
      ? "Top-down view of your home and comparable sales. Use the sale buttons for exact prices."
      : "Three-dimensional view of comparable sales. A stem’s height shows its sale price at the valuation date. The dashed plane marks the state assessment. Use the sale buttons for exact prices.");
    caption.textContent = flat
      ? "Ground positions show how the sales are spread around your home. Choose a sale to see its details."
      : `Stem height is the sale price at ${data.date}. The dashed plane marks the ${dollars(data.state)} state assessment. Each stem is one sale.`;
  }

  const salesButtons = new Map();
  function choose(sale) {
    selected = sale;
    for (const [entry, button] of salesButtons) button.setAttribute("aria-pressed", String(entry === sale));
    const title = element("div", "sl-viz-top");
    title.append(element("b", null, `Sale ${sale.letter} · ${sale.addr}`), element("span", "sl-viz-number", dollars(sale.price_at_val_date)));
    const original = Number.isFinite(sale.sale_price) ? `${dollars(sale.sale_price)} sale price on ${sale.sale_date}. ` : "";
    description.replaceChildren(title, element("p", "sl-viz-caption", `${original}The figure above is adjusted to ${data.date} using the county price index.`));
    if (sale.reasons?.length) description.append(element("p", "sl-viz-caption", sale.reasons.join(" · ")));
    draw();
  }
  for (const sale of data.sales) {
    const button = action(sale.letter, () => choose(sale));
    button.setAttribute("aria-label", `Sale ${sale.letter}, ${sale.addr}, ${dollars(sale.price_at_val_date)} at the valuation date`);
    salesButtons.set(sale, button);
    select.append(button);
  }
  map.addEventListener("click", (event) => {
    const bounds = map.getBoundingClientRect();
    const x = event.clientX - bounds.left, y = event.clientY - bounds.top;
    const hit = [...hitTargets].reverse().find((point) => Math.hypot(point.tip[0] - x, point.tip[1] - y) <= 16);
    if (hit) choose(hit.sale);
  });
  if (!paint) {
    caption.textContent = "Select a sale to see its price and supporting details.";
    controls.hidden = map.hidden = true;
  }
  panel.append(caption, map, controls, select, description);
  choose(selected);
  const observer = new ResizeObserver(draw);
  observer.observe(map);
  return () => observer.disconnect();
}

export function createEvidenceExplorer(root) {
  const style = element("style", null, css);
  document.head.append(style);
  let key;
  let stopObserving;
  let content;
  let mode = "ranges";

  return (evidence, scenario) => {
    const data = evidenceVisuals(evidence, scenario);
    const nextKey = JSON.stringify(data);
    if (key === nextKey) return;
    key = nextKey;
    stopObserving?.();
    const wasOpen = content?.open ?? false;
    root.hidden = !data;
    root.replaceChildren();
    if (!data) return;

    content = element("details");
    content.open = wasOpen;
    const summary = element("summary", null, "Explore the evidence");
    const body = element("div", "sl-viz-body");
    const ranges = element("section", "sl-viz-panel");
    ranges.setAttribute("aria-label", "Value ranges");
    renderRanges(ranges, data);

    if (data.home && data.sales.length) {
      const methods = element("div", "sl-viz-actions");
      methods.setAttribute("role", "group");
      methods.setAttribute("aria-label", "Evidence views");
      const sales = element("section", "sl-viz-panel");
      sales.setAttribute("aria-label", "Nearby sales in 3D");
      const rangeButton = action("Value ranges", () => selectMode("ranges"));
      const salesButton = action("Explore nearby sales", () => selectMode("sales"));
      function selectMode(view) {
        mode = view;
        ranges.hidden = mode !== "ranges";
        sales.hidden = mode !== "sales";
        rangeButton.setAttribute("aria-pressed", String(!ranges.hidden));
        salesButton.setAttribute("aria-pressed", String(!sales.hidden));
      }
      methods.append(rangeButton, salesButton);
      body.append(methods, ranges, sales);
      selectMode(mode);
      stopObserving = renderSales(sales, data);
    } else {
      mode = "ranges";
      body.append(ranges);
      if (!data.sales.length) body.append(element("p", "sl-viz-caption", "No nearby sales with mapped locations are available for this result."));
    }
    content.append(summary, body);
    root.append(content);
  };
}
