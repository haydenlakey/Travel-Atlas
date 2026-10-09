import * as maplibregl from 'maplibre-gl';
import type { LayerSpecification, StyleSpecification } from 'maplibre-gl';
// MapLibre locates its worker relative to its own module, which bundlers break; give it a bundled copy.
import workerUrl from 'maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url';

maplibregl.setWorkerUrl(workerUrl);

export { maplibregl };

// OpenFreeMap: free vector tiles, no key, no account.
const STYLE_URL = 'https://tiles.openfreemap.org/styles/positron';

const C = {
  paper: '#f7f6f2',
  water: '#d4e3ef',
  waterLine: '#a9c1d4',
  park: '#dde9d5',
  building: '#e9e6df',
  buildingLine: '#d6d1c6',
  road: '#ffffff',
  casing: '#d9d4c9',
  rail: '#9aa3ad',
  boundary: '#98a2b3',
  ink: '#344054',
  halo: '#ffffff',
};

let stylePromise: Promise<StyleSpecification> | null = null;

/** OpenFreeMap's Positron, nudged into the atlas palette. */
export function atlasStyle(): Promise<StyleSpecification> {
  stylePromise ??= fetch(STYLE_URL)
    .then((r) => r.json() as Promise<StyleSpecification>)
    .then((style) => {
      style.layers = style.layers.map((l) => restyle(l)).filter(Boolean) as LayerSpecification[];
      return style;
    })
    .catch((e) => {
      stylePromise = null;
      throw e;
    });
  return stylePromise;
}

function restyle(layer: LayerSpecification): LayerSpecification | null {
  const id = layer.id.toLowerCase();
  const l = structuredClone(layer) as LayerSpecification & { paint?: Record<string, unknown> };
  l.paint ??= {};
  switch (l.type) {
    case 'background':
      l.paint['background-color'] = C.paper;
      break;
    case 'fill':
      if (id.includes('water') || id.includes('ocean')) l.paint['fill-color'] = C.water;
      else if (id.includes('building')) {
        l.paint['fill-color'] = C.building;
        l.paint['fill-outline-color'] = C.buildingLine;
      } else if (/park|wood|grass|landcover|forest|cemetery|pitch/.test(id)) {
        l.paint['fill-color'] = C.park;
        l.paint['fill-opacity'] = 0.8;
      }
      break;
    case 'line':
      if (id.includes('water')) l.paint['line-color'] = C.waterLine;
      else if (id.includes('boundary') || id.includes('admin')) {
        l.paint['line-color'] = C.boundary;
        l.paint['line-dasharray'] = [3, 2];
      } else if (id.includes('rail') || id.includes('transit')) l.paint['line-color'] = C.rail;
      else if (id.includes('casing')) l.paint['line-color'] = C.casing;
      else if (/road|highway|street|path|bridge|tunnel/.test(id)) l.paint['line-color'] = C.road;
      break;
    case 'symbol':
      l.paint['text-color'] = id.includes('water') ? '#4a6c86' : C.ink;
      l.paint['text-halo-color'] = C.halo;
      l.paint['text-halo-width'] = 1.4;
      break;
    case 'fill-extrusion':
      return null;
  }
  return l;
}
