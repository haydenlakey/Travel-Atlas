// Geometry for a country plate: projection, framing, ticks, label placement.
import {
  geoArea,
  geoAzimuthalEqualArea,
  geoCentroid,
  geoContains,
  geoDistance,
  geoPath,
  type GeoProjection,
} from 'd3-geo';
import type { Feature, MultiPoint, MultiPolygon, Polygon, Position } from 'geojson';
import type { AtlasData, Place } from '../data/types';
import { countryByIso3 } from '../data/countries';
import { haversineKm, type CountryFeature, type World } from '../lib/geo';
import { tripRoute, tripsSorted } from '../lib/derived';

export const W = 1000;
export const H = 760;
export const MAP = { x0: 44, y0: 40, x1: 956, y1: 716 };

export type PlateModel = ReturnType<typeof buildPlate>;

export interface Ticks {
  top: number[];
  bottom: number[];
  left: number[];
  right: number[];
  labels: { x: number; y: number; text: string; rotate?: number }[];
}

export function buildPlate(feature: CountryFeature, world: World, data: AtlasData, iso3: string) {
  const ourPlaces = data.places.filter((p) => p.iso3 === iso3);
  const focus = focusOf(feature, ourPlaces);
  const centroid = geoCentroid(focus);
  const projection = geoAzimuthalEqualArea()
    .rotate([-centroid[0], -centroid[1]])
    .clipAngle(90)
    .precision(0.3)
    .fitExtent(
      [
        [MAP.x0 + 70, MAP.y0 + 70],
        [MAP.x1 - 70, MAP.y1 - 70],
      ],
      focus,
    );

  // Don't zoom so far in on tiny countries that the plate shows only one blob.
  const midY = (MAP.y0 + MAP.y1) / 2;
  const across = (p: GeoProjection) => {
    const a = p.invert!([MAP.x0, midY]);
    const b = p.invert!([MAP.x1, midY]);
    return a && b ? haversineKm({ lng: a[0], lat: a[1] }, { lng: b[0], lat: b[1] }) : 1000;
  };
  const minAcross = 420;
  const km = across(projection);
  // Tiny states (Vatican City, Monaco) fit to absurd scales where inversion breaks down (NaN),
  // so set the scale directly: the map width spans minAcross km, centred on the country.
  if (!Number.isFinite(km) || km < minAcross) {
    projection.scale((MAP.x1 - MAP.x0) / (minAcross / 6371)).translate([(MAP.x0 + MAP.x1) / 2, midY]);
  }
  projection.clipExtent([
    [MAP.x0 - 2, MAP.y0 - 2],
    [MAP.x1 + 2, MAP.y1 + 2],
  ]);
  const path = geoPath(projection);

  const viewCenter = projection.invert!([(MAP.x0 + MAP.x1) / 2, midY])!;
  const viewRadius = (across(projection) / 6371) * 0.9; // radians, generous
  const inView = world.countries.filter((f) => {
    const c = countryByIso3(f.properties.k)?.label;
    if (!c) return false;
    return geoDistance(c, viewCenter) < viewRadius + 0.25 && (path.bounds(f)[1][0] - path.bounds(f)[0][0]) > 1;
  });

  // Graticule interval scaled to the view.
  const spanDeg = (across(projection) / 111) * 1;
  const grat = [1, 2, 5, 10, 15, 20].find((s) => spanDeg / s <= 7) ?? 30;

  const ticks = computeTicks(projection, grat);

  // Kilometres per SVG unit near the centre.
  const p0 = projection.invert!([(MAP.x0 + MAP.x1) / 2 - 50, midY])!;
  const p1 = projection.invert!([(MAP.x0 + MAP.x1) / 2 + 50, midY])!;
  const scale = haversineKm({ lng: p0[0], lat: p0[1] }, { lng: p1[0], lat: p1[1] }) / 100;

  // Places: ours in this country, plus anything of ours that happens to be in view.
  const placesIn = data.places
    .map((place) => ({ place, pt: projection([place.lng, place.lat]) as [number, number] | null }))
    .filter(
      (x): x is { place: Place; pt: [number, number] } =>
        !!x.pt && x.pt[0] > MAP.x0 + 8 && x.pt[0] < MAP.x1 - 8 && x.pt[1] > MAP.y0 + 8 && x.pt[1] < MAP.y1 - 8,
    );
  // Label placement: try the usual positions in turn, avoiding everything already lettered.
  type Box = [number, number, number, number];
  const hit = (a: Box, b: Box) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
  const taken: Box[] = placesIn.map(({ pt }) => [pt[0] - 9, pt[1] - 9, pt[0] + 9, pt[1] + 9]);

  // The country's own name, sized to its outline and nudged off any city.
  let countryLabel: { x: number; y: number; size: number } | null = null;
  const info = countryByIso3(iso3);
  const lp = info && (projection(info.label) as [number, number] | null);
  if (info && lp) {
    const fb = path.bounds(feature);
    const name = info.name.toUpperCase();
    const size = Math.max(13, Math.min(26, (fb[1][0] - fb[0][0]) / (name.length * 1.1)));
    const w = name.length * size * 1.1;
    for (const dy of [0, 34, -34, 68, -68, 102]) {
      const box: Box = [lp[0] - w / 2, lp[1] + dy - size, lp[0] + w / 2, lp[1] + dy + 4];
      if (!taken.some((t) => hit(t, box)) || dy === 102) {
        countryLabel = { x: lp[0], y: lp[1] + dy, size };
        taken.push(box);
        break;
      }
    }
  }

  const candidates: { dx: number; dy: number; anchor: 'start' | 'end' | 'middle' }[] = [
    { dx: 12, dy: 7, anchor: 'start' },
    { dx: -12, dy: 7, anchor: 'end' },
    { dx: 0, dy: -14, anchor: 'middle' },
    { dx: 0, dy: 30, anchor: 'middle' },
    { dx: 10, dy: -12, anchor: 'start' },
    { dx: -10, dy: 26, anchor: 'end' },
  ];
  const places = placesIn.map(({ place, pt }) => {
    const fs = place.iso3 === iso3 ? 20 : 16;
    const w = (place.city.length + 1) * fs * 0.56;
    const boxOf = (c: (typeof candidates)[number]): Box => {
      const x0 = c.anchor === 'start' ? pt[0] + c.dx : c.anchor === 'end' ? pt[0] + c.dx - w : pt[0] - w / 2;
      return [x0, pt[1] + c.dy - fs * 0.8, x0 + w, pt[1] + c.dy + 3];
    };
    const inside = (b: Box) => b[0] > MAP.x0 && b[2] < MAP.x1 && b[1] > MAP.y0 && b[3] < MAP.y1;
    const own: Box = [pt[0] - 9, pt[1] - 9, pt[0] + 9, pt[1] + 9];
    const label = candidates.find((c) => {
      const b = boxOf(c);
      return inside(b) && !taken.some((t) => t !== own && !(t[0] === own[0] && t[1] === own[1]) && hit(t, b));
    }) ?? candidates[0];
    taken.push(boxOf(label));
    return { place, pt, label };
  });

  // Routes.
  const routes: { id: string; d: string; home?: boolean }[] = [];
  for (const trip of tripsSorted(data)) {
    const route = tripRoute(data, trip.id);
    if (!route.length) continue;
    const legs: [Place | typeof data.settings.home, Place | typeof data.settings.home, boolean][] = [];
    route.slice(1).forEach((b, i) => legs.push([route[i], b, false]));
    legs.push([data.settings.home, route[0], true], [route[route.length - 1], data.settings.home, true]);
    legs.forEach(([a, b, home], i) => {
      const d = path({
        type: 'LineString',
        coordinates: [
          [a.lng, a.lat],
          [b.lng, b.lat],
        ],
      });
      if (d) routes.push({ id: `${trip.id}-${i}`, d, home });
    });
  }

  // A patch of open sea for the resident monster.
  const seaSpot = findSea(projection, world);

  // The north arrow goes in whichever corner is emptiest (bottom-left belongs to the scale bar).
  const corners: [number, number][] = [
    [MAP.x1 - 70, MAP.y0 + 74],
    [MAP.x0 + 70, MAP.y0 + 74],
    [MAP.x1 - 70, MAP.y1 - 74],
  ];
  const clear = ([x, y]: [number, number]) => {
    const ll = projection.invert!([x, y]);
    const sea = !!ll && !geoContains(world.land, ll);
    const crowded = places.some((p) => Math.hypot(p.pt[0] - x, p.pt[1] - y) < 120) || (seaSpot && Math.hypot(seaSpot[0] - x, seaSpot[1] - y) < 160);
    return sea && !crowded;
  };
  const compass = corners.find(clear) ?? corners.find((c) => !places.some((p) => Math.hypot(p.pt[0] - c[0], p.pt[1] - c[1]) < 120)) ?? corners[0];

  return { projection, path, inView, grat, ticks, scale, seaSpot, center: centroid, places, routes, countryLabel, compass };
}

