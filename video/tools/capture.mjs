#!/usr/bin/env node
// ════════════════════════════════════════════════════════════════════════════
// CAPTURE — the real Second Look site, recorded the way a person uses it (owner's rule from the Shingle film: one smooth cursor,
// real typing, real clicks, pages that load and scroll like they do for a user; never a still with drawings on it).
//
//   SITE_URL=http://localhost:3417 node video/tools/capture.mjs            # both segments
//   SITE_URL=… node video/tools/capture.mjs --only=main|evidence  [--address="4806 Nantucket Rd"] [--headed]
//
// Run it ONLY when the site is finished (`cd web && npm run build && npm start`, or the deployed URL).
// Every action is scheduled on the VO (codepop/src/secondlook/data/timeline.json), so re-run it after any VO change.
// Output: video/capture/<segment>.mp4 (1920×1080, 30 fps CFR) + <segment>.json {film_t0, focus[], clicks[]} → tools/build.sh.
//
//   main      search → the result (state's value vs our estimate, the range) → what-if slider → comps → how to appeal
//   evidence  the evidence page, scrolled → a real click to the map
// The address: by default the site's own "Try a real example" home (a flagged 20740 parcel the site picks from the live data),
// learned in an unrecorded pre-run and then TYPED for the recording.
// ════════════════════════════════════════════════════════════════════════════
import {createRequire} from 'node:module';
import {execFileSync} from 'node:child_process';
import fs from 'node:fs'; import path from 'node:path'; import os from 'node:os';
const VIDEO = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const require = createRequire(path.join(VIDEO, '..', 'web', 'package.json'));
const {chromium} = require('playwright-core');
const arg = (k, d) => process.argv.find((a) => a.startsWith(`--${k}=`))?.split('=').slice(1).join('=') ?? d;
const BASE = (process.env.SITE_URL ?? 'http://localhost:3417').replace(/\/$/, '');
const FF = '/opt/homebrew/bin/ffmpeg';
const TL = JSON.parse(fs.readFileSync(path.join(os.homedir(), 'Desktop/untitled folder/codepop/src/secondlook/data/timeline.json'), 'utf8'));
const B = Object.fromEntries(TL.beats.map((b) => [b.id, b]));
const norm = (s) => s.toLowerCase().replace(/[^a-z0-9]/g, '');
const A = (beat, tok, n = 0, frac = 0.5) => { const b = B[beat]; const h = b.words.filter((w) => norm(w.w).startsWith(norm(tok))); return h[n] ? b.vo + h[n].t0 : b.vo + frac * b.dur; };
const VW = 1536, VH = 864, DPR = 1.25;                 // CSS viewport × DPR = 1920×1080 frames; text reads at 125 % on video
const sleep = (ms) => new Promise((r) => setTimeout(r, Math.max(0, ms)));

// ── the one cursor (macOS arrow), eased motion, a small press; the native cursor hidden ──
const CURSOR = () => {
  const css = document.createElement('style');
  css.textContent = '*{cursor:none!important} #__cur{position:fixed;left:0;top:0;width:26px;height:26px;z-index:2147483647;pointer-events:none;transform-origin:3px 3px;filter:drop-shadow(0 2px 4px rgba(0,0,0,.55));transition:none}';
  const mount = () => {
    if (document.getElementById('__cur')) return;
    document.documentElement.appendChild(css);
    const d = document.createElement('div'); d.id = '__cur';
    d.innerHTML = '<svg width="26" height="26" viewBox="0 0 26 26"><path d="M3 2 L3 20.5 L8 15.8 L11.4 23.4 L14.6 22 L11.3 14.6 L18 14.6 Z" fill="#fff" stroke="#111" stroke-width="1.3" stroke-linejoin="round"/></svg>';
    document.documentElement.appendChild(d);
    const s = (window.__cs ??= {x: innerWidth * 0.62, y: innerHeight * 0.7});
    d.style.transform = `translate(${s.x - 3}px, ${s.y - 3}px)`;
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mount); else mount();
  const mj = (u) => u * u * u * (u * (u * 6 - 15) + 10);
  window.__move = (x, y, ms) => new Promise((res) => {
    const d = document.getElementById('__cur'); const s = window.__cs; const x0 = s.x, y0 = s.y, t0 = performance.now();
    const step = (now) => { const u = Math.min(1, (now - t0) / ms), k = mj(u); s.x = x0 + (x - x0) * k; s.y = y0 + (y - y0) * k;
      d.style.transform = `translate(${s.x - 3}px, ${s.y - 3}px)`; if (u < 1) requestAnimationFrame(step); else res(); };
    requestAnimationFrame(step);
  });
  window.__press = (down) => { const d = document.getElementById('__cur'); const s = window.__cs; d.style.transform = `translate(${s.x - 3}px, ${s.y - 3}px) scale(${down ? 0.86 : 1})`; };
  window.__scroll = (y, ms) => new Promise((res) => {
    const y0 = scrollY, t0 = performance.now();
    const step = (now) => { const u = Math.min(1, (now - t0) / ms); scrollTo(0, y0 + (y - y0) * mj(u)); if (u < 1) requestAnimationFrame(step); else res(); };
    requestAnimationFrame(step);
  });
};

