import { geoBounds, geoContains, geoInterpolate } from 'd3-geo';
import { feature, merge, mesh } from 'topojson-client';
import type { Topology, GeometryCollection } from 'topojson-specification';
import type { Feature, FeatureCollection, Geometry, MultiLineString, MultiPolygon } from 'geojson';

export type CountryFeature = Feature<Geometry, { k: string; n: string }>;

export interface World {
  countries: CountryFeature[];
  byKey: Map<string, CountryFeature>;
  land: MultiPolygon;
  borders: MultiLineString; // internal borders only
}

let worldPromise: Promise<World> | null = null;

export function loadWorld(): Promise<World> {
  worldPromise ??= fetch('/geo/countries-50m.json')
    .then((r) => {
      if (!r.ok) throw new Error('Could not load the world (geo data missing)');
      return r.json();
    })
    .then((topo: Topology<{ countries: GeometryCollection<{ k: string; n: string }> }>) => {
      const fc = feature(topo, topo.objects.countries) as FeatureCollection<Geometry, { k: string; n: string }>;
      const countries = fc.features as CountryFeature[];
      return {
        countries,
        byKey: new Map(countries.map((f) => [f.properties.k, f])),
        land: merge(topo, topo.objects.countries.geometries as never) as MultiPolygon,
        borders: mesh(topo, topo.objects.countries, (a, b) => a !== b) as MultiLineString,
      };
    });
  return worldPromise;
}

const boundsCache = new WeakMap<CountryFeature, [[number, number], [number, number]]>();
function inBounds(f: CountryFeature, lng: number, lat: number) {
  let b = boundsCache.get(f);
  if (!b) {
    b = geoBounds(f);
    boundsCache.set(f, b);
  }
  const [[x0, y0], [x1, y1]] = b;
  if (lat < y0 - 0.01 || lat > y1 + 0.01) return false;
  if (x0 <= x1) return lng >= x0 - 0.01 && lng <= x1 + 0.01;
  return lng >= x0 || lng <= x1; // crosses antimeridian
}

export function countryAt(world: World, lng: number, lat: number): CountryFeature | undefined {
  return world.countries.find((f) => inBounds(f, lng, lat) && geoContains(f, [lng, lat]));
}

const R = 6371.0088;
export function haversineKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const toRad = Math.PI / 180;
  const dLat = (b.lat - a.lat) * toRad;
  const dLng = (b.lng - a.lng) * toRad;
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(a.lat * toRad) * Math.cos(b.lat * toRad) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** Points along a great circle, as [lng, lat]. */
export function greatCircle(a: { lat: number; lng: number }, b: { lat: number; lng: number }, n = 64) {
  const interp = geoInterpolate([a.lng, a.lat], [b.lng, b.lat]);
  return Array.from({ length: n + 1 }, (_, i) => interp(i / n) as [number, number]);
}

/** Small deterministic PRNG so hand-drawn wobble is stable between renders. */
export function rng(seed: number | string) {
  let s = typeof seed === 'number' ? seed : [...seed].reduce((h, c) => (Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0), 2166136261);
  return () => {
    s = (s + 0x6d2b79f5) | 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashString(s: string) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619) >>> 0;
  return h;
}

/** Old-atlas hand-colouring palette; each country keeps the same tint. */
export const TINTS = ['#d98c8c', '#d9b25f', '#8fb08a', '#a99ac4', '#8fb3c9', '#d7a07a'];
export const tintFor = (iso3: string) => TINTS[hashString(iso3) % TINTS.length];
