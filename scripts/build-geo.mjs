// Builds the cartographic base data from Natural Earth (public domain).
//   node scripts/build-geo.mjs
// Outputs:
//   public/geo/countries-50m.json  – quantized TopoJSON, properties { k: key, n: name }
//   src/data/countries.json        – small index used everywhere else (names, continents, label points)
import { mkdir, readFile, writeFile, access } from 'node:fs/promises';
import { topology } from 'topojson-server';
import { presimplify, simplify, quantile } from 'topojson-simplify';
import { quantize } from 'topojson-client';

const SRC =
  'https://raw.githubusercontent.com/nvkelso/natural-earth-vector/master/geojson/ne_50m_admin_0_countries.geojson';
const CACHE = 'scripts/.cache/ne_50m_admin_0_countries.geojson';

async function exists(p) {
  try {
    await access(p);
    return true;
  } catch {
    return false;
  }
}

if (!(await exists(CACHE))) {
  console.log('Downloading Natural Earth 50m countries…');
  const res = await fetch(SRC);
  if (!res.ok) throw new Error(`Download failed: ${res.status}`);
  await mkdir('scripts/.cache', { recursive: true });
  await writeFile(CACHE, await res.text());
}

const geo = JSON.parse(await readFile(CACHE, 'utf8'));

const keyOf = (p) => {
  for (const c of [p.ISO_A3_EH, p.ISO_A3, p.ADM0_A3]) if (c && c !== '-99') return c;
  return p.ADM0_A3;
};
const iso2Of = (p) => {
  for (const c of [p.ISO_A2_EH, p.ISO_A2]) if (c && c !== '-99') return c;
  return '';
};

// Keys must be unique: a few territories share their parent's ISO code in Natural Earth
// (Ashmore & Cartier and the Indian Ocean Territories are both "AUS"). The feature whose
// own ADM0_A3 matches keeps the ISO code; the others fall back to their ADM0_A3.
const claimed = new Map();
for (const f of geo.features) {
  const k = keyOf(f.properties);
  if (f.properties.ADM0_A3 === k || !claimed.has(k)) claimed.set(k, f);
}

const index = [];
const features = geo.features.map((f) => {
  const p = f.properties;
  const k = claimed.get(keyOf(p)) === f ? keyOf(p) : p.ADM0_A3;
  index.push({
    iso3: k,
    iso2: iso2Of(p),
    name: p.NAME,
    longName: p.NAME_LONG,
    continent: p.CONTINENT === 'Seven seas (open ocean)' ? 'Oceania' : p.CONTINENT,
    subregion: p.SUBREGION,
    label: [round(p.LABEL_X), round(p.LABEL_Y)],
    sovereign: p.TYPE === 'Sovereign country' || p.TYPE === 'Country',
  });
  return { type: 'Feature', id: k, properties: { k, n: p.NAME }, geometry: f.geometry };
});

function round(x) {
  return Math.round(x * 1000) / 1000;
}

let topo = topology({ countries: { type: 'FeatureCollection', features } });
topo = presimplify(topo);
topo = simplify(topo, quantile(topo, 0.5));
// drop the simplification weights, then quantize + delta-encode
topo.arcs = topo.arcs.map((arc) => arc.map(([x, y]) => [x, y]));
topo = quantize(topo, 1e5);

await mkdir('public/geo', { recursive: true });
await writeFile('public/geo/countries-50m.json', JSON.stringify(topo));
index.sort((a, b) => a.name.localeCompare(b.name));
await writeFile('src/data/countries.json', JSON.stringify(index));
console.log(`Wrote ${features.length} countries.`);
