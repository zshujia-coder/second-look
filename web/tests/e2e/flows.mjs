// End-to-end flows on a running build: node tests/e2e/flows.mjs <base-url>
// Needs playwright-core (resolved from web/) and a local Chrome. Exits 1 if any flow fails.
import {createRequire} from 'node:module';
const require = createRequire(new URL('../../package.json', import.meta.url));
const {chromium} = require('playwright-core');
const B = process.argv[2] || 'http://localhost:3750';
let br; try { br = await chromium.launch(); } catch { br = await chromium.launch({channel:'chrome'}); }
const results = [];
const D = {width:1440,height:900}, M = {width:390,height:844};
const HOME = '/home/20715/17141671882';

async function flow(name, vp, steps, {start = '/?guide=0', reducedMotion} = {}) {
  const ctx = await br.newContext({viewport: vp, reducedMotion});
  const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', e => errs.push(e.message));
  p.on('console', m => m.type() === 'error' && !/Failed to load resource.*404/.test(m.text()) && errs.push(m.text()));
  let ok = false, note = '';
  try {
    if (start) await p.goto(B + start, {waitUntil: 'networkidle'});
    ({ok, note} = await steps(p, p.getByRole('combobox').first(), ctx));
  } catch (e) { note = 'EXC ' + e.message.split('\n')[0].slice(0, 160); }
  if (errs.length) ok = false;
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name} [${vp.width}]  ${note} ${errs.length ? 'ERR: ' + errs.slice(0, 2).join(' | ').slice(0, 200) : ''}`);
  await ctx.close();
}
const atHome = async (p) => { await p.waitForURL(/\/home\/\d{5}\/\d+/, {timeout: 10000}); await p.locator('section[aria-labelledby="pa"]').waitFor({timeout: 10000}); return true; };
const noHScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1);

/* ------------------------------ search, every path ------------------------------ */
await flow('street only → click street → click 2nd home', D, async (p, inp) => {
  await inp.click(); await p.keyboard.type('Whitehall Dr', {delay: 40}); await p.getByRole('option').first().waitFor();
  await p.getByRole('option').first().click(); await p.waitForTimeout(1500);
  const opts = await p.getByRole('option').allTextContents();
  await p.getByRole('option').nth(1).click(); return {ok: (await atHome(p)) && opts.length > 5, note: `${opts.length} homes listed`};
});
await flow('street pick → type number → Enter', D, async (p, inp) => {
  await inp.click(); await p.keyboard.type('Whitehall Dr', {delay: 40}); await p.getByRole('option').first().waitFor();
  await p.getByRole('option').first().click(); await p.waitForTimeout(1200);
  await p.keyboard.press('Home'); await p.keyboard.type('12404', {delay: 50}); await p.waitForTimeout(1200);
  await p.keyboard.press('Enter'); return {ok: await atHome(p), note: ''};
});
await flow('full address → click', D, async (p, inp) => { await inp.click(); await p.keyboard.type('12404 Whitehall', {delay: 40}); await p.getByRole('option').first().waitFor(); await p.getByRole('option').first().click(); return {ok: await atHome(p), note: ''}; });
await flow('full address → Enter', D, async (p, inp) => { await inp.click(); await p.keyboard.type('5010 Edgewood Rd', {delay: 40}); await p.waitForTimeout(900); await p.keyboard.press('Enter'); return {ok: await atHome(p), note: ''}; });
await flow('account number', D, async (p, inp) => { await inp.click(); await p.keyboard.type('17141671882', {delay: 30}); await p.getByRole('option').first().waitFor(); await p.getByRole('option').first().click(); return {ok: await atHome(p), note: ''}; });
await flow('no-match address says what to do', D, async (p, inp) => {
  await inp.click(); await p.keyboard.type('99999 Zzyzx Qqq Rd', {delay: 20}); await p.waitForTimeout(1200);
  const t = await p.locator('.search').innerText(); return {ok: /Try the street name only|not that house number|pick a street/i.test(t), note: t.split('\n').find(l => /Try|Check/.test(l))?.slice(0, 90) ?? t.slice(0, 90)};
});
await flow('DC address is turned away politely', D, async (p, inp) => {
  await inp.click(); await p.keyboard.type('1600 Pennsylvania Ave NW Washington DC 20500', {delay: 10}); await p.waitForTimeout(1500);
  const t = await p.locator('.search').innerText(); return {ok: /Prince George.s County/i.test(t) && /isn.t in|No Prince George|only/i.test(t), note: t.split('\n').slice(-1)[0].slice(0, 90)};
});
await flow('example card', D, async (p) => { await p.locator('a[href^="/home/"]').first().click(); return {ok: await atHome(p), note: ''}; });
await flow('mobile street → home', M, async (p, inp) => { await inp.click(); await p.keyboard.type('Edgewood Rd', {delay: 40}); await p.getByRole('option').first().waitFor(); await p.getByRole('option').first().click(); await p.waitForTimeout(1500); await p.getByRole('option').first().click(); return {ok: await atHome(p), note: ''}; });

/* ------------------------------ result page controls ------------------------------ */
await flow('result: plain answers, glossary, sort, untick, map, re-run, brief, print', D, async (p) => {
  const a = await p.locator('[data-guide="answers"]').innerText();
  const answers = /Is my assessment too high\?/.test(a) && /What could I save\?/.test(a) && /What do I do next, and by when\?/.test(a);
  const term = p.locator('.term-btn').first(); await term.click(); const pop = await p.locator('.term-pop').first().isVisible(); await p.keyboard.press('Escape');
  const med0 = await p.locator('[data-guide="median"]').innerText();
  await p.locator('section[aria-labelledby="pc"] th button').nth(2).click(); const sorted = await p.locator('section[aria-labelledby="pc"] th[aria-sort="descending"], section[aria-labelledby="pc"] th[aria-sort="ascending"]').count();
  await p.getByRole('checkbox', {name: /^Use sale A/}).click(); await p.waitForTimeout(300); const med1 = await p.locator('[data-guide="median"]').innerText();
  const chip = p.locator('.viewbar .chip').first(); await chip.click(); const pressed = await chip.getAttribute('aria-pressed');
  const zoom = await p.locator('.maplibregl-ctrl-zoom-in, button[aria-label*="Zoom in" i]').count();
  if (zoom) await p.locator('.maplibregl-ctrl-zoom-in, button[aria-label*="Zoom in" i]').first().click();
  await p.locator('#sqft').fill('2100'); await p.getByRole('button', {name: /re-run the estimate/i}).click();
  await p.locator('[data-guide="scenario-result"][data-sqft-raw="2100"]').waitFor({timeout: 10000});
  await p.getByRole('link', {name: 'Open my printable brief'}).click(); await p.waitForURL(/\/brief\//, {timeout: 10000});
  const print = await p.getByRole('button', {name: 'Print my evidence'}).count();
  const back = await p.getByRole('link', {name: 'Check another home'}).count();
  const ok = answers && pop && sorted === 1 && med0 !== med1 && pressed === 'true' && print === 1 && back === 1;
  return {ok, note: `answers ${answers}; term ${pop}; sort ${sorted}; median ${med0} → ${med1}; heights ${pressed}; zoom ctrl ${zoom}; print ${print}`};
}, {start: HOME + '?guide=0'});
await flow('"New here?" starts the guide at the verdict', D, async (p) => {
  await p.locator('[data-guide="start"]').click();
  await p.locator('.gd-callout[data-step="verdict"]').waitFor({timeout: 4000});
  return {ok: true, note: ''};
}, {start: HOME + '?guide=0'});

/* ------------------------------ the guide's autopilot, every step ------------------------------ */
const overlap = (a, b) => Math.max(0, Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top)) * Math.max(0, Math.min(a.right, b.right) - Math.max(a.left, b.left));
async function autopilotWalk(p) {
  const log = [];
  const callout = (s) => p.locator(`.gd-callout[data-step="${s}"]`);
  const check = async (s) => {
    // the callout must not cover the top of what it points at
    const r = await p.evaluate(() => {
      const c = document.querySelector('.gd-callout')?.getBoundingClientRect(); const g = document.querySelector('.gd-ring')?.getBoundingClientRect();
      return c && g ? {c: {top: c.top, bottom: c.bottom, left: c.left, right: c.right}, g: {top: g.top + 6, bottom: Math.min(g.bottom, g.top + 90), left: g.left, right: g.right}} : null;
    });
    if (r && overlap(r.c, r.g) > 0) throw new Error(`callout covers its target at step ${s}`);
  };
  for (const s of ['type', 'pick']) {
    await callout(s).waitFor({timeout: 8000}); await check(s);
    await p.locator(`[data-guide-auto="${s}"]`).click();
  }
  await p.waitForURL(/\/home\/20715\/17141671882/, {timeout: 15000});
  for (const s of ['verdict', 'sales', 'sqft', 'rerun', 'next', 'brief']) {
    await callout(s).waitFor({timeout: 8000});
    const body = await p.locator('.gd-callout .gd-body').innerText(); log.push(`${s}: ${body.slice(0, 60)}`);
    await check(s);
    await p.locator(`[data-guide-auto="${s}"]`).click();
    if (['verdict', 'sales', 'rerun', 'next'].includes(s)) {
      await p.locator('[data-guide-auto="next"]').waitFor({timeout: 15000});
      const said = await p.locator('.gd-callout .gd-body').innerText();
      if (s === 'rerun') {
        const card = await p.locator('[data-guide="scenario-result"]').getAttribute('data-value');
        if (!said.includes(card)) throw new Error(`re-run explanation "${said}" doesn't match the card ${card}`);
        const sq = await p.locator('#sqft').inputValue(); log.push(`sqft typed ${sq}`);
      }
      if (s === 'verdict' && !said.includes(await p.locator('.result').getAttribute('data-state'))) throw new Error('verdict explanation misses the state value');
      await p.waitForTimeout(900); // let a long smooth scroll settle
      await check(s + ' explained');
      await p.locator('[data-guide-auto="next"]').click();
    }
  }
  await p.waitForURL(/\/brief\//, {timeout: 10000});
  await callout('done').waitFor({timeout: 5000});
  return log;
}
for (const vp of [D, M]) {
  await flow('guide autopilot: every step, fresh visit', vp, async (p) => {
    const log = await autopilotWalk(p);
    return {ok: await noHScroll(p), note: log.filter(l => /sqft typed/.test(l)).join('')};
  }, {start: '/?guide=1'});
}
await flow('guide autopilot with reduced motion', D, async (p) => { await autopilotWalk(p); return {ok: true, note: ''}; }, {start: '/?guide=1', reducedMotion: 'reduce'});
await flow('guide: reload mid-flow keeps the step; revisit starts at type', D, async (p) => {
  await p.goto(B + HOME + '?guide=1', {waitUntil: 'networkidle'});
  await p.locator('[data-guide-auto="verdict"]').click(); await p.locator('[data-guide-auto="next"]').click();
  await p.locator('.gd-callout[data-step="sales"]').waitFor();
  await p.reload({waitUntil: 'networkidle'});
  const kept = await p.locator('.gd-callout[data-step="sales"]').count();
  await p.goto(B + '/?guide=1', {waitUntil: 'networkidle'});
  const again = await p.locator('.gd-callout[data-step="type"]').count();
  return {ok: kept === 1 && again === 1, note: `after reload: sales ${kept}; revisit: type ${again}`};
}, {start: null});
await flow('guide: user does it themselves', D, async (p) => {
  await p.locator('.gd-self').click(); await p.keyboard.type('5010 Edgewood', {delay: 40});
  await p.locator('.gd-callout[data-step="pick"]').waitFor({timeout: 6000});
  await p.getByRole('option').first().click(); await atHome(p);
  await p.locator('.gd-callout[data-step="verdict"]').waitFor();
  await p.locator('#sqft').fill('1500'); await p.locator('.gd-callout[data-step="rerun"]').waitFor({timeout: 4000});
  await p.getByRole('button', {name: /re-run the estimate/i}).click(); await p.locator('.gd-callout[data-step="next"]').waitFor({timeout: 4000});
  return {ok: true, note: ''};
}, {start: '/?guide=1'});
await flow('guide: non-residential parcel skips sales and the size test', D, async (p) => {
  await p.locator('[data-guide-auto="verdict"]').click(); const said = await p.locator('.gd-callout .gd-body').innerText();
  await p.locator('[data-guide-auto="next"]').click();
  await p.locator('.gd-callout[data-step="next"]').waitFor({timeout: 6000});
  return {ok: /no estimate/i.test(said), note: said.slice(0, 80)};
}, {start: '/home/20715/17073369337?guide=1'});
await flow('guide: home with no comparable sales', D, async (p) => {
  await p.locator('[data-guide-auto="verdict"]').click(); await p.locator('[data-guide-auto="next"]').click();
  await p.locator('.gd-callout[data-step="sales"]').waitFor(); const body = await p.locator('.gd-callout .gd-body').innerText();
  await p.locator('[data-guide-auto="sales"]').click(); await p.locator('[data-guide-auto="next"]').click();
  await p.locator('.gd-callout[data-step="sqft"]').waitFor();
  return {ok: /No comparable sales/.test(body), note: body.slice(0, 70)};
}, {start: '/home/20608/17080829804?guide=1'});

