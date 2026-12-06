import {createRequire} from 'node:module';
const require = createRequire('/Users/shugga/Desktop/pg-tax-checkup/web/package.json');
const {chromium} = require('playwright-core')  // run: node tests/e2e/flows.mjs <base-url>;
const B = process.argv[2];
let br; try { br = await chromium.launch(); } catch { br = await chromium.launch({channel:'chrome'}); }
const results = [];
async function flow(name, vp, steps) {
  const p = await br.newPage({viewport: vp}); const errs = [];
  p.on('pageerror', e => errs.push(e.message)); p.on('console', m => m.type()==='error' && errs.push(m.text()));
  await p.goto(B + '/?guide=0', {waitUntil: 'networkidle'});
  const inp = p.getByRole('combobox').first();
  let ok = false, note = '';
  try { ({ok, note} = await steps(p, inp)); } catch (e) { note = 'EXC ' + e.message.slice(0, 120); }
  results.push(`${ok ? 'PASS' : 'FAIL'}  ${name}  → ${p.url().replace(B,'')}  ${note} ${errs.length ? 'ERR:' + errs.slice(0,2).join(' | ').slice(0,160) : ''}`);
  await p.close();
}
const D = {width:1440,height:900}, M = {width:390,height:844};
const atHome = async (p) => { await p.waitForURL(/\/home\/\d{5}\/\d+/, {timeout: 10000}); await p.locator('section[aria-labelledby="pa"]').waitFor({timeout: 10000}); return true; };
await flow('street only → click street → click 2nd home', D, async (p, inp) => {
  await inp.click(); await p.keyboard.type('Whitehall Dr', {delay: 40}); await p.getByRole('option').first().waitFor();
  await p.getByRole('option').first().click(); await p.waitForTimeout(1500);
  const opts = await p.getByRole('option').allTextContents(); const hint = await p.locator('.search').innerText();
  await p.getByRole('option').nth(1).click(); return {ok: await atHome(p), note: `${opts.length} homes listed; hint: ${hint.split('\n').find(l=>/homes on/.test(l)) || '-'}`};
});
await flow('street pick → type number → Enter', D, async (p, inp) => {
  await inp.click(); await p.keyboard.type('Whitehall Dr', {delay: 40}); await p.getByRole('option').first().waitFor();
  await p.getByRole('option').first().click(); await p.waitForTimeout(1200);
  await p.keyboard.press('Home'); await p.keyboard.type('12404', {delay: 50}); await p.waitForTimeout(1200);
  const opts = await p.getByRole('option').allTextContents(); await p.keyboard.press('Enter'); return {ok: await atHome(p), note: `opts ${opts.slice(0,2)}`};
});
await flow('full address → click', D, async (p, inp) => { await inp.click(); await p.keyboard.type('12404 Whitehall', {delay: 40}); await p.getByRole('option').first().waitFor(); await p.getByRole('option').first().click(); return {ok: await atHome(p), note: ''}; });
await flow('full address → Enter', D, async (p, inp) => { await inp.click(); await p.keyboard.type('5010 Edgewood Rd', {delay: 40}); await p.waitForTimeout(900); await p.keyboard.press('Enter'); return {ok: await atHome(p), note: ''}; });
await flow('account number', D, async (p, inp) => { await inp.click(); await p.keyboard.type('17141671882', {delay: 30}); await p.getByRole('option').first().waitFor(); await p.getByRole('option').first().click(); return {ok: await atHome(p), note: ''}; });
await flow('example card', D, async (p) => { await p.locator('a[href^="/home/"]').first().click(); return {ok: await atHome(p), note: ''}; });
await flow('mobile street → home', M, async (p, inp) => { await inp.click(); await p.keyboard.type('Edgewood Rd', {delay: 40}); await p.getByRole('option').first().waitFor(); await p.getByRole('option').first().click(); await p.waitForTimeout(1500); await p.getByRole('option').first().click(); return {ok: await atHome(p), note: ''}; });
await flow('result page: re-run + brief', D, async (p) => {
  await p.goto(B + '/home/20715/17141671882?guide=0', {waitUntil: 'networkidle'});
  const sq = p.locator('#sqft'); await sq.fill('2100'); await p.getByRole('button', {name: /re-run the estimate/i}).click(); await p.waitForTimeout(2500);
  const txt = await p.locator('section[aria-labelledby="pd"]').innerText(); const changed = /2,100|2100/.test(txt);
  const brief = p.locator('a[href^="/brief/"]').first(); await brief.click(); await p.waitForURL(/\/brief\//, {timeout: 10000});
  return {ok: changed, note: `re-run shows new area: ${changed}; brief opened`};
});
console.log(results.join('\n')); await br.close();
