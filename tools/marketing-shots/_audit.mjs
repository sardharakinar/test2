import { chromium } from 'playwright';
import fs from 'fs';
const OUT = process.argv[2];
const which = process.argv[3];
fs.mkdirSync(OUT, { recursive: true });
const VIEWPORTS = [[360, 740, 'm360'], [390, 844, 'm390'], [768, 1024, 't768'], [1024, 768, 'l1024'], [1440, 900, 'd1440'], [1920, 1080, 'd1920']];
const env = fs.readFileSync('../../apps/backend/.env', 'utf8');
const KEY = (env.match(/^SUPER_ADMIN_LOGIN_KEY=(.*)$/m) || [])[1]?.trim();

const MARKETING = 'http://localhost:3001';
const marketingUrls = ['/', '/features', '/pricing', '/how-it-works', '/about', '/contact', '/book-demo', '/demo', '/login', '/nope-404'];
const STORE = 'http://localhost:3000';
const storeUrls = ['/', '/?branch=rajkot', '/products', '/products?branch=mumbai', '/products/diamond-cluster-nose-pin-nose001', '/catalogues',
  '/catalogues/daily-wear-lightweight', '/branches', '/enquiry', '/nope-404', '/store/abc-jewellers', '/store/abc-jewellers/products'];
const ADMIN = 'http://localhost:4300';
const tenantUrls = ['/app/dashboard', '/app/products', '/app/products/new', '/app/categories', '/app/catalogues', '/app/inventory', '/app/branches', '/app/branches/new', '/app/enquiries', '/app/reports', '/app/staff', '/app/domains', '/app/settings', '/app/subscription', '/app/activity'];
const platformUrls = ['/platform/dashboard', '/platform/tenants', '/platform/tenants/new', '/platform/plans', '/platform/payments', '/platform/domains', '/platform/demo-requests', '/platform/login-page', '/platform/audit'];
const authUrls = ['/login', '/forgot-password'];

