// Every edit the UI can make, in one place, so cascades and invariants live together.
import { useAtlas } from '../store';
import { haversineKm } from '../lib/geo';
import type { Place, PersonKey, RatingCategory, Review, Spot, Trip, TripDay, Visit } from './types';

export const newId = () => crypto.randomUUID();
const S = () => useAtlas.getState();
const today = () => new Date().toISOString().slice(0, 10);

/* ------------------------------ places ------------------------------ */

export interface NewPlace {
  city: string;
  country: string;
  iso3: string;
  region?: string;
  lat: number;
  lng: number;
  status: Place['status'];
  wishReason?: string;
  wishPriority?: Place['wishPriority'];
}

/** Add a place, or return the existing one if we already have this city (same name, within 25 km). */
export function addPlace(p: NewPlace): Place {
  const existing = S().data.places.find((x) => x.city.toLowerCase() === p.city.toLowerCase() && haversineKm(x, p) < 25);
  if (existing) {
    // Visiting a wishlist place makes it visited; adding a visited place to the wishlist changes nothing.
    if (existing.status === 'wishlist' && p.status === 'visited') updatePlace(existing.id, { status: 'visited' });
    return { ...existing, status: existing.status === 'wishlist' && p.status === 'visited' ? 'visited' : existing.status };
  }
  const place: Place = { id: newId(), createdAt: new Date().toISOString(), ...p };
  S().upsert('places', place);
  return place;
}

export function updatePlace(id: string, patch: Partial<Place>) {
  const cur = S().data.places.find((p) => p.id === id);
  if (cur) S().upsert('places', { ...cur, ...patch, id });
}

/** Delete a place and everything hanging off it. */
export function deletePlace(id: string) {
  const d = S().data;
  const byPlace = <T extends { id: string; placeId?: string }>(rows: T[]) => rows.filter((r) => r.placeId === id).map((r) => r.id);
  S().remove('visits', byPlace(d.visits));
  S().remove('tripStops', byPlace(d.tripStops));
  S().remove('reviews', byPlace(d.reviews));
  S().remove('ratings', byPlace(d.ratings));
  S().remove('spots', byPlace(d.spots));
  S().remove('photos', byPlace(d.photos));
  // Day-log entries keep their text but lose the place link.
  const days = d.tripDays.filter((x) => x.placeId === id).map((x) => ({ ...x, placeId: undefined }));
  if (days.length) S().upsert('tripDays', days);
  S().remove('places', id);
}

/** Wishlist → visited, with the dates of the visit. */
export function markVisited(placeId: string, startDate: string, endDate: string, tripId?: string) {
  updatePlace(placeId, { status: 'visited' });
  saveVisit({ id: newId(), placeId, startDate, endDate, tripId });
}

/* ------------------------------ visits ------------------------------ */

export function saveVisit(v: Visit) {
  const fixed = v.endDate && v.endDate < v.startDate ? { ...v, endDate: v.startDate } : v;
  S().upsert('visits', fixed);
  if (fixed.tripId) ensureStop(fixed.tripId, fixed.placeId);
}

export function deleteVisit(id: string) {
  S().remove('visits', id);
}

/* ------------------------------ reviews & ratings ------------------------------ */

export function saveReview(placeId: string, person: PersonKey, patch: Partial<Pick<Review, 'notes' | 'review'>>) {
  const cur = S().data.reviews.find((r) => r.placeId === placeId && r.person === person);
  const next: Review = { id: cur?.id ?? newId(), placeId, person, notes: cur?.notes ?? '', review: cur?.review ?? '', ...patch };
  if (!next.notes.trim() && !next.review.trim()) {
    if (cur) S().remove('reviews', cur.id);
    return;
  }
  S().upsert('reviews', next);
}

/** score null clears the rating. */
export function setRating(placeId: string, person: PersonKey, category: RatingCategory, score: number | null) {
  const cur = S().data.ratings.find((r) => r.placeId === placeId && r.person === person && r.category === category);
  if (score == null) {
    if (cur) S().remove('ratings', cur.id);
    return;
  }
  S().upsert('ratings', { id: cur?.id ?? newId(), placeId, person, category, score });
}

/* ------------------------------ spots ------------------------------ */

export function saveSpot(s: Spot) {
  S().upsert('spots', s);
}
export function deleteSpot(id: string) {
  S().remove('spots', id);
}

/* ------------------------------ trips ------------------------------ */

export function saveTrip(t: Trip) {
  const fixed = t.endDate && t.startDate && t.endDate < t.startDate ? { ...t, endDate: t.startDate } : t;
  S().upsert('trips', fixed);
}

export function newTrip(partial: Partial<Trip> = {}): Trip {
  const t: Trip = { id: newId(), name: 'Untitled trip', startDate: today(), endDate: today(), summary: '', highlights: [], ...partial };
  saveTrip(t);
  return t;
}

/** Delete a trip; its places and visits stay (visits just stop belonging to it). */
export function deleteTrip(id: string) {
  const d = S().data;
  S().remove('tripStops', d.tripStops.filter((s) => s.tripId === id).map((s) => s.id));
  S().remove('tripDays', d.tripDays.filter((s) => s.tripId === id).map((s) => s.id));
  const visits = d.visits.filter((v) => v.tripId === id).map((v) => ({ ...v, tripId: undefined }));
  if (visits.length) S().upsert('visits', visits);
  S().remove('trips', id);
}

function stopsOf(tripId: string) {
  return S()
    .data.tripStops.filter((s) => s.tripId === tripId)
    .sort((a, b) => a.position - b.position);
}

/** Add a place to the end of a trip's route (no-op if it's already on it). */
export function ensureStop(tripId: string, placeId: string) {
  const stops = stopsOf(tripId);
  if (stops.some((s) => s.placeId === placeId)) return;
  S().upsert('tripStops', { id: newId(), tripId, placeId, position: stops.length });
}

/** Add a stop and, with dates, the visit that goes with it. */
export function addStop(tripId: string, placeId: string, dates?: { startDate: string; endDate: string }) {
  ensureStop(tripId, placeId);
  if (dates) {
    const existing = S().data.visits.find((v) => v.placeId === placeId && v.tripId === tripId);
    saveVisit({ id: existing?.id ?? newId(), placeId, tripId, ...dates });
  }
}

export function moveStop(tripId: string, stopId: string, by: -1 | 1) {
  const stops = stopsOf(tripId);
  const i = stops.findIndex((s) => s.id === stopId);
  const j = i + by;
  if (i < 0 || j < 0 || j >= stops.length) return;
  [stops[i], stops[j]] = [stops[j], stops[i]];
  S().upsert(
    'tripStops',
    stops.map((s, k) => ({ ...s, position: k })),
  );
}

/** Take a stop off the route (the place and its visit dates stay, unlinked from the trip). */
export function removeStop(tripId: string, stopId: string) {
  const stop = S().data.tripStops.find((s) => s.id === stopId);
  if (!stop) return;
  S().remove('tripStops', stopId);
  const visits = S()
    .data.visits.filter((v) => v.tripId === tripId && v.placeId === stop.placeId)
    .map((v) => ({ ...v, tripId: undefined }));
  if (visits.length) S().upsert('visits', visits);
  S().upsert(
    'tripStops',
    stopsOf(tripId).map((s, k) => ({ ...s, position: k })),
  );
}

export function saveTripDay(day: TripDay) {
  S().upsert('tripDays', day);
}
export function deleteTripDay(id: string) {
  S().remove('tripDays', id);
}
