import { chromium } from 'playwright';
import { existsSync, mkdirSync, readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import assert from 'node:assert/strict';
const output = process.env.ATLAS_TEST_OUTPUT || '/tmp/atlas-readiness';
mkdirSync(output, { recursive: true });
const base = 'http://127.0.0.1:5174';
const server = spawn('npm', ['run', 'dev', '--', '--host', '127.0.0.1', '--port', '5174', '--strictPort'], {
  detached: process.platform !== 'win32',
  stdio: 'pipe',
  env: { ...process.env, VITE_SUPABASE_URL: '', VITE_SUPABASE_PUBLISHABLE_KEY: '', VITE_SUPABASE_ANON_KEY: '' },
});
let serverLog = '';
server.stdout.on('data', (b) => (serverLog += b));
server.stderr.on('data', (b) => (serverLog += b));
let browser;
try {
  for (let i = 0; i < 80; i++) {
    if (server.exitCode !== null) throw new Error(serverLog);
    try {
      if ((await fetch(base)).ok) break;
    } catch {}
    await new Promise((r) => setTimeout(r, 250));
    if (i === 79) throw new Error(serverLog);
  }
  browser = await chromium.launch({
    executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined),
    args: ['--no-sandbox', '--enable-unsafe-swiftshader', '--use-angle=swiftshader', '--ignore-gpu-blocklist'],
  });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 }, reducedMotion: 'reduce' });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto(base + '/trips');
  await page.getByRole('button', { name: '+ New trip' }).click();
  await page.getByLabel('Name', { exact: true }).fill('Readiness adventure');
  await page.getByRole('button', { name: 'Create trip' }).click();
  await page.waitForURL(/\/trip\//);
  const tripUrl = page.url();
  await page.getByRole('button', { name: '+ Add a day' }).click();
  await page.getByLabel('What happened').fill('Ready for our real memories.');
  await page.getByRole('button', { name: 'Save', exact: true }).click();
  await page.getByText('Ready for our real memories.').waitFor();
  await page.reload();
  await page.getByText('Ready for our real memories.').waitFor();
  console.log('PASS trip/day editing and reload persistence');
  const placeId = await page.evaluate(() => JSON.parse(localStorage.getItem('our-atlas:v1')).places.find((p) => p.city === 'Lisbon').id);
  await page.goto(base + '/city/' + placeId);
  const image = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 2200;
    c.height = 1800;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 2200, 1800);
    g.addColorStop(0, '#0d9488');
    g.addColorStop(1, '#2563eb');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, c.width, c.height);
    return c.toDataURL('image/png').split(',')[1];
  });
  await page
    .getByLabel('Add photos', { exact: true })
    .setInputFiles({ name: 'readiness-photo.png', mimeType: 'image/png', buffer: Buffer.from(image, 'base64') });
  await page.getByRole('button', { name: 'Edit photo readiness-photo', exact: true }).waitFor({ timeout: 20000 });
  await page.getByRole('button', { name: 'Edit photo readiness-photo', exact: true }).click();
  await page.getByLabel('Caption', { exact: true }).fill('A memory for both of us');
  await page.getByRole('button', { name: 'Save caption' }).click();
  await page.reload();
  await page.getByRole('button', { name: 'Enlarge photo: A memory for both of us' }).click();
  await page.getByRole('dialog').locator('img').waitFor();
  await page.waitForFunction(() => document.querySelector('[role="dialog"] img')?.naturalWidth > 0);
  await page.keyboard.press('Escape');
  const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('our-atlas:v1')));
  const photo = stored.photos.find((p) => p.caption === 'A memory for both of us');
  assert(photo.width <= 1600 && photo.height <= 1600);
  assert(photo.path.startsWith('idb:'));
  assert(photo.bytes < 400000);
  console.log('PASS photo compression, IndexedDB persistence, captions and lightbox');
  await page.screenshot({ path: output + '/city-desktop.png' });
  await page.goto(base + '/settings');
  const downloadPromise = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export full backup', exact: true }).click();
  const download = await downloadPromise;
  await download.saveAs(output + '/backup.json');
  const backup = JSON.parse(readFileSync(output + '/backup.json', 'utf8'));
  assert(backup.data.photos.find((p) => p.id === photo.id).path.startsWith('data:image/jpeg'));
  await page
    .getByLabel('Import backup', { exact: true })
    .setInputFiles({ name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify({ settings: {} })) });
  await page.getByRole('status').filter({ hasText: 'Import rejected' }).waitFor();
  assert.equal(await page.evaluate(() => JSON.parse(localStorage.getItem('our-atlas:v1')).places.length), stored.places.length);
  await page.getByLabel('Atlas title', { exact: true }).fill('Before restore');
  await page.getByLabel('Import backup', { exact: true }).setInputFiles(output + '/backup.json');
  await page.getByRole('dialog', { name: 'Restore this backup?' }).waitFor();
  const safety = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download safety backup & replace atlas' }).click();
  await (await safety).saveAs(output + '/before-import.json');
  await page.getByRole('status').filter({ hasText: 'Backup restored' }).waitFor({ timeout: 30000 });
  assert.equal(await page.getByLabel('Atlas title', { exact: true }).inputValue(), backup.data.settings.title);
  await page.getByLabel('Home name', { exact: true }).fill('Cape Town test home');
  await page.getByRole('button', { name: 'Save home base' }).click();
  await page.reload();
  assert.equal(await page.getByLabel('Home name', { exact: true }).inputValue(), 'Cape Town test home');
  await page.screenshot({ path: output + '/settings-desktop.png' });
  console.log('PASS full photo backup, rejected malformed import, safety backup, restored records and home settings');
  await page.goto(base + '/stats');
  await page.getByRole('heading', { name: 'Our travels, in numbers' }).waitFor();
  await page.screenshot({ path: output + '/stats-desktop.png' });
  await page.goto(base + '/passport');
  await page.getByRole('heading', { name: 'Our passport', exact: true }).waitFor();
  assert.equal(await page.locator('.passport-stamp').count(), 3);
  await page.screenshot({ path: output + '/passport-desktop.png' });
  await page.emulateMedia({ media: 'print' });
  assert.equal(await page.locator('.page-scroll').evaluate((el) => getComputedStyle(el).position), 'static');
  await page.pdf({ path: output + '/passport-a4.pdf', format: 'A4', printBackground: true });
  await page.emulateMedia({ media: 'screen' });
  console.log('PASS stats, passport stamps and flowing A4 print layout');
  await page.goto(base + '/?tex=1024');
  await page.getByRole('slider', { name: 'Travel timeline' }).waitFor();
  await page.getByRole('slider', { name: 'Travel timeline' }).fill('0');
  await page.getByRole('button', { name: 'Show all travels' }).waitFor();
  await page.getByRole('button', { name: 'Show all travels' }).click();
  await page.locator('canvas').first().waitFor();
  for (const route of ['/settings', '/stats', '/passport', '/city/' + placeId]) {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.goto(base + route);
    await page.locator('h1').waitFor();
    await page.waitForTimeout(200);
    assert(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth));
    await page.screenshot({ path: output + '/' + route.split('/')[1] + '-phone.png' });
  }
  await page.goto(base + '/city/' + placeId);
  await page.getByRole('button', { name: 'Edit photo A memory for both of us', exact: true }).click();
  await page.getByRole('button', { name: 'Delete photo', exact: true }).click();
  await page.getByRole('button', { name: 'Yes, delete', exact: true }).click();
  await page.getByRole('dialog').waitFor({ state: 'hidden' });
  assert.equal(await page.getByRole('button', { name: 'Enlarge photo: A memory for both of us' }).count(), 0);
  await page.goto(tripUrl);
  await page.getByText('Ready for our real memories.').waitFor();
  assert.deepEqual(errors, []);
  console.log('PASS timeline, phone layouts, photo deletion and no uncaught browser errors');
  console.log('Artifacts:', output);
} catch (e) {
  console.error(e);
  process.exitCode = 1;
} finally {
  await browser?.close();
  if (process.platform === 'win32') server.kill('SIGTERM');
  else {
    try {
      process.kill(-server.pid, 'SIGTERM');
    } catch {}
  }
  server.stdout.destroy();
  server.stderr.destroy();
}