/** The polygons that define the plate: the main landmass, anything nearby, and every place we've been. */
function focusOf(feature: CountryFeature, places: Place[]): Feature<MultiPolygon | MultiPoint> | Feature<Polygon> {
  const g = feature.geometry;
  const polys: Position[][][] = g.type === 'Polygon' ? [g.coordinates] : g.type === 'MultiPolygon' ? g.coordinates : [];
  if (polys.length <= 1 && !places.length) return feature as Feature<Polygon>;
  const withArea = polys.map((c) => ({ c, area: geoArea({ type: 'Polygon', coordinates: c }), centre: geoCentroid({ type: 'Polygon', coordinates: c }) }));
  const main = withArea.reduce((a, b) => (b.area > a.area ? b : a));
  const mainRadius = Math.sqrt(main.area / Math.PI); // radians, roughly
  // Keep the main landmass, anything close by, and big islands a little further off.
  // Remote specks (the Azores, the Canaries, Hawaii) would only shrink the plate.
  const keep = withArea.filter((p) => {
    const d = geoDistance(p.centre, main.centre);
    return p === main || d < mainRadius * 2 || (p.area > main.area * 0.05 && d < mainRadius * 4.5);
  });
  const coords: Position[] = keep.flatMap((p) => p.c[0]);
  places.forEach((p) => coords.push([p.lng, p.lat]));
  return { type: 'Feature', properties: {}, geometry: { type: 'MultiPoint', coordinates: coords } };
}

