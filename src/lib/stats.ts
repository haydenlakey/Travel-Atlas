import type { AtlasData } from '../data/types';
import { COUNTRIES, continentOf, countryName } from '../data/countries';
import { haversineKm } from './geo';
import { biggestDisagreement, firstVisit, placeScore, ratingsFor, tripRoute, visitedPlaces } from './derived';

export function atlasStats(data: AtlasData) {
  const places = visitedPlaces(data),
    countries = [...new Set(places.map((p) => p.iso3))];
  const continents = new Set(countries.map(continentOf).filter((c) => c !== 'Unknown'));
  const distances = places.map((place) => ({ place, km: haversineKm(data.settings.home, place) })).sort((a, b) => b.km - a.km);
  const scores = places
    .map((place) => ({ place, score: placeScore(data, place.id) }))
    .filter((p): p is typeof p & { score: number } => p.score != null)
    .sort((a, b) => b.score - a.score);
  const disagreements = places
    .map((place) => ({ place, rating: biggestDisagreement(ratingsFor(data, place.id)) }))
    .filter((p) => p.rating)
    .sort((a, b) => b.rating!.gap - a.rating!.gap);
  const visits = places
    .map((place) => ({ place, count: data.visits.filter((v) => v.placeId === place.id).length }))
    .sort((a, b) => b.count - a.count);
  let distance = 0;
  for (const trip of data.trips) {
    const route = tripRoute(data, trip.id).filter((p) => p.status === 'visited');
    if (!route.length) continue;
    const points = [data.settings.home, ...route, data.settings.home];
    for (let i = 1; i < points.length; i++) distance += haversineKm(points[i - 1], points[i]);
  }
  const sovereign = COUNTRIES.filter((c) => c.sovereign);
  const counted = countries.filter((k) => sovereign.some((c) => c.iso3 === k)).length;
  return {
    places,
    countries,
    continents,
    distance,
    furthest: distances[0],
    highest: scores[0],
    lowest: scores.at(-1),
    disagreement: disagreements[0],
    mostVisited: visits[0]?.count ? visits[0] : undefined,
    coverage: sovereign.length ? (100 * counted) / sovereign.length : 0,
    sovereignCount: counted,
    sovereignTotal: sovereign.length,
  };
}
export function passportStamps(data: AtlasData) {
  return [...new Set(visitedPlaces(data).map((p) => p.iso3))]
    .map((iso3) => {
      const dates = data.places
        .filter((p) => p.iso3 === iso3 && p.status === 'visited')
        .map((p) => firstVisit(data, p.id))
        .filter((d): d is string => !!d)
        .sort();
      return { iso3, name: countryName(iso3), date: dates[0], continent: continentOf(iso3) };
    })
    .sort((a, b) => (a.date ?? '9999').localeCompare(b.date ?? '9999') || a.name.localeCompare(b.name));
}
export function achievements(data: AtlasData) {
  const s = atlasStats(data),
    places = s.places;
  return [
    {
      id: 'first-country',
      title: 'First footsteps',
      description: 'Visit your first country or region.',
      unlocked: s.countries.length >= 1,
    },
    { id: 'ten-countries', title: 'Well travelled', description: 'Visit ten countries or regions.', unlocked: s.countries.length >= 10 },
    {
      id: 'equator',
      title: 'Both sides of the equator',
      description: 'Record places north and south of the equator.',
      unlocked: places.some((p) => p.lat > 0) && places.some((p) => p.lat < 0),
    },
    ...['Africa', 'Antarctica', 'Asia', 'Europe', 'North America', 'Oceania', 'South America'].map((continent) => ({
      id: 'continent-' + continent,
      title: 'Hello, ' + continent,
      description: 'Record a visit in ' + continent + '.',
      unlocked: s.continents.has(continent),
    })),
  ];
}