// ── privacy (owner, 2026-12-05: "blur the address"): every house number on screen is blurred: the subject home AND the comps.
// The page's own DOM is NEVER modified (editing React-owned text nodes crashed the app): every frame, each text run that reads
// like a street address ("4806 NANTUCKET RD") is measured with a Range, and a frosted patch (backdrop blur) is laid over just
// its number in a fixed layer outside the app. The search input gets a patch over its leading digits while it holds a number.
// The street name stays readable, so the shot still reads as a real home.
const BLUR = () => {
  const SFX = '(RD|ROAD|DR|DRIVE|ST|STREET|AVE?|AVENUE|LN|LANE|CT|COURT|PL|PLACE|WAY|TER|TERR?ACE|BLVD|CIR|CIRCLE|PKWY|PARKWAY|HWY|TRL|TRAIL|SQ|LOOP|PIKE|RUN|ROW|XING|CV|PT|BND|GRN|WALK)';
  // group 2 of each pattern is what gets covered: a street address's house number ("8700 49th Ave"), and any bare 7–11 digit
  // run (the SDAT account number: "Account 17212372027", "Account 2372027"), which identifies the home as well as an address does
  const RES = [
    new RegExp(`(^|[^\\d$.,])(\\d{1,6}[A-Z]?)(\\s+(?:[NSEW]\\.?\\s+)?[A-Za-z0-9][A-Za-z0-9'.-]*(?:\\s+[A-Za-z0-9][A-Za-z0-9'.-]*){0,3}\\s+${SFX}\\b)`, 'gi'),
    /(^|[^\d,.$])(\d{7,11})(?![\d,])/g,
  ];
  let layer, pool = [], ctx2d;
  const patch = (i, r) => {
    let d = pool[i];
    if (!d) { d = document.createElement('div'); d.style.cssText = 'position:fixed;pointer-events:none;border-radius:4px;backdrop-filter:blur(7px);-webkit-backdrop-filter:blur(7px);background:rgba(20,22,26,.18)'; layer.appendChild(d); pool[i] = d; }
    const p = 3; d.style.display = 'block'; d.style.left = `${r.left - p}px`; d.style.top = `${r.top - p}px`; d.style.width = `${r.width + 2 * p}px`; d.style.height = `${r.height + 2 * p}px`;
  };
  const tick = () => {
    let n = 0;
    const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {acceptNode: (t) => (t.parentElement?.closest('script,style,#__blur') ? 2 : 1)});
    while (w.nextNode()) {
      const t = w.currentNode, s = t.nodeValue; if (!s || !/\d/.test(s)) continue;
      const lone = /^(\s*)(\d{1,6}[A-Z]?)\s*$/i.exec(s);                     // a house number in its own span (the search suggestions)
      if (lone && t.parentElement?.closest('[cmdk-item],[cmdk-list]')) { const rg = document.createRange(); rg.setStart(t, lone[1].length); rg.setEnd(t, lone[1].length + lone[2].length);
        for (const r of rg.getClientRects()) if (r.width) patch(n++, r); continue; }
      for (const RE of RES) { RE.lastIndex = 0; let m;
        while ((m = RE.exec(s))) {
          const a = m.index + m[1].length, rg = document.createRange(); rg.setStart(t, a); rg.setEnd(t, a + m[2].length);
          for (const r of rg.getClientRects()) if (r.width && r.bottom > 0 && r.top < innerHeight) patch(n++, r);
        } }
    }
    document.querySelectorAll('input[cmdk-input], input[placeholder*="address" i]').forEach((el) => {   // the search box only
      const m = el.value.match(/^\s*(\d{1,6}[A-Z]?)/i); if (!m) return;
      const cs = getComputedStyle(el), b = el.getBoundingClientRect();
      ctx2d ??= document.createElement('canvas').getContext('2d'); ctx2d.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      const x = b.left + parseFloat(cs.paddingLeft) + parseFloat(cs.borderLeftWidth) - el.scrollLeft, fs = parseFloat(cs.fontSize);
      patch(n++, {left: x, top: b.top + (b.height - fs * 1.25) / 2, width: ctx2d.measureText(m[0]).width, height: fs * 1.25});
    });
    for (let i = n; i < pool.length; i++) pool[i].style.display = 'none';
    requestAnimationFrame(tick);
  };
  const start = () => { layer = document.createElement('div'); layer.id = '__blur'; layer.style.cssText = 'position:fixed;inset:0;pointer-events:none;z-index:2147483646';
    document.documentElement.appendChild(layer); requestAnimationFrame(tick); };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start); else start();
};

