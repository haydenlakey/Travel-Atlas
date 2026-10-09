import type { AtlasData, Place, PersonKey, RatingCategory, Trip, Visit } from '../data/types';
import { RATING_CATEGORIES } from '../data/types';
import { countryName } from '../data/countries';

export const visitedPlaces = (d: AtlasData) => d.places.filter((p) => p.status === 'visited');
export const wishlistPlaces = (d: AtlasData) => d.places.filter((p) => p.status === 'wishlist');

export function visitedCountries(d: AtlasData, until?: string): Set<string> {
  if (!until) return new Set(visitedPlaces(d).map((p) => p.iso3));
  const placeIds = new Set(d.visits.filter((v) => v.startDate <= until).map((v) => v.placeId));
  return new Set(visitedPlaces(d).filter((p) => placeIds.has(p.id)).map((p) => p.iso3));
}

export const placeById = (d: AtlasData, id?: string) => d.places.find((p) => p.id === id);
export const tripById = (d: AtlasData, id?: string) => d.trips.find((t) => t.id === id);

export function visitsFor(d: AtlasData, placeId: string): Visit[] {
  return d.visits.filter((v) => v.placeId === placeId).sort((a, b) => a.startDate.localeCompare(b.startDate));
}

export function firstVisit(d: AtlasData, placeId: string): string | undefined {
  return visitsFor(d, placeId)[0]?.startDate;
}

export function tripsForPlace(d: AtlasData, placeId: string): Trip[] {
  const ids = new Set(d.tripStops.filter((s) => s.placeId === placeId).map((s) => s.tripId));
  d.visits.forEach((v) => v.placeId === placeId && v.tripId && ids.add(v.tripId));
  return d.trips.filter((t) => ids.has(t.id)).sort((a, b) => a.startDate.localeCompare(b.startDate));
}

export function tripRoute(d: AtlasData, tripId: string): Place[] {
  return d.tripStops
    .filter((s) => s.tripId === tripId)
    .sort((a, b) => a.position - b.position)
    .map((s) => placeById(d, s.placeId))
    .filter((p): p is Place => !!p);
}

export const tripsSorted = (d: AtlasData) => [...d.trips].sort((a, b) => a.startDate.localeCompare(b.startDate));

/**
 * Plate numbers follow the order in which we first set foot in each country,
 * the way an atlas grows by accretion.
 */
export function plateNumbers(d: AtlasData): Map<string, number> {
  const first = new Map<string, string>();
  for (const p of visitedPlaces(d)) {
    const date = firstVisit(d, p.id) ?? p.createdAt.slice(0, 10);
    const cur = first.get(p.iso3);
    if (!cur || date < cur) first.set(p.iso3, date);
  }
  const ordered = [...first.entries()].sort((a, b) => a[1].localeCompare(b[1]) || countryName(a[0]).localeCompare(countryName(b[0])));
  return new Map(ordered.map(([iso], i) => [iso, i + 1]));
}

export type RatingRow = { category: RatingCategory; a?: number; b?: number; gap: number };

export function ratingsFor(d: AtlasData, placeId: string): RatingRow[] {
  const rs = d.ratings.filter((r) => r.placeId === placeId);
  return RATING_CATEGORIES.map((category) => {
    const a = rs.find((r) => r.category === category && r.person === 'a')?.score;
    const b = rs.find((r) => r.category === category && r.person === 'b')?.score;
    return { category, a, b, gap: a != null && b != null ? Math.abs(a - b) : 0 };
  });
}

export function biggestDisagreement(rows: RatingRow[]): RatingRow | undefined {
  const top = [...rows].sort((x, y) => y.gap - x.gap)[0];
  return top && top.gap >= 1 ? top : undefined;
}

/** Mean overall score from both of us (falls back to the mean of all categories). */
export function placeScore(d: AtlasData, placeId: string): number | undefined {
  const rows = ratingsFor(d, placeId);
  const overall = rows[0];
  const vals = [overall.a, overall.b].filter((v): v is number => v != null);
  if (vals.length) return vals.reduce((s, v) => s + v, 0) / vals.length;
  const all = rows.flatMap((r) => [r.a, r.b]).filter((v): v is number => v != null);
  return all.length ? all.reduce((s, v) => s + v, 0) / all.length : undefined;
}

export const reviewFor = (d: AtlasData, placeId: string, person: PersonKey) =>
  d.reviews.find((r) => r.placeId === placeId && r.person === person);

export function placesInCountry(d: AtlasData, iso3: string) {
  return d.places.filter((p) => p.iso3 === iso3);
}

export type CountryStatus = 'visited' | 'wishlist' | 'home' | 'unexplored';
export const STATUS_LABEL: Record<CountryStatus, string> = {
  visited: 'Visited',
  wishlist: 'Wishlist',
  home: 'Home',
  unexplored: 'Unexplored',
};

export function countryStatus(d: AtlasData, iso3: string): CountryStatus {
  if (d.places.some((p) => p.iso3 === iso3 && p.status === 'visited')) return 'visited';
  if (d.settings.home.iso3 === iso3) return 'home';
  if (d.places.some((p) => p.iso3 === iso3 && p.status === 'wishlist')) return 'wishlist';
  return 'unexplored';
}
