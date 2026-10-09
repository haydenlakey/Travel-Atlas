import { geoArea, geoEquirectangular, geoGraticule, geoPath } from 'd3-geo';
import type { World } from '../lib/geo';
import { rng } from '../lib/geo';
import { countryByIso3 } from '../data/countries';
import { CREATURES, type CreatureSite } from './creatures';

export interface GlobeTextureInput {
  world: World;
  visited: Set<string>;
  wish: Set<string>;
  homeIso?: string;
  creatures: CreatureSite[];
  terra: { lat: number; lng: number; text: string }[];
  /** Optional per-country fill (used by the "vibe match" mode), overriding the land colour. */
  shade?: Map<string, string>;
}

export const OCEAN = '#16243b';
export const LAND = '#34435b';
const LAND_EDGE = '#55667f';
const VISITED = '#2dd4bf';
const WISH = '#fbbf24';
const HOME = '#a78bfa';
const LABEL = 'rgba(226, 232, 240, 0.55)';

const OCEANS: { lat: number; lng: number; text: string; size?: number }[] = [
  { lat: 14, lng: -38, text: 'ATLANTIC OCEAN' },
  { lat: -8, lng: -135, text: 'PACIFIC OCEAN', size: 1.2 },
  { lat: 8, lng: 172, text: 'PACIFIC OCEAN' },
  { lat: -14, lng: 80, text: 'INDIAN OCEAN' },
  { lat: -62, lng: -80, text: 'SOUTHERN OCEAN' },
  { lat: 80, lng: -20, text: 'ARCTIC OCEAN', size: 0.8 },
];