const check = () => {
  const vw = window.innerWidth;
  const res = { hScroll: 0, offenders: [], clipped: [], small: 0, smallEx: [], brokenImg: [], noAlt: 0 };
  const sc = [document.documentElement, document.querySelector('mat-sidenav-content'), document.querySelector('main')].filter(Boolean);
  res.hScroll = Math.max(...sc.map((e) => e.scrollWidth - e.clientWidth));
  const label = (e) => e.tagName.toLowerCase() + (e.id ? '#' + e.id : '') + (typeof e.className === 'string' && e.className ? '.' + e.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' "' + (e.innerText || e.getAttribute('aria-label') || '').trim().slice(0, 30).replace(/\s+/g, ' ') + '"';
  const insideScroller = (e) => { for (let p = e.parentElement; p && p !== document.body; p = p.parentElement) { const cs = getComputedStyle(p); if (/(auto|scroll|hidden|clip)/.test(cs.overflowX) && p.scrollWidth > p.clientWidth + 1 && !p.matches('mat-sidenav-content, main, html, body')) return true; } return false; };
  const visible = (e, r) => r.width > 0 && r.height > 0 && getComputedStyle(e).visibility !== 'hidden' && !e.closest('[aria-hidden="true"], .cdk-visually-hidden, .mat-drawer:not(.mat-drawer-opened):not(.mat-drawer-side)');
  for (const e of document.querySelectorAll('body *')) {
    const r = e.getBoundingClientRect();
    if (!visible(e, r)) continue;
    if ((r.right > vw + 1 || r.left < -1) && !insideScroller(e) && getComputedStyle(e).position !== 'fixed') {
      if (![...e.children].some((c) => { const cr = c.getBoundingClientRect(); return cr.right > vw + 1; })) res.offenders.push(label(e) + ` [${Math.round(r.left)}..${Math.round(r.right)}]`);
    }
    const cs = getComputedStyle(e);
    if (e.childElementCount === 0 && (e.innerText || '').trim() && /(hidden|clip)/.test(cs.overflowX) && e.scrollWidth > e.clientWidth + 2 && cs.textOverflow !== 'ellipsis') res.clipped.push(label(e));
  }
  if (vw < 1024) for (const e of document.querySelectorAll('a[href], button, [role=button], input[type=checkbox], mat-checkbox, mat-slide-toggle')) {
    const r = e.getBoundingClientRect();
    if (!visible(e, r)) continue;
    if (e.closest('p, li, td') && e.tagName === 'A' && r.height >= 16) continue;
    if (r.width < 24 || r.height < 24) { res.small++; if (res.smallEx.length < 4) res.smallEx.push(label(e) + ` ${Math.round(r.width)}x${Math.round(r.height)}`); }
  }
  for (const i of document.querySelectorAll('img')) { if (i.complete && i.naturalWidth === 0 && i.getAttribute('src')) res.brokenImg.push(i.getAttribute('src').slice(0, 80)); if (!i.hasAttribute('alt')) res.noAlt++; }
  res.offenders = [...new Set(res.offenders)].slice(0, 6);
  res.clipped = [...new Set(res.clipped)].slice(0, 4);
  return res;
};

const b = await chromium.launch();
const report = [];
async function audit(name, base, urls, loginFn) {
  for (const [w, h, tag] of VIEWPORTS) {
    const ctx = await b.newContext({ viewport: { width: w, height: h }, hasTouch: w < 1024, isMobile: w < 768 });
    const p = await ctx.newPage();
    const errs = [];
    p.on('pageerror', (e) => errs.push(e.message.slice(0, 120)));
    p.on('console', (m) => { if (m.type() === 'error' && !/401|favicon|Download the React DevTools/.test(m.text())) errs.push(m.text().slice(0, 120)); });
    if (loginFn) await loginFn(p);
    for (const u of urls) {
      errs.length = 0;
      let status = 0;
      try { const r = await p.goto(base + u, { waitUntil: 'networkidle', timeout: 45000 }); status = r?.status() ?? 0; } catch (e) { report.push({ name, u, tag, fatal: e.message.slice(0, 80) }); continue; }
      await p.waitForTimeout(600);
      const res = await p.evaluate(check);
      const file = `${name}_${u.replace(/[^a-z0-9]+/gi, '_')}_${tag}.png`;
      if (['m360', 't768', 'd1440'].includes(tag)) await p.screenshot({ path: `${OUT}/${file}`, fullPage: true }).catch(() => {});
      report.push({ name, u, tag, status, ...res, errs: [...new Set(errs)].slice(0, 3) });
    }
    await ctx.close();
  }
}
const loginAs = (email, key) => async (p) => {
  await p.goto(ADMIN + (key ? '/super-admin/' + key : '/login'), { waitUntil: 'networkidle' });
  await p.waitForTimeout(800);
  await p.locator(`.demo button:has-text("${email}")`).click();
  await p.click('button.login-button');
  await p.waitForURL(/dashboard/, { timeout: 20000 });
};
if (which === 'marketing' || !which) await audit('marketing', MARKETING, marketingUrls);
if (which === 'store' || !which) await audit('store', STORE, storeUrls);
if (which === 'admin' || !which) {
  await audit('auth', ADMIN, authUrls);
  await audit('tenant', ADMIN, tenantUrls, loginAs('owner@surana.demo'));
  await audit('platform', ADMIN, platformUrls, loginAs('superadmin@jewelryhub.demo', KEY));
}
fs.writeFileSync(`${OUT}/report-${which || 'all'}.json`, JSON.stringify(report, null, 1));
const bad = report.filter((r) => r.fatal || r.hScroll > 1 || r.offenders?.length || r.clipped?.length || r.brokenImg?.length || r.errs?.length || (r.status && r.status >= 400 && !r.u.includes('404')));
for (const r of bad) console.log(JSON.stringify({ p: `${r.name}${r.u}`, v: r.tag, st: r.status, h: r.hScroll, off: r.offenders, clip: r.clipped, img: r.brokenImg, err: r.errs, fatal: r.fatal }));
const smalls = report.filter((r) => r.small);
console.log('--- small tap targets (<24px) on touch sizes:', smalls.length, 'page/size combos');
for (const r of smalls) console.log(`${r.name}${r.u} [${r.tag}] ${r.small}: ${r.smallEx.join(' | ')}`);
console.log('noAlt total', report.reduce((a, r) => a + (r.noAlt || 0), 0), 'checked', report.length);
await b.close();