const launch = async () => {
  const opts = {headless: !process.argv.includes('--headed'), args: ['--hide-scrollbars', '--force-color-profile=srgb', '--font-render-hinting=none']};
  try { return await chromium.launch(opts); } catch { return chromium.launch({...opts, channel: 'chrome'}); }
};

/** learn the site's own "Try a real example" home (unrecorded) */
const exampleAddress = async (browser) => {
  const p = await browser.newPage({viewport: {width: VW, height: VH}});
  await p.goto(BASE, {waitUntil: 'networkidle'});
  await p.getByRole('button', {name: /try a real example/i}).first().click();
  await p.waitForURL(/\/home\/\d{5}\/[^/?]+/, {timeout: 20000});
  const [, zip, acct] = p.url().match(/\/home\/(\d{5})\/([^/?]+)/);
  const shard = await (await fetch(`${BASE}/data/parcels/${zip}.json`)).json();
  const row = shard.rows.find((r) => String(r[shard.cols.indexOf('acct')]) === decodeURIComponent(acct));
  await p.close();
  const addr = String(row[shard.cols.indexOf('addr')]).replace(/\s+/g, ' ').trim();
  return addr.toLowerCase().replace(/\b([a-z])/g, (m) => m.toUpperCase());       // "4806 NANTUCKET RD" → "4806 Nantucket Rd"
};

