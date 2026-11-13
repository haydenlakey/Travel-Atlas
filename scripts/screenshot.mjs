// usage: node shot.mjs <path> <out.png> [width] [height] [waitMs] [clickSelector|script]
import { chromium } from 'playwright';
import { existsSync } from 'node:fs';
const [, , path = '/', out = 'shot.png', w = '1440', h = '900', wait = '4000', action = ''] = process.argv;
const browser = await chromium.launch({ executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined), args: ['--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'] });
const page = await browser.newPage({ viewport: { width: +w, height: +h }, deviceScaleFactor: 1 });
const logs = [];
page.on('console', (m) => (m.type() === 'error' || m.type() === 'warning') && logs.push(`[${m.type()}] ${m.text()}`));
page.on('pageerror', (e) => logs.push(`[pageerror] ${e.message}`));
await page.goto('http://localhost:5173' + path, { waitUntil: 'load' });
await page.waitForTimeout(+wait);
if (action) {
  if (action.startsWith('js:')) await page.evaluate(action.slice(3));
  else await page.click(action);
  await page.waitForTimeout(+wait);
}
await page.screenshot({ path: out, timeout: 90000 });
console.log(logs.slice(0, 25).join('\n') || 'no console errors');
await browser.close();
