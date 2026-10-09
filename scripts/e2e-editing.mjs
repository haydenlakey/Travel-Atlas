// End-to-end check of the editing flows (needs `npm run dev` running). Clears this browser profile's demo data.
//   node scripts/e2e-editing.mjs <screenshot-prefix>
import { chromium } from 'playwright';
const out = process.argv[2];
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('console', (m) => m.type() === 'error' && errors.push(m.text().slice(0, 160)));
const step = (s) => console.log('✓', s);

process.on('unhandledRejection', async (e) => {
  console.log('FAILED:', String(e).split('\n')[0]);
  await page.screenshot({ path: out + '-fail.png' });
  console.log((await page.locator('body').innerText()).slice(0, 600));
  await browser.close();
  process.exit(1);
});
await page.goto('http://localhost:5173/trips');
await page.evaluate(() => localStorage.clear());
await page.reload();
await page.getByRole('button', { name: '+ New trip' }).click();
await page.getByLabel('Name').fill('Caucasus Wander');
await page.locator('input[type=date]').nth(0).fill('2026-05-01');
await page.locator('input[type=date]').nth(1).fill('2026-05-10');
await page.getByRole('button', { name: 'Create trip' }).click();
await page.waitForURL(/\/trip\//);
step('trip created → ' + page.url());

await page.getByRole('button', { name: '+ Add a city to this trip' }).click();
await page.getByRole('combobox', { name: 'Search for a city or town' }).fill('Tbilisi');
await page.getByRole('dialog').getByRole('option').first().waitFor({ timeout: 15000 });
await page.keyboard.press('Enter');
await page.getByRole('button', { name: 'Add stop' }).click();
await page.getByRole('link', { name: 'Tbilisi' }).first().waitFor();
step('stop added via Open-Meteo search');

await page.getByRole('button', { name: '+ Add a day' }).click();
await page.getByLabel('What happened').fill('Sulphur baths, then khachapuri the size of a boat.');
await page.getByRole('button', { name: 'Save' }).click();
await page.getByText('Sulphur baths').waitFor();
step('day logged');

await page.getByRole('link', { name: 'Tbilisi' }).first().click();
await page.waitForURL(/\/city\//);
await page.getByRole('button', { name: /Edit Hayden's review|Write/ }).first().click();
await page.getByLabel("Hayden's review").fill('Wine in clay jars, bread shaped like a canoe. 10/10.');
await page.getByRole('button', { name: 'Save' }).click();
await page.getByText('Wine in clay jars').waitFor();
step('review saved');

await page.getByRole('button', { name: 'Rate' }).click();
await page.getByRole('radiogroup', { name: 'Hayden: Food' }).getByRole('radio', { name: '5 out of 5' }).click();
await page.getByRole('radiogroup', { name: 'Suzelle: Food' }).getByRole('radio', { name: '3 out of 5' }).click();
await page.getByRole('button', { name: 'Done' }).click();
await page.getByText('disputed').waitFor();
step('ratings saved; disagreement detected');

await page.getByRole('button', { name: '+ Add a spot' }).click();
await page.getByLabel('Search for a spot').fill('Narikala');
await page.getByRole('button', { name: 'Search', exact: true }).click();
const first = page.locator('[role=dialog] ul button').first();
await first.waitFor({ timeout: 20000 });
await first.click();
await page.getByRole('button', { name: 'Save spot' }).click();
await page.getByText(/Narikala/).first().waitFor();
step('spot added via Nominatim');
await page.waitForTimeout(2500);
await page.screenshot({ path: out + '-city.png', fullPage: false });

await page.goto('http://localhost:5173/settings');
await page.getByRole('button', { name: 'Clear example data…' }).click();
await page.getByRole('button', { name: 'Yes, clear it' }).click();
await page.goto('http://localhost:5173/index');
const lisbon = await page.getByRole('link', { name: 'Lisbon' }).count();
const tbilisi = await page.getByRole('link', { name: 'Tbilisi' }).count();
step(`after clearing examples: Lisbon links ${lisbon} (expect 0), Tbilisi links ${tbilisi} (expect ≥1)`);
const stored = await page.evaluate(() => JSON.parse(localStorage.getItem('our-atlas:v1')));
step(`stored: ${stored.places.length} places, ${stored.trips.length} trips, ${stored.reviews.length} reviews, ${stored.spots.length} spots, ${stored.tripDays.length} days`);
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no console errors');
await browser.close();
