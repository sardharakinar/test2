import { chromium } from 'playwright';
import fs from 'node:fs';
fs.mkdirSync('shots', { recursive: true });
const widths = [360, 390, 768, 1024, 1366];
const store = [
  ['mk-home', 'http://localhost:3000/'],
  ['mk-pricing', 'http://localhost:3000/pricing'],
  ['mk-demo', 'http://localhost:3000/book-demo'],
  ['st-home', 'http://localhost:3000/store/surana?branch=mumbai'],
  ['st-list', 'http://localhost:3000/store/surana/products?branch=mumbai'],
  ['st-product', 'http://localhost:3000/store/surana/products/plain-gold-band-ring005?branch=surat'],
  ['st-catalogue', 'http://localhost:3000/store/surana/catalogues/bridal-collection-2026'],
  ['st-enquiry', 'http://localhost:3000/store/surana/enquiry?branch=surat'],
  ['st-branches', 'http://localhost:3000/store/surana/branches'],
];
const admin = [
  ['ad-dashboard', '/app/dashboard'],
  ['ad-products', '/app/products'],
  ['ad-product-edit', null],
  ['ad-inventory', '/app/inventory'],
  ['ad-enquiries', '/app/enquiries'],
  ['ad-branches', '/app/branches'],
  ['ad-catalogues', '/app/catalogues'],
  ['ad-domains', '/app/domains'],
  ['ad-staff', '/app/staff'],
];
const platform = [['pa-dashboard', '/platform/dashboard'], ['pa-tenants', '/platform/tenants'], ['pa-plans', '/platform/plans']];

const browser = await chromium.launch(process.env.CHROME ? { executablePath: process.env.CHROME } : {});
const results = [];

async function check(page, name, w) {
  await page.waitForTimeout(900);
  const info = await page.evaluate(() => {
    const vw = document.documentElement.clientWidth;
    const sw = document.documentElement.scrollWidth;
    const offenders = [];
    for (const el of document.querySelectorAll('body *')) {
      const r = el.getBoundingClientRect();
      if (r.width === 0 || r.height === 0) continue;
      const cs = getComputedStyle(el);
      if (cs.position === 'fixed') continue;
      let p = el.parentElement, clipped = false;
      while (p && p !== document.body) {
        const ps = getComputedStyle(p);
        if (/(auto|scroll|hidden|clip)/.test(ps.overflowX)) { clipped = true; break; }
        p = p.parentElement;
      }
      if (!clipped && r.right > vw + 1) offenders.push(`${el.tagName.toLowerCase()}${el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : ''} →${Math.round(r.right)}`);
    }
    return { vw, sw, offenders: offenders.slice(0, 4) };
  });
  const ok = info.sw <= info.vw + 1 && info.offenders.length === 0;
  results.push({ name, w, ok, ...info });
  await page.screenshot({ path: `shots/${name}-${w}.png`, fullPage: false });
}

for (const w of widths) {
  const ctx = await browser.newContext({ viewport: { width: w, height: w < 800 ? 844 : 900 }, isMobile: w < 800, hasTouch: w < 800 });
  const page = await ctx.newPage();
  for (const [name, url] of store) { await page.goto(url, { waitUntil: 'networkidle' }); await check(page, name, w); }
  await page.goto('http://localhost:4300/login', { waitUntil: 'networkidle' });
  await check(page, 'ad-login', w);
  await page.fill('input[type=email], input[formcontrolname=email]', 'owner@surana.demo');
  await page.fill('input[type=password]', 'Demo@12345');
  await page.click('button.submit');
  await page.waitForURL(/\/app\//);
  for (const [name, path] of admin) {
    if (path) await page.goto('http://localhost:4300' + path, { waitUntil: 'networkidle' });
    else {
      await page.goto('http://localhost:4300/app/products', { waitUntil: 'networkidle' });
      const id = await page.evaluate(async () => (await (await fetch('/api/admin/products?search=RING005')).json()).items[0].id);
      await page.goto('http://localhost:4300/app/products/' + id, { waitUntil: 'networkidle' });
    }
    await check(page, name, w);
  }
  await ctx.close();
  const ctx2 = await browser.newContext({ viewport: { width: w, height: 900 }, isMobile: w < 800 });
  const p2 = await ctx2.newPage();
  await p2.goto('http://localhost:4300/login', { waitUntil: 'networkidle' });
  await p2.fill('input[type=email], input[formcontrolname=email]', 'superadmin@jewelryhub.demo');
  await p2.fill('input[type=password]', 'Demo@12345');
  await p2.click('button.submit');
  await p2.waitForURL(/\/platform\//);
  for (const [name, path] of platform) { await p2.goto('http://localhost:4300' + path, { waitUntil: 'networkidle' }); await check(p2, name, w); }
  await ctx2.close();
}
await browser.close();
const bad = results.filter((r) => !r.ok);
console.log(`checked ${results.length} page/width combos, problems: ${bad.length}`);
for (const r of bad) console.log(`${r.name} @${r.w}: page ${r.sw}px > ${r.vw}px  ${r.offenders.join(' | ')}`);