async function record(browser, seg, {film_t0, prepare, script}) {
  const ctx = await browser.newContext({viewport: {width: VW, height: VH}, deviceScaleFactor: DPR, colorScheme: 'dark', reducedMotion: 'no-preference'});
  await ctx.addInitScript(CURSOR);
  if (!process.argv.includes('--no-blur')) await ctx.addInitScript(BLUR);
  const page = await ctx.newPage();
  await prepare(page);
  const cdp = await ctx.newCDPSession(page);
  const frames = [];
  cdp.on('Page.screencastFrame', async (f) => { frames.push({ts: f.metadata.timestamp, data: f.data}); try { await cdp.send('Page.screencastFrameAck', {sessionId: f.sessionId}); } catch {} });
  await cdp.send('Page.startScreencast', {format: 'jpeg', quality: 92, maxWidth: 1920, maxHeight: 1080, everyNthFrame: 1});
  const rec0 = Date.now() / 1000;
  const ev = {film_t0, focus: [], clicks: []};
  const vt = () => Date.now() / 1000 - rec0;                        // seconds into the recording
  const at = async (filmT) => sleep((filmT - film_t0 - vt()) * 1000); // wait until that film second
  const box = async (loc) => { const b = await loc.boundingBox(); return b && [b.x * DPR, b.y * DPR, b.width * DPR, b.height * DPR]; };
  const focus = async (loc, o = {}) => { try { const r = await box(loc); if (r) ev.focus.push({t: +vt().toFixed(3), rect: r.map((v) => +v.toFixed(1)), ...o}); } catch (e) { console.warn('  focus failed', e.message); } };
  const rest = () => ev.focus.push({t: +vt().toFixed(3), rect: [0, 0, 1920, 1080], zoom: 1});
  const moveTo = async (loc, ms = 650, dx = 0.5, dy = 0.5) => { const b = await loc.boundingBox(); const x = b.x + b.width * dx, y = b.y + b.height * dy;
    await page.evaluate(([x, y, ms]) => window.__move(x, y, ms), [x, y, ms]); await page.mouse.move(x, y); return {x, y}; };
  const click = async (loc, ms) => { await moveTo(loc, ms); await page.evaluate(() => window.__press(true)); ev.clicks.push(+(film_t0 + vt()).toFixed(3));
    await page.mouse.down(); await sleep(70); await page.mouse.up(); await page.evaluate(() => window.__press(false)); };
  const scrollTo = async (loc, ms = 900, frac = 0.18) => { const y = await loc.evaluate((el, f) => el.getBoundingClientRect().top + scrollY - innerHeight * f, frac);
    await page.evaluate(([y, ms]) => window.__scroll(Math.max(0, y), ms), [y, ms]); };
  const api = {page, at, focus, rest, moveTo, click, scrollTo, ev, vt, sleep};
  try { await script(api); } catch (e) { console.error(`  ✗ ${seg}: ${e.message}`); }
  await sleep(400);
  await cdp.send('Page.stopScreencast');
  await ctx.close();
  // CFR 30 fps from the screencast's variable-rate frames (each frame holds until the next)
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), `cap-${seg}-`)), list = [];
  const end = vt();
  frames.forEach((f, i) => { const p = path.join(dir, `f${String(i).padStart(5, '0')}.jpg`); fs.writeFileSync(p, Buffer.from(f.data, 'base64'));
    const next = i + 1 < frames.length ? frames[i + 1].ts : rec0 + end; list.push(`file '${p}'\nduration ${Math.max(0.001, next - f.ts).toFixed(4)}`); });
  if (!frames.length) throw new Error(`${seg}: no frames captured`);
  const lead = Math.max(0, frames[0].ts - rec0);
  fs.writeFileSync(path.join(dir, 'list.txt'), (lead > 0.001 ? `file '${path.join(dir, 'f00000.jpg')}'\nduration ${lead.toFixed(4)}\n` : '') + list.join('\n') + `\nfile '${path.join(dir, `f${String(frames.length - 1).padStart(5, '0')}.jpg`)}'\n`);
  fs.mkdirSync(path.join(VIDEO, 'capture'), {recursive: true});
  const out = path.join(VIDEO, 'capture', `${seg}.mp4`);
  execFileSync(FF, ['-v', 'error', '-y', '-f', 'concat', '-safe', '0', '-i', path.join(dir, 'list.txt'), '-vf', 'fps=30,scale=1920:1080:flags=lanczos,format=yuv420p',
    '-c:v', 'libx264', '-crf', '14', '-preset', 'slow', '-movflags', '+faststart', out]);
  fs.writeFileSync(path.join(VIDEO, 'capture', `${seg}.json`), JSON.stringify(ev, null, 1));
  fs.rmSync(dir, {recursive: true, force: true});
  console.log(`  ✓ ${seg}: ${frames.length} frames over ${end.toFixed(1)} s → ${path.relative(VIDEO, out)} · ${ev.focus.length} camera keys · ${ev.clicks.length} clicks`);
}

const browser = await launch();
const only = arg('only');
const address = arg('address') ?? await exampleAddress(browser);
console.log(`  site ${BASE} · address "${address}"`);

