// node scripts/.globeshot.mjs <out-hover.png> <out-match.png>
import { chromium } from 'playwright';
const [, , outHover, outMatch] = process.argv;
const browser = await chromium.launch({ args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
const requests = [];
page.on('pageerror', (e) => console.log(`[pageerror] ${e.message}`));
await page.goto('http://localhost:5173/?tex=1024', { waitUntil: 'load' });
await page.waitForTimeout(12000);
page.on('request', (r) => requests.push(r.url()));
// stop the auto-rotation by "grabbing" briefly, then hover over Africa
await page.mouse.move(640, 430);
await page.waitForTimeout(1500);
await page.mouse.move(650, 440);
await page.waitForTimeout(800);
await page.mouse.move(655, 445);
await page.waitForTimeout(2500);
await page.screenshot({ path: outHover, timeout: 90000 });
console.log('requests during hover:', requests.filter((u) => !u.includes('/node_modules/') && !u.includes('/src/')).length, requests.slice(0, 5));
await page.getByRole('button', { name: 'Vibe match' }).click();
await page.waitForTimeout(8000);
await page.screenshot({ path: outMatch, timeout: 90000 });
await browser.close();
