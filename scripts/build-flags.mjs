// Renders every flag from the flag-icons package (MIT) into one small WebP sprite,
// so hover cards can show a flag without any network request.
//   node scripts/build-flags.mjs
// Outputs public/almanac/flags.webp and src/almanac/flags.json ({ code: index }).
import { readdir, readFile, writeFile, mkdir } from 'node:fs/promises';
import { chromium } from 'playwright';

const DIR = 'node_modules/flag-icons/flags/4x3';
const W = 40; // 2× the 20 px display width
const H = 30;
const COLS = 20;

const files = (await readdir(DIR)).filter((f) => /^[a-z]{2}\.svg$/.test(f)).sort();
const svgs = await Promise.all(files.map(async (f) => [f.slice(0, 2), await readFile(`${DIR}/${f}`, 'utf8')]));

const browser = await chromium.launch();
const page = await browser.newPage();
const dataUrl = await page.evaluate(
  async ({ svgs, W, H, COLS }) => {
    const rows = Math.ceil(svgs.length / COLS);
    const canvas = Object.assign(document.createElement('canvas'), { width: COLS * W, height: rows * H });
    const ctx = canvas.getContext('2d');
    for (let i = 0; i < svgs.length; i++) {
      const img = new Image();
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svgs[i][1]);
      await img.decode();
      ctx.drawImage(img, (i % COLS) * W, Math.floor(i / COLS) * H, W, H);
    }
    return canvas.toDataURL('image/webp', 0.9);
  },
  { svgs, W, H, COLS },
);
await browser.close();

await mkdir('public/almanac', { recursive: true });
await writeFile('public/almanac/flags.webp', Buffer.from(dataUrl.split(',')[1], 'base64'));
await writeFile('src/almanac/flags.json', JSON.stringify({ w: W, h: H, cols: COLS, codes: Object.fromEntries(svgs.map(([c], i) => [c, i])) }));
console.log(`Sprite of ${svgs.length} flags written.`);