if (!only || only === 'main') await record(browser, 'main', {
  film_t0: B.search.start - 0.8,
  prepare: async (page) => {
    await page.goto(BASE, {waitUntil: 'networkidle'});
    const input = page.getByPlaceholder(/address/i).first();
    await input.waitFor({state: 'visible', timeout: 20000});
    await input.evaluate((el) => el.scrollIntoView({block: 'center'}));
    await page.waitForTimeout(1200);                                // the hero's entrance animation settles before the cut
  },
  script: async ({page, at, focus, rest, moveTo, click, scrollTo, sleep}) => {
    const input = page.getByPlaceholder(/address/i).first();
    await at(A('search', 'type') - 0.55);
    await click(input, 550);
    await page.keyboard.type(address, {delay: 52});
    const hit = page.locator('[cmdk-item]').first();
    await hit.waitFor({state: 'visible', timeout: 8000});
    await sleep(180);
    await click(hit, 480);                                          // picks the street; with the number typed it opens the home
    await page.waitForURL(/\/home\//, {timeout: 15000});
    const gauge = page.getByRole('heading', {name: /state.s value vs our estimate/i}).first();
    await gauge.waitFor({state: 'visible', timeout: 15000});
    await page.evaluate(() => window.__move(innerWidth * 0.82, innerHeight * 0.78, 700));
    const panel = gauge.locator('xpath=ancestor::*[contains(@class,"rounded")][1]');
    // v2 (reelgorithm camera rule): ONE push for the whole site scene (to Z on "state"), then only ease-out pans at that scale
    const Z = 1.3;
    await at(A('search', 'state', 0, 0.45)); await focus(panel, {zoom: Z, dur: 1.2});
    await at(A('search', 'range', 0, 0.85)); await focus(page.getByRole('img').first(), {zoom: Z, dur: 1.0});
    // the what-if slider
    const thumb = page.getByRole('slider', {name: /if my home is really worth/i}).first();
    const whatif = thumb.locator('xpath=ancestor::*[contains(@class,"rounded")][1]');
    await at(A('comps', 'drag') - 0.9); await scrollTo(whatif, 850, 0.2); await focus(whatif, {zoom: Z, dur: 1.1});
    await at(A('comps', 'drag')); const p0 = await moveTo(thumb, 520);
    await page.evaluate(() => window.__press(true)); await page.mouse.down();
    const track = await thumb.locator('xpath=ancestor::*[@data-orientation or contains(@class,"touch-none")][1]').boundingBox().catch(() => null);
    const dx = -(track ? track.width * 0.22 : 160), n = 40;
    for (let i = 1; i <= n; i++) { const u = i / n, k = u * u * (3 - 2 * u); await page.mouse.move(p0.x + dx * k, p0.y);
      await page.evaluate(([x, y]) => { window.__cs.x = x; window.__cs.y = y; window.__press(true); }, [p0.x + dx * k, p0.y]); await sleep(30); }
    await page.mouse.up(); await page.evaluate(() => window.__press(false));
    // the comps
    const comps = page.getByRole('heading', {name: /comparable sales/i}).first().locator('xpath=ancestor::*[contains(@class,"rounded")][1]');
    await at(A('comps', 'below', 0, 0.62) - 0.4); await scrollTo(comps, 950, 0.12); await focus(comps, {zoom: Z, dur: 1.2});
    // how to appeal
    const appeal = page.locator('#appeal');
    await at(A('appeal', 'walks', 0, 0.1) - 0.5); await scrollTo(appeal, 1000, 0.1); await focus(appeal, {zoom: Z, dur: 1.2});
    const dl = appeal.getByText(/January 4|Jan\.? 4|2027-01-04/).first();
    await at(A('appeal', 'deadline', 0, 0.6)); if (await dl.count()) await focus(dl, {zoom: Z, dur: 1.0});
    await at(B.appeal.end + 0.4);
  },
});

if (only === 'evidence' && B.evidence) await record(browser, 'evidence', {
  film_t0: B.evidence.start - 0.3,
  prepare: async (page) => { await page.goto(`${BASE}/evidence`, {waitUntil: 'networkidle'}); await page.waitForTimeout(1000); },
  script: async ({page, at, click, rest, sleep}) => {
    rest();
    await page.evaluate(() => window.__scroll(Math.min(document.body.scrollHeight - innerHeight, innerHeight * 2.2), 2600));
    await at(A('evidence', 'limitation', 0, 0.55));
    const map = page.getByRole('link', {name: /^map$/i}).first();
    if (await map.count()) { await click(map, 600); await page.waitForURL(/\/map/, {timeout: 10000}).catch(() => {}); await sleep(600); }
    await at(B.evidence.end + 0.3);
  },
});
await browser.close();
