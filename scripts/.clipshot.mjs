// node scripts/.clipshot.mjs <path> <out.png> <selector> [width] [wait] [hoverSelector]
import { chromium } from 'playwright';
const [, , path, out, sel, w = '1280', wait = '5000', hover] = process.argv;
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: +w, height: 900 } });
page.on('pageerror', (e) => console.log(`[pageerror] ${e.message}`));
await page.goto('http://localhost:5173' + path, { waitUntil: 'load' });
await page.waitForTimeout(+wait);
const el = page.locator(sel).first();
await el.scrollIntoViewIfNeeded();
if (hover) await page.locator(hover).first().hover({ force: true });
await page.waitForTimeout(600);
await el.screenshot({ path: out });
await browser.close();