/* ------------------------------ other pages ------------------------------ */
await flow('/appeal: route cards + deadline calculator, both modes', D, async (p) => {
  await p.locator('#calc-date').fill('2026-12-01'); const a = await p.locator('.calc-card').innerText();
  await p.getByRole('button', {name: 'Date I bought'}).click(); await p.locator('#calc-date').fill('2026-03-02'); const b = await p.locator('.calc-card').innerText();
  return {ok: /Notice appeal due/.test(a) && /New-owner appeal due/.test(b), note: ''};
}, {start: '/appeal'});
await flow('/county: filter, tabs, ZIP page', D, async (p) => {
  const tab = p.getByRole('tab').nth(1); await tab.click(); const sel = await tab.getAttribute('aria-selected');
  const f = p.locator('input[type="search"], input[placeholder]').first(); await f.fill('20715'); await p.waitForTimeout(300);
  await p.locator('a[href="/county/20715"]').first().click(); await p.waitForURL(/\/county\/20715/);
  return {ok: sel === 'true', note: ''};
}, {start: '/county'});
await flow('/method: contents links + accordion', D, async (p) => {
  await p.locator('a[href="#model"]').first().click(); const hash = p.url().endsWith('#model');
  const t = p.getByRole('button', {name: 'Privacy'}); await t.click(); const open = await t.getAttribute('aria-expanded');
  return {ok: hash && open === 'true', note: ''};
}, {start: '/method'});