export function paintGlobeTexture(canvas: HTMLCanvasElement, input: GlobeTextureInput) {
  const W = canvas.width;
  const H = canvas.height;
  const u = W / 1365; // ≈ 1 screen px at the default zoom
  const ctx = canvas.getContext('2d')!;
  const projection = geoEquirectangular()
    .scale(W / (2 * Math.PI))
    .translate([W / 2, H / 2])
    .precision(0.5);
  const path = geoPath(projection, ctx);
  const { world } = input;
  const xy = (lng: number, lat: number) => projection([lng, lat]) as [number, number];

  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';

  // Ocean, with a whisper of depth towards the poles.
  const sea = ctx.createLinearGradient(0, 0, 0, H);
  sea.addColorStop(0, '#111c30');
  sea.addColorStop(0.5, OCEAN);
  sea.addColorStop(1, '#111c30');
  ctx.fillStyle = sea;
  ctx.fillRect(0, 0, W, H);

  // A single soft coastal halo — the modern descendant of engraved water-lining.
  ctx.beginPath();
  path(world.land);
  ctx.strokeStyle = 'rgba(94, 234, 212, 0.07)';
  ctx.lineWidth = 7 * u;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(94, 234, 212, 0.06)';
  ctx.lineWidth = 3.5 * u;
  ctx.stroke();

  // Graticule, beneath the land.
  ctx.beginPath();
  path(geoGraticule().step([15, 15])());
  ctx.strokeStyle = 'rgba(148, 163, 184, 0.13)';
  ctx.lineWidth = 0.6 * u;
  ctx.stroke();
  const parallel = (lat: number, alpha: number, dash: number[]) => {
    const [, y] = xy(0, lat);
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(W, y);
    ctx.setLineDash(dash.map((d) => d * u));
    ctx.strokeStyle = `rgba(148, 163, 184, ${alpha})`;
    ctx.lineWidth = 0.8 * u;
    ctx.stroke();
    ctx.setLineDash([]);
  };
  parallel(0, 0.32, []);
  parallel(23.44, 0.18, [5, 4]);
  parallel(-23.44, 0.18, [5, 4]);

  // Land.
  ctx.beginPath();
  path(world.land);
  ctx.fillStyle = LAND;
  ctx.fill();

  // Optional choropleth (vibe-match mode) and visited/home fills.
  for (const f of world.countries) {
    const k = f.properties.k;
    let fill: string | undefined = input.shade?.get(k);
    if (input.visited.has(k)) fill = VISITED;
    else if (k === input.homeIso) fill = HOME;
    if (!fill) continue;
    ctx.beginPath();
    path(f);
    ctx.globalAlpha = input.visited.has(k) ? 0.92 : k === input.homeIso ? 0.75 : 1;
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.globalAlpha = 1;
  }

  // Wishlist countries: fine amber hatching, so they read as "pencilled in".
  for (const f of world.countries) {
    const k = f.properties.k;
    if (!input.wish.has(k) || input.visited.has(k)) continue;
    const b = path.bounds(f);
    const h = b[1][1] - b[0][1];
    ctx.save();
    ctx.beginPath();
    path(f);
    ctx.clip();
    ctx.fillStyle = 'rgba(251, 191, 36, 0.12)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(251, 191, 36, 0.75)';
    ctx.lineWidth = 0.9 * u;
    for (let x = b[0][0] - h; x < b[1][0]; x += 3.6 * u) {
      ctx.beginPath();
      ctx.moveTo(x, b[1][1]);
      ctx.lineTo(x + h, b[0][1]);
      ctx.stroke();
    }
    ctx.restore();
    ctx.beginPath();
    path(f);
    ctx.strokeStyle = WISH;
    ctx.lineWidth = 1 * u;
    ctx.stroke();
  }

  // Borders and coast.
  ctx.beginPath();
  path(world.borders);
  ctx.strokeStyle = 'rgba(11, 17, 32, 0.75)';
  ctx.lineWidth = 0.8 * u;
  ctx.stroke();
  ctx.beginPath();
  path(world.land);
  ctx.strokeStyle = LAND_EDGE;
  ctx.lineWidth = 0.7 * u;
  ctx.stroke();

  // Lettering.
  const label = (
    text: string,
    lng: number,
    lat: number,
    px: number,
    opts: { color?: string; spacing?: number; weight?: number; italic?: boolean; serif?: boolean } = {},
  ) => {
    const [x, y] = xy(lng, lat);
    const stretch = 1 / Math.max(0.25, Math.cos((lat * Math.PI) / 180));
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(stretch, 1);
    const family = opts.serif ? '"Instrument Serif", Georgia, serif' : 'Inter, system-ui, sans-serif';
    ctx.font = `${opts.italic ? 'italic ' : ''}${opts.weight ?? 500} ${px * u}px ${family}`;
    if ('letterSpacing' in ctx) (ctx as CanvasRenderingContext2D & { letterSpacing: string }).letterSpacing = `${(opts.spacing ?? 0) * u}px`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = opts.color ?? LABEL;
    ctx.fillText(text, 0, 0);
    ctx.restore();
  };

  for (const o of OCEANS) label(o.text, o.lng, o.lat, 6.5 * (o.size ?? 1), { color: 'rgba(148, 163, 184, 0.45)', spacing: 4, weight: 500 });

  for (const f of world.countries) {
    const k = f.properties.k;
    const info = countryByIso3(k);
    if (!info) continue;
    const area = geoArea(f);
    const visited = input.visited.has(k);
    if (!visited && area < 0.012) continue;
    const size = Math.max(3.6, Math.min(7, Math.sqrt(area) * 40));
    label(info.name.toUpperCase(), info.label[0], info.label[1], visited ? Math.max(size, 5) : size, {
      spacing: 1.2,
      weight: visited ? 700 : 500,
      color: visited ? 'rgba(4, 47, 46, 0.9)' : 'rgba(203, 213, 225, 0.42)',
    });
  }

  for (const t of input.terra) label(t.text, t.lng, t.lat, 7.5, { italic: true, serif: true, color: 'rgba(203, 213, 225, 0.45)' });

  // Sea creatures, as fine single-weight line drawings: the "here be dragons" nod.
  for (const c of input.creatures) {
    const [x, y] = xy(c.lng, c.lat);
    const stretch = 1 / Math.cos((c.lat * Math.PI) / 180);
    const s = 0.4 * u * (c.scale ?? 1);
    ctx.save();
    ctx.translate(x, y);
    ctx.scale(s * stretch * (c.flip ? -1 : 1), s);
    for (const part of CREATURES[c.kind]) {
      const p = new Path2D(part.d);
      if (part.fill) {
        ctx.fillStyle = 'rgba(22, 36, 59, 0.9)';
        ctx.fill(p);
      }
      if (part.solid) {
        ctx.fillStyle = 'rgba(148, 163, 184, 0.7)';
        ctx.fill(p);
      }
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.55)';
      ctx.lineWidth = 1.3;
      ctx.stroke(p);
    }
    ctx.restore();
    label(c.caption, c.lng, c.lat - 3.6 * (c.scale ?? 1), 4.2, { italic: true, serif: true, color: 'rgba(148, 163, 184, 0.6)' });
  }

  // The faintest grain, so large flat areas don't band on cheap screens.
  ctx.globalCompositeOperation = 'overlay';
  const r = rng(11);
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let i = 0; i < 2500; i++) ctx.fillRect(r() * W, r() * H, 1.5 * u, 1.5 * u);
  ctx.restore();
}
