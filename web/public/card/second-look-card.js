/*
 * Second Look result card: a standalone renderer with no dependencies.
 *
 *   SecondLookCard.render(container, { evidence, scenario, siteUrl })
 *
 * evidence: the JSON from GET /api/parcel (contract "second-look/evidence@1")
 * scenario: optional JSON from GET|POST /api/scenario (an ok result or an error object)
 * search:   instead of evidence, the JSON from GET /api/search: renders the candidate homes
 * siteUrl:  optional origin for the "Open the full check" link (default: the deployed site)
 *
 * Inside a ChatGPT app widget, call SecondLookCard.fromOpenAI(container): it reads
 * window.openai.toolOutput ({ evidence, scenario } or { search }) and re-renders on "openai:set_globals".
 * Wiring the tool and the widget is Codex's part; this file only draws.
 *
 * Every number is taken from the inputs as given. The card computes nothing about value.
 */
(function (root) {
  "use strict";

  var SITE = "https://second-look-flax.vercel.app";
  var CSS =
    ".slc{--paper:#0b0d12;--ink:#eef1f6;--green:#8fb0ff;--rule:rgba(222,230,245,.22);--hair:rgba(222,230,245,.1);--press:#f2c46b;--high:#ff7a45;--look:#f2c46b;--muted:#8d96a6;--home:#ffd2b0;" +
    "font:15px/1.45 'Albert Sans',system-ui,-apple-system,'Segoe UI',sans-serif;color:var(--ink);background:var(--paper);border:1px solid var(--rule);border-radius:16px;padding:18px;max-width:560px;box-sizing:border-box;color-scheme:dark}" +
    ".slc *{box-sizing:border-box}.slc h3{margin:2px 0 0;font-size:20px;font-weight:400;letter-spacing:-.01em;line-height:1.25}" +
    ".slc .k{font-family:'Red Hat Mono',ui-monospace,Menlo,monospace;font-variant-numeric:tabular-nums;font-weight:500}" +
    ".slc .lab{color:var(--home);font-family:'Red Hat Mono',ui-monospace,Menlo,monospace;font-size:11px;font-weight:500;letter-spacing:.02em}" +
    ".slc .sub{color:var(--muted);font-size:13px;margin:2px 0 10px}" +
    ".slc .verdict{margin:12px 0 4px;font-size:18px;font-weight:400}.slc .verdict[data-l=above_range]{color:var(--high)}.slc .verdict[data-l=worth_a_look]{color:var(--look)}" +
    ".slc .row{display:flex;flex-wrap:wrap;justify-content:space-between;gap:2px 12px;padding:6px 0;border-bottom:1px solid var(--hair)}" +
    ".slc .row:last-child{border-bottom:0}.slc .row span:first-child{color:var(--muted)}.slc .row b{margin-left:auto;text-align:right;overflow-wrap:anywhere}.slc .row small{font-family:ui-monospace,Menlo,monospace;font-size:12px}" +
    ".slc svg{display:block;width:100%;height:auto;margin:6px 0 2px}" +
    ".slc .box{border-top:1px solid var(--rule);margin-top:14px;padding-top:10px}" +
    ".slc .dl{font-size:17px;margin:2px 0}.slc .q{font-size:13px;color:var(--muted);margin:4px 0 0}" +
    ".slc a{color:var(--green);text-underline-offset:3px}.slc .open{display:inline-block;margin-top:12px;min-height:44px;line-height:44px}" +
    ".slc .err{color:var(--high)}.slc .synth{font-size:12px;color:var(--muted);margin-top:8px}";

  function money(n) {
    return "$" + Math.round(n).toLocaleString("en-US");
  }
  function signed(n, fmt) {
    return (n > 0 ? "+" : n < 0 ? "−" : "") + fmt(Math.abs(n));
  }
  function day(iso) {
    return new Date(iso + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" });
  }
  function titleCase(s) {
    return String(s).toLowerCase().replace(/\b[a-z]/g, function (c) {
      return c.toUpperCase();
    });
  }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function el(html) {
    var d = document.createElement("div");
    d.innerHTML = html;
    return d;
  }
  function ensureCss() {
    if (document.getElementById("slc-css")) return;
    var s = document.createElement("style");
    s.id = "slc-css";
    s.textContent = CSS;
    document.head.appendChild(s);
  }

  /* The value line: state tick vs model range, plus the sales median and an optional scenario range. */
  function valueLine(v, median, scen, width) {
    var vals = [v.model_lo, v.model_hi, v.state_full_cash_value];
    if (median != null) vals.push(median);
    if (scen) vals.push(scen.model_lo, scen.model_hi);
    var lo = Math.min.apply(null, vals),
      hi = Math.max.apply(null, vals),
      pad = (hi - lo) * 0.08;
    lo -= pad;
    hi += pad;
    // draw at the card's real width so 12px labels stay 12px on a phone
    var W = Math.max(280, Math.min(520, Math.round(width || 520))),
      x = function (n) {
        return 12 + ((n - lo) / (hi - lo)) * (W - 24);
      };
    var above = v.state_full_cash_value > v.model_hi;
    var stateCol = above ? "var(--high)" : "var(--ink)";
    var s = '<svg viewBox="0 0 ' + W + ' 96" role="img" aria-label="' +
      esc("State value " + money(v.state_full_cash_value) + "; Second Look range " + money(v.model_lo) + " to " + money(v.model_hi) +
        (median != null ? "; nearby sales median " + money(median) : "") + (scen ? "; scenario range " + money(scen.model_lo) + " to " + money(scen.model_hi) : "")) +
      '">';
    s += '<line x1="12" x2="' + (W - 12) + '" y1="46" y2="46" stroke="var(--rule)"/>';
    s += '<path d="M' + x(v.model_lo) + ' 38V46H' + x(v.model_hi) + 'V38" fill="none" stroke="var(--green)" stroke-width="3"/>';
    s += '<text x="' + x(v.model_lo) + '" y="30" font-size="12" fill="var(--green)">Our range</text>';
    if (scen) {
      s += '<path d="M' + x(scen.model_lo) + ' 62V54H' + x(scen.model_hi) + 'V62" fill="none" stroke="var(--press)" stroke-width="2" stroke-dasharray="5 4"/>';
      s += '<text x="' + x(scen.model_lo) + '" y="78" font-size="12" fill="var(--press)">Scenario</text>';
    }
    if (median != null) {
      s += '<path d="M' + x(median) + ' 41l5 5-5 5-5-5z" fill="var(--muted)"/>';
      s += '<text x="' + x(median) + '" y="90" font-size="11" text-anchor="middle" fill="var(--muted)">sales median</text>';
    }
    s += '<line x1="' + x(v.state_full_cash_value) + '" x2="' + x(v.state_full_cash_value) + '" y1="20" y2="72" stroke="' + stateCol + '" stroke-width="3"/>';
    var sx = x(v.state_full_cash_value), anchor = sx > W * 0.7 ? "end" : "start", dx = anchor === "end" ? -6 : 6;
    s += '<text x="' + (sx + dx) + '" y="16" font-size="12" font-weight="700" text-anchor="' + anchor + '" fill="' + stateCol + '">State ' + money(v.state_full_cash_value) + "</text>";
    s += "</svg>";
    return s;
  }

  function render(container, input) {
    ensureCss();
    var ev = input && input.evidence;
    var sc = input && input.scenario;
    var site = (input && input.siteUrl) || SITE;
    container.innerHTML = "";
    var srch = input && input.search;
    if (srch && !ev) {
      // a /api/search result: list the candidates so the person can say which home is theirs
      var sh = '<div class="slc" role="group" aria-label="Matching addresses"><span class="lab">Second Look \u00b7 which home?</span>';
      if (srch.ok === false || !srch.candidates || !srch.candidates.length) {
        sh += '<p class="err">' + esc((srch && (srch.note || srch.message)) || "No matching home.") + "</p>";
      } else {
        srch.candidates.forEach(function (c) {
          sh += '<div class="row"><span>' + esc(titleCase(c.addr)) + "<br><small>" + esc((c.city ? titleCase(c.city) + ", " : "") + "MD " + c.zip) + "</small></span>" +
            '<a href="' + esc(site + "/home/" + c.zip + "/" + c.acct) + '">Open</a></div>';
        });
        if (srch.note) sh += '<p class="q">' + esc(srch.note) + "</p>";
      }
      container.appendChild(el(sh + "</div>").firstChild);
      wireLinks(container);
      return;
    }
    if (!ev || ev.ok === false) {
      // an error object (passed as evidence, scenario or on its own) shows its own message
      var errObj = (ev && ev.ok === false && ev) || (sc && sc.ok === false && sc) || (input && input.ok === false && input) || null;
      var msg = errObj ? errObj.message : sc && sc.ok ? null : "No result to show.";
      if (!msg && sc && sc.ok) {
        // a scenario on its own: show it without the parcel parts
        container.appendChild(el('<div class="slc"><span class="lab">Second Look \u00b7 ' + esc(titleCase(sc.addr || "")) + "</span>" + scenarioBox(sc) + "</div>").firstChild);
        return;
      }
      container.appendChild(el('<div class="slc"><p class="err">' + esc(msg) + "</p></div>"));
      return;
    }
    var p = ev.parcel, v = ev.valuation, cc = ev.comp_check, r = ev.routes;
    var h = '<div class="slc" role="group" aria-label="' + esc("Second Look result for " + p.display_addr) + '">';
    h += '<span class="lab">Second Look · Prince George’s County</span>';
    h += "<h3>" + esc(p.display_addr) + "</h3>";
    h += '<p class="sub">' + esc((p.city ? titleCase(p.city) + ", " : "") + "MD " + p.zip) + (p.val_date ? " · valued as of " + day(p.val_date) : "") + "</p>";

    if (ev.unsupported) h += '<p class="err">' + esc(ev.unsupported) + "</p>";
    if (v) {
      h += '<p class="verdict" data-l="' + esc(ev.verdict.level) + '">' + esc(ev.verdict.headline) + "</p>";
      var scen = sc && sc.ok ? sc.scenario : null;
      h += valueLine(v, cc && cc.median_price_at_val_date, scen, (container.clientWidth || 520) - 34);
      h += '<div class="row"><span>State’s full cash value</span><b class="k">' + money(v.state_full_cash_value) + "</b></div>";
      h += '<div class="row"><span>Second Look estimate<br><small>likely range (80%) ' + money(v.model_lo) + "–" + money(v.model_hi) + '</small></span><b class="k">' + money(v.model_value) + "</b></div>";
      if (cc && cc.median_price_at_val_date != null)
        h += '<div class="row"><span>Median of ' + cc.n + " nearby sales, at the valuation date</span><b class=\"k\">" + money(cc.median_price_at_val_date) + "</b></div>";
    }

    if (sc && sc.ok) {
      h += scenarioBox(sc, r);
    } else if (sc && sc.ok === false) {
      h += '<div class="box"><p class="err">Scenario not available: ' + esc(sc.message) + "</p></div>";
    }

    if (r && r.steps && r.steps.length) {
      var st = r.steps.filter(function (s) { return s.id === r.primary; })[0] || r.steps[0];
      h += '<div class="box"><span class="lab">Next official step</span><p style="margin:2px 0"><b>' + esc(st.name) + "</b></p>";
      h += st.deadline
        ? '<p class="dl k">' + esc(day(st.deadline)) + (st.days_left != null ? '<span class="q"> (' + st.days_left + " days left)</span>" : "") + "</p>"
        : '<p style="margin:2px 0">' + esc(st.deadline_label) + "</p>";
      if (r.conflicts && r.conflicts.length) h += '<p class="err">' + r.conflicts.map(esc).join("<br>") + "</p>";
      if (r.ask && r.ask.question) h += "<p class=\"q\">To date this step, the card needs one fact: " + esc(r.ask.question) + "</p>";
      h += '<p class="q">“' + esc(st.rule_quote) + '” <a href="' + esc(st.rule_source) + '">SDAT</a></p></div>';
    }
    h += '<a class="open" href="' + esc(site + "/home/" + p.zip + "/" + p.acct + (sc && sc.ok ? "?sqft=" + sc.scenario.living_area_sqft : "")) + '">Open the full check</a>';
    h += '<p class="synth">Not an appraisal, not legal or tax advice. Model ' + esc(ev.model_version) + ". " + esc(ev.data_vintage) + ".</p>";
    h += "</div>";
    container.appendChild(el(h).firstChild);
    wireLinks(container);
  }

  // the scenario's before/after, the API's own reading of it, the gap to the state's value and any warnings.
  // Every word and number comes from /api/scenario; nothing is computed here.
  function scenarioBox(sc, routes) {
    var b = '<div class="box"><span class="lab">Scenario: living area ' + sc.record.living_area_sqft.toLocaleString("en-US") + " \u2192 " + sc.scenario.living_area_sqft.toLocaleString("en-US") + " sq ft</span>";
    b += '<div class="row"><span>Estimate</span><b class="k">' + money(sc.record.model_value) + " \u2192 " + money(sc.scenario.model_value) + " (" + signed(sc.change.value, money) + ", " + signed(sc.change.pct, function (n) { return n + "%"; }) + ")</b></div>";
    if (sc.gap && sc.state_value)
      b += '<div class="row"><span>State\u2019s value ' + money(sc.state_value.full_cash_value) + " (unchanged) minus the estimate</span><b class=\"k\">" + signed(sc.gap.state_minus_record, money) + " \u2192 " + signed(sc.gap.state_minus_scenario, money) + "</b></div>";
    if (sc.reading && sc.reading.text) b += '<p style="margin:6px 0 2px">' + esc(sc.reading.text) + "</p>";
    (sc.warnings || []).forEach(function (w) { b += '<p class="err">' + esc(w) + "</p>"; });
    if (sc.reading && sc.reading.route_hint && routes && routes.steps) {
      var hs = routes.steps.filter(function (s) { return s.id === sc.reading.route_hint; })[0];
      if (hs) b += '<p class="q">Related route: <b>' + esc(hs.name) + "</b>" + (hs.deadline_label ? " (" + esc(hs.deadline_label) + ")" : "") + "</p>";
    }
    b += '<p class="q">' + esc(sc.label) + "</p></div>";
    return b;
  }

  // inside a ChatGPT widget, plain links may not navigate: hand them to the host
  function wireLinks(container) {
    if (root.openai && typeof root.openai.openExternal === "function") {
      container.querySelectorAll("a[href]").forEach(function (a) {
        a.addEventListener("click", function (e) {
          e.preventDefault();
          root.openai.openExternal({ href: a.href });
        });
      });
    }
  }

  function fromOpenAI(container) {
    var draw = function () {
      var o = root.openai && root.openai.toolOutput;
      if (o) render(container, o);
    };
    draw();
    root.addEventListener("openai:set_globals", draw);
  }

  root.SecondLookCard = { render: render, fromOpenAI: fromOpenAI, version: "card@1" };
})(typeof window !== "undefined" ? window : this);
