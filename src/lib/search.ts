import { countryByIso2, countryName } from '../data/countries';
import { countryAt, loadWorld } from './geo';

/* ------------------------------------------------------------------ */
/* Cities: Open-Meteo geocoding (free, no key; data from GeoNames).    */
/* Autocomplete is fine here; callers debounce.                         */
/* ------------------------------------------------------------------ */

export interface CityHit {
  id: string;
  name: string;
  region?: string;
  country: string;
  iso3: string; // Natural Earth key, decided by our own map where possible
  lat: number;
  lng: number;
  population?: number;
}

interface OpenMeteoResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  feature_code?: string;
  country_code?: string;
  country?: string;
  admin1?: string;
  population?: number;
}

const cityCache = new Map<string, CityHit[]>();

export async function searchCities(q: string, signal?: AbortSignal): Promise<CityHit[]> {
  const query = q.trim();
  if (query.length < 2) return [];
  const key = query.toLowerCase();
  if (cityCache.has(key)) return cityCache.get(key)!;
  const url = `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(query)}&count=10&language=en&format=json`;
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`City search failed (${res.status})`);
  const json = (await res.json()) as { results?: OpenMeteoResult[] };
  const world = await loadWorld().catch(() => null);
  const hits = (json.results ?? [])
    // populated places only: no airports, mountains or railway stations
    .filter((r) => !r.feature_code || r.feature_code.startsWith('PPL'))
    .map((r): CityHit => {
      // Our own outlines decide the country (so Kyrenia lands in Northern Cyprus, Hargeisa in Somaliland).
      const k = world ? countryAt(world, r.longitude, r.latitude)?.properties.k : undefined;
      const iso3 = k ?? (r.country_code ? countryByIso2(r.country_code)?.iso3 : undefined) ?? '';
      return {
        id: String(r.id),
        name: r.name,
        region: r.admin1,
        country: iso3 ? countryName(iso3) : (r.country ?? ''),
        iso3,
        lat: r.latitude,
        lng: r.longitude,
        population: r.population,
      };
    })
    .filter((h) => h.iso3);
  cityCache.set(key, hits);
  return hits;
}

/* ------------------------------------------------------------------ */
/* Spots: Nominatim (OpenStreetMap). Its usage policy forbids           */
/* autocomplete and allows at most 1 request per second, so searches   */
/* run on submit only, are queued, and cached for the session.         */
/* ------------------------------------------------------------------ */

export interface SpotHit {
  id: string;
  name: string;
  address: string;
  lat: number;
  lng: number;
  category: string; // OSM category/type, used to guess the spot kind
}

interface NominatimResult {
  place_id: number;
  lat: string;
  lon: string;
  name?: string;
  display_name: string;
  category?: string;
  type?: string;
}

const spotCache = new Map<string, SpotHit[]>();
let lastNominatim = 0;
let queue: Promise<unknown> = Promise.resolve();

export const NOMINATIM_ATTRIBUTION = 'Search by Nominatim · © OpenStreetMap contributors';

export function searchSpots(q: string, near: { lat: number; lng: number }): Promise<SpotHit[]> {
  const query = q.trim();
  if (query.length < 2) return Promise.resolve([]);
  const d = 0.35; // ~35 km box around the city
  const viewbox = [near.lng - d, near.lat + d, near.lng + d, near.lat - d].map((v) => v.toFixed(4)).join(',');
  const key = `${query.toLowerCase()}|${viewbox}`;
  if (spotCache.has(key)) return Promise.resolve(spotCache.get(key)!);

  const run = async () => {
    const wait = lastNominatim + 1100 - Date.now();
    if (wait > 0) await new Promise((r) => setTimeout(r, wait));
    lastNominatim = Date.now();
    const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=8&accept-language=en&bounded=1&viewbox=${viewbox}&q=${encodeURIComponent(query)}`;
    const res = await fetch(url, { referrerPolicy: 'strict-origin-when-cross-origin' });
    if (!res.ok) throw new Error(res.status === 429 ? 'Too many searches; give it a minute.' : `Spot search failed (${res.status})`);
    const json = (await res.json()) as NominatimResult[];
    const hits = json.map((r) => ({
      id: String(r.place_id),
      name: r.name || r.display_name.split(',')[0],
      address: r.display_name.split(',').slice(1, 4).join(',').trim(),
      lat: Number(r.lat),
      lng: Number(r.lon),
      category: `${r.category ?? ''}/${r.type ?? ''}`,
    }));
    spotCache.set(key, hits);
    return hits;
  };
  // Serialise requests so two quick submits never break the 1 req/s rule.
  const p = queue.then(run, run);
  queue = p.catch(() => undefined);
  return p;
}

/** Guess our spot kind from OSM's category/type. */
export function kindFromOsm(category: string): 'food' | 'drink' | 'view' | 'sight' | 'stay' | 'shop' | 'other' {
  const c = category.toLowerCase();
  if (/bar|pub|biergarten|nightclub|wine|brewery/.test(c)) return 'drink';
  if (/restaurant|cafe|food|bakery|ice_cream|fast_food|market/.test(c)) return 'food';
  if (/viewpoint|peak/.test(c)) return 'view';
  if (/hotel|hostel|guest_house|apartment|camp/.test(c)) return 'stay';
  if (/shop|mall|marketplace/.test(c)) return 'shop';
  if (/tourism|historic|museum|attraction|monument|castle|church|place_of_worship|park|garden|beach/.test(c)) return 'sight';
  return 'other';
}
