import { chromium } from 'playwright';
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';

const OUT = path.resolve(import.meta.dirname, '..', '..', 'marketing', 'screenshots');
fs.mkdirSync(OUT, { recursive: true });

const STORE = process.env.STORE_URL ?? 'http://localhost:3000';
const ADMIN = process.env.ADMIN_URL ?? 'http://localhost:4300';
const PRODUCT = '/store/surana/products/diamond-ring-ring001';

function localChromium() {
  const dir = path.join(os.homedir(), 'AppData', 'Local', 'ms-playwright');
  if (!fs.existsSync(dir)) return undefined;
  const builds = fs.readdirSync(dir).filter((d) => /^chromium-\d+$/.test(d)).sort().reverse();
  for (const b of builds) {
    const exe = path.join(dir, b, 'chrome-win64', 'chrome.exe');
    if (fs.existsSync(exe)) return exe;
  }
  return undefined;
}

const executablePath = process.env.CHROME ?? localChromium();
const browser = await chromium.launch(executablePath ? { executablePath } : {});

async function shot(page, name, opts = {}) {
  await page.waitForTimeout(opts.wait ?? 1200);
  await page.addStyleTag({ content: 'nextjs-portal{display:none!important}' });
  const file = path.join(OUT, `${name}.png`);
  await page.screenshot({ path: file, fullPage: false });
  console.log('saved', path.relative(process.cwd(), file));
}

const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, deviceScaleFactor: 1.5 });
let page = await desktop.newPage();
await page.goto(`${STORE}/store/surana?branch=mumbai`, { waitUntil: 'networkidle' });
await shot(page, 'store-home');
await page.goto(`${STORE}/store/surana/products?branch=mumbai`, { waitUntil: 'networkidle' });
await shot(page, 'store-products');
await page.goto(`${STORE}${PRODUCT}?branch=mumbai`, { waitUntil: 'networkidle' });
await shot(page, 'store-product');
await page.goto(`${STORE}/store/surana/branches`, { waitUntil: 'networkidle' });
await shot(page, 'store-branches');

await page.goto(`${ADMIN}/login`, { waitUntil: 'networkidle' });
await page.fill('input[type=email], input[formcontrolname=email]', 'owner@surana.demo');
await page.fill('input[type=password]', 'Demo@12345');
await page.click('button.login-button, button.submit');
await page.waitForURL(/\/app\//);
for (const [name, p] of [
  ['admin-dashboard', '/app/dashboard'],
  ['admin-products', '/app/products'],
  ['admin-inventory', '/app/inventory'],
  ['admin-enquiries', '/app/enquiries'],
  ['admin-catalogues', '/app/catalogues'],
  ['admin-branches', '/app/branches'],
]) {
  await page.goto(ADMIN + p, { waitUntil: 'networkidle' });
  await shot(page, name);
}
await page.goto(`${ADMIN}/app/inventory`, { waitUntil: 'networkidle' });
await page.getByRole('tab', { name: /all branches overview/i }).click();
await page.waitForLoadState('networkidle');
await shot(page, 'admin-stock-overview');
const id = await page.evaluate(async () => (await (await fetch('/api/admin/products?search=RING001')).json()).items[0].id);
await page.goto(`${ADMIN}/app/products/${id}`, { waitUntil: 'networkidle' });
await shot(page, 'admin-product-edit');
await desktop.close();

const mobile = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
page = await mobile.newPage();
await page.goto(`${STORE}/store/surana?branch=mumbai`, { waitUntil: 'networkidle' });
await shot(page, 'mobile-home');
await page.goto(`${STORE}${PRODUCT}?branch=mumbai`, { waitUntil: 'networkidle' });
await shot(page, 'mobile-product');
const add = page.getByRole('button', { name: /add to enquiry/i }).first();
if (await add.count()) {
  await add.click();
  await page.waitForTimeout(800);
  await page.goto(`${STORE}/store/surana/enquiry?branch=mumbai`, { waitUntil: 'networkidle' });
  await shot(page, 'mobile-enquiry');
} else {
  console.log('skipped mobile-enquiry: no "Add to enquiry" button found');
}
await mobile.close();
await browser.close();