/* ------------------------------ every route: errors, links, horizontal scroll ------------------------------ */
const ROUTES = ['/', HOME, '/brief/20715/17141671882', '/appeal', '/county', '/county/20715', '/method', '/about', '/demo', '/no-such-page'];
for (const vp of [D, M]) {
  await flow('every route: no errors, no sideways scroll, no dead links', vp, async (p) => {
    const bad = []; const seen = new Set();
    for (const r of ROUTES) {
      const res = await p.goto(B + r + (r.includes('?') ? '&' : '?') + 'guide=0', {waitUntil: 'networkidle'});
      if ((res?.status() ?? 0) >= 400 && r !== '/no-such-page') bad.push(`${r} ${res?.status()}`);
      if (!(await noHScroll(p))) bad.push(`${r} scrolls sideways`);
      if (!(await p.getByRole('navigation', {name: 'Main'}).getByRole('link', {name: 'Check my home'}).count())) bad.push(`${r} no "Check my home"`);
      for (const h of await p.$$eval('a[href^="/"]', as => as.map(a => a.getAttribute('href')))) {
        const u = h.split('#')[0]; if (!u || seen.has(u)) continue; seen.add(u);
        const s = (await p.request.get(B + u)).status(); if (s >= 400) bad.push(`dead link ${u} (${s}) on ${r}`);
      }
    }
    return {ok: bad.length === 0, note: `${seen.size} links checked ${bad.slice(0, 4).join('; ')}`};
  }, {start: null});
}

console.log(results.join('\n'));
await br.close();
process.exit(results.some(r => r.startsWith('FAIL')) ? 1 : 0);