function computeTicks(projection: GeoProjection, step: number): Ticks {
  const t: Ticks = { top: [], bottom: [], left: [], right: [], labels: [] };
  const fmt = (v: number, pos: string, neg: string) => `${Math.abs(v)}°${v === 0 ? '' : v > 0 ? pos : neg}`;
  const half = step / 2;
  const r = projection.rotate();
  const centre: [number, number] = [-r[0], -r[1]];
  const scan = (fixed: number, isMeridian: boolean) => {
    let prev: [number, number] | null = null;
    const n = isMeridian ? 890 : 900;
    for (let i = 0; i <= n; i++) {
      const s = isMeridian ? -89 + (178 * i) / n : -180 + (360 * i) / n;
      const coord: [number, number] = isMeridian ? [fixed, s] : [s, fixed];
      const p = geoDistance(coord, centre) < 1.45 ? (projection(coord) as [number, number] | null) : null;
      if (p && prev) {
        const labelled = Math.abs(fixed / step - Math.round(fixed / step)) < 1e-6;
        const text = isMeridian ? fmt(fixed, 'E', 'W') : fmt(fixed, 'N', 'S');
        const cross = (a: number, b: number, line: number) => (a - line) * (b - line) <= 0 && a !== b;
        if (cross(prev[1], p[1], MAP.y0) || cross(prev[1], p[1], MAP.y1)) {
          const line = cross(prev[1], p[1], MAP.y0) ? MAP.y0 : MAP.y1;
          const x = prev[0] + ((line - prev[1]) / (p[1] - prev[1])) * (p[0] - prev[0]);
          if (x > MAP.x0 && x < MAP.x1) {
            (line === MAP.y0 ? t.top : t.bottom).push(x);
            if (labelled) t.labels.push({ x, y: line === MAP.y0 ? MAP.y0 - 18 : MAP.y1 + 28, text });
          }
        }
        if (cross(prev[0], p[0], MAP.x0) || cross(prev[0], p[0], MAP.x1)) {
          const line = cross(prev[0], p[0], MAP.x0) ? MAP.x0 : MAP.x1;
          const y = prev[1] + ((line - prev[0]) / (p[0] - prev[0])) * (p[1] - prev[1]);
          if (y > MAP.y0 && y < MAP.y1) {
            (line === MAP.x0 ? t.left : t.right).push(y);
            if (labelled)
              t.labels.push({ x: line === MAP.x0 ? MAP.x0 - 20 : MAP.x1 + 20, y, text, rotate: line === MAP.x0 ? -90 : 90 });
          }
        }
      }
      prev = p;
    }
  };
  for (let lng = -180; lng < 180; lng += half) scan(lng, true);
  for (let lat = -90 + half; lat < 90; lat += half) scan(lat, false);
  // Labels sitting on top of each other (near poles) are dropped.
  t.labels = t.labels.filter((l, i) => !t.labels.some((o, j) => j < i && Math.hypot(o.x - l.x, o.y - l.y) < 40));
  return t;
}

function findSea(projection: GeoProjection, world: World): [number, number] | null {
  const candidates: [number, number][] = [];
  for (let y = MAP.y0 + 110; y < MAP.y1 - 70; y += 55)
    for (let x = MAP.x0 + 110; x < MAP.x1 - 150; x += 55) {
      if (x < MAP.x0 + 380 && y > MAP.y1 - 170) continue; // the scale bar lives in the bottom-left
      candidates.push([x, y]);
    }
  const isSea = ([x, y]: [number, number]) => {
    const ll = projection.invert!([x, y]);
    return !!ll && !geoContains(world.land, ll);
  };
  // Prefer spots away from the centre (the country lives there) and well clear of land.
  candidates.sort((a, b) => dist2(b) - dist2(a));
  for (const c of candidates) {
    const ring: [number, number][] = [c, [c[0] - 75, c[1]], [c[0] + 75, c[1]], [c[0], c[1] - 50], [c[0], c[1] + 45], [c[0] - 50, c[1] - 35], [c[0] + 50, c[1] + 35]];
    if (ring.every(isSea)) return c;
  }
  return null;
}
const dist2 = ([x, y]: [number, number]) => Math.hypot(x - (MAP.x0 + MAP.x1) / 2, (y - (MAP.y0 + MAP.y1) / 2) * 0.6) * (y > MAP.y0 + 200 ? 1 : 0.7);
