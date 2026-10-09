// node scripts/.fullshot.mjs <path> <out.png> [width] [wait]  — captures the whole scrolling page
import { chromium } from 'playwright';
const [, , path, out, w = '1280', wait = '5000'] = process.argv;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: +w, height: 900 } });
const logs = [];
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push(`[${m.type()}] ${m.text().slice(0, 200)}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.route('**/*', (r) => (/^(about|data):/.test(r.request().url()) ? r.continue() : r.continue()));
await page.goto('http://localhost:5173' + path, { waitUntil: 'load' });
await page.waitForTimeout(+wait);
const h = await page.evaluate(() => document.querySelector('.page-scroll')?.scrollHeight ?? 900);
await page.setViewportSize({ width: +w, height: Math.min(h, 7000) });
await page.waitForTimeout(1500);
await page.screenshot({ path: out });
console.log(`height ${h}`, logs.slice(0, 15).join('\n') || 'no console errors');
await browser.close();
