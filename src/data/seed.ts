import type {
  AtlasData,
  VibeDimension,
  VibeRating,
  AtlasSettings,
  Photo,
  Place,
  Rating,
  RatingCategory,
  Review,
  Spot,
  Trip,
  TripDay,
  TripStop,
  Visit,
} from './types';

/** Seed rows get stable, valid UUIDs so they survive a sync to Postgres unchanged. */
const sid = (n: number) => `00000000-0000-4000-8000-${n.toString().padStart(12, '0')}`;
export const isSeedId = (id: string) => id.startsWith('00000000-0000-4000-8000-');

export const DEFAULT_VIBE_DIMENSIONS: VibeDimension[] = [
  { id: 'affordability', label: 'Affordability', builtIn: true },
  { id: 'adventure', label: 'Adventure & outdoors', builtIn: true },
  { id: 'food', label: 'Food', builtIn: true },
  { id: 'nightlife', label: 'Nightlife', builtIn: true },
  { id: 'shopping', label: 'Shopping', builtIn: true },
  { id: 'culture', label: 'Culture & history', builtIn: true },
  { id: 'beaches', label: 'Beaches', builtIn: true },
  { id: 'nature', label: 'Nature & scenery', builtIn: true },
  { id: 'ease', label: 'Ease of travel', builtIn: true },
  { id: 'safety', label: 'Safety', builtIn: true },
];
const evenWeights = Object.fromEntries(DEFAULT_VIBE_DIMENSIONS.map((d) => [d.id, 3]));

export const DEFAULT_SETTINGS: AtlasSettings = {
  id: 'atlas',
  title: 'Our Atlas',
  motto: 'A True & Partial Record of the Wanderings of',
  people: [
    { key: 'a', name: 'Hayden', ink: '#2563eb', hand: 'caveat' },
    { key: 'b', name: 'Suzelle', ink: '#e11d48', hand: 'kalam' },
  ],
  home: { name: 'Cape Town', iso3: 'ZAF', lat: -33.9249, lng: 18.4241 },
  isPublic: false,
  hasSeed: false,
  vibeDimensions: DEFAULT_VIBE_DIMENSIONS,
  vibeWeights: { a: { ...evenWeights }, b: { ...evenWeights } },
};

const P = {
  lisbon: sid(101),
  porto: sid(102),
  seville: sid(103),
  tokyo: sid(104),
  kyoto: sid(105),
  osaka: sid(106),
  reykjavik: sid(107),
  buenosAires: sid(108),
  zanzibar: sid(109),
  hanoi: sid(110),
};
const T = { iberia: sid(201), japan: sid(202) };

const created = '2025-01-01T00:00:00Z';
const place = (
  id: string,
  city: string,
  country: string,
  iso3: string,
  lat: number,
  lng: number,
  extra: Partial<Place> = {},
): Place => ({ id, city, country, iso3, lat, lng, status: 'visited', createdAt: created, ...extra });

const places: Place[] = [
  place(P.lisbon, 'Lisbon', 'Portugal', 'PRT', 38.7223, -9.1393),
  place(P.porto, 'Porto', 'Portugal', 'PRT', 41.1579, -8.6291),
  place(P.seville, 'Seville', 'Spain', 'ESP', 37.3891, -5.9845),
  place(P.tokyo, 'Tokyo', 'Japan', 'JPN', 35.6762, 139.6503),
  place(P.kyoto, 'Kyoto', 'Japan', 'JPN', 35.0116, 135.7681),
  place(P.osaka, 'Osaka', 'Japan', 'JPN', 34.6937, 135.5023),
  place(P.reykjavik, 'Reykjavík', 'Iceland', 'ISL', 64.1466, -21.9426, {
    status: 'wishlist',
    wishPriority: 3,
    wishReason: 'The northern lights. Suzelle has a spreadsheet. Hayden has thermal socks.',
  }),
  place(P.buenosAires, 'Buenos Aires', 'Argentina', 'ARG', -34.6037, -58.3816, {
    status: 'wishlist',
    wishPriority: 2,
    wishReason: 'Tango lessons (Hayden has agreed to “watch, supportively”) and steak.',
  }),
  place(P.zanzibar, 'Stone Town', 'Tanzania', 'TZA', -6.1659, 39.199, {
    status: 'wishlist',
    wishPriority: 2,
    wishReason: 'Spice tours, carved doors, and a beach with no emails.',
  }),
  place(P.hanoi, 'Hanoi', 'Vietnam', 'VNM', 21.0278, 105.8342, {
    status: 'wishlist',
    wishPriority: 1,
    wishReason: 'Egg coffee. Need we say more.',
  }),
];

const trips: Trip[] = [
  {
    id: T.iberia,
    name: 'The Iberian Loop',
    startDate: '2025-04-11',
    endDate: '2025-04-21',
    summary:
      'Ten days of tiled façades, steep hills and the steady discovery that one can, in fact, eat a pastel de nata at every meal.',
    highlights: [
      'Sunset from the Senhora do Monte viewpoint',
      'The francesinha that defeated Hayden',
      'Getting lost in Santa Cruz on purpose',
    ],
  },
  {
    id: T.japan,
    name: 'Japan, Mostly Noodles',
    startDate: '2025-11-02',
    endDate: '2025-11-14',
    summary:
      'Autumn leaves, bullet trains, and a rigorous comparative study of ramen across three cities. Results inconclusive; further research required.',
    highlights: [
      'Fushimi Inari at dawn, before the crowds',
      'Golden Gai bar with exactly six seats',
      'Dōtonbori takoyaki crawl',
    ],
  },
];

const tripStops: TripStop[] = [
  { id: sid(301), tripId: T.iberia, placeId: P.lisbon, position: 0 },
  { id: sid(302), tripId: T.iberia, placeId: P.porto, position: 1 },
  { id: sid(303), tripId: T.iberia, placeId: P.seville, position: 2 },
  { id: sid(304), tripId: T.japan, placeId: P.tokyo, position: 0 },
  { id: sid(305), tripId: T.japan, placeId: P.kyoto, position: 1 },
  { id: sid(306), tripId: T.japan, placeId: P.osaka, position: 2 },
];

const visits: Visit[] = [
  { id: sid(401), placeId: P.lisbon, tripId: T.iberia, startDate: '2025-04-11', endDate: '2025-04-14' },
  { id: sid(402), placeId: P.porto, tripId: T.iberia, startDate: '2025-04-14', endDate: '2025-04-17' },
  { id: sid(403), placeId: P.seville, tripId: T.iberia, startDate: '2025-04-17', endDate: '2025-04-21' },
  { id: sid(404), placeId: P.tokyo, tripId: T.japan, startDate: '2025-11-02', endDate: '2025-11-07' },
  { id: sid(405), placeId: P.kyoto, tripId: T.japan, startDate: '2025-11-07', endDate: '2025-11-11' },
  { id: sid(406), placeId: P.osaka, tripId: T.japan, startDate: '2025-11-11', endDate: '2025-11-14' },
];

let dayN = 500;
const day = (tripId: string, date: string, placeId: string, summary: string): TripDay => ({
  id: sid(++dayN),
  tripId,
  date,
  placeId,
  summary,
});
const tripDays: TripDay[] = [
  day(T.iberia, '2025-04-11', P.lisbon, 'Landed, dropped bags, climbed Alfama. Discovered the hills are not a rumour.'),
  day(T.iberia, '2025-04-12', P.lisbon, 'Tram 28 (standing), Belém (pastéis, three each), sunset at Senhora do Monte.'),
  day(T.iberia, '2025-04-14', P.porto, 'Train north. Livraria Lello queue: worth it, narrowly.'),
  day(T.iberia, '2025-04-15', P.porto, 'Port lodges across the river. Francesinha at Café Santiago. A long nap.'),
  day(T.iberia, '2025-04-17', P.seville, 'Flew south into actual summer. Orange trees everywhere.'),
  day(T.iberia, '2025-04-19', P.seville, 'Plaza de España by bike; tapas crawl ending at El Rinconcillo.'),
  day(T.japan, '2025-11-02', P.tokyo, 'Arrived jet-lagged; konbini dinner was, honestly, excellent.'),
  day(T.japan, '2025-11-04', P.tokyo, 'Tsukiji breakfast, Shibuya Sky at dusk, Golden Gai until late.'),
  day(T.japan, '2025-11-07', P.kyoto, 'Shinkansen past Mt Fuji (Suzelle saw it; Hayden was asleep).'),
  day(T.japan, '2025-11-08', P.kyoto, 'Fushimi Inari at 6am. Ten thousand gates; we counted about forty.'),
  day(T.japan, '2025-11-11', P.osaka, 'Dōtonbori: neon, crabs, takoyaki. Ate standing up, as is custom.'),
  day(T.japan, '2025-11-13', P.osaka, 'Osaka Castle, then Kuromon Market for a final, heroic lunch.'),
];

let revN = 600;
const review = (placeId: string, person: 'a' | 'b', notes: string, text: string): Review => ({
  id: sid(++revN),
  placeId,
  person,
  notes,
  review: text,
});
const reviews: Review[] = [
  review(P.lisbon, 'a', 'Calves still recovering.', 'Lisbon is a city built entirely uphill in both directions. The light at sunset makes up for it. Pastéis de nata should be a food group.'),
  review(P.lisbon, 'b', 'Buy the tile magnets. All of them.', 'Every street is a postcard. Tram 28 is charming for the first ten minutes and a contact sport after that. I would live here.'),
  review(P.porto, 'a', 'The francesinha won. I concede.', 'Moodier and moodier-er than Lisbon, in the best way. The river at night is ridiculous. Port tasting was “educational”.'),
  review(P.porto, 'b', 'Rained twice; still lovely.', 'Prettier than Lisbon, don’t tell Lisbon. The bookshop is busy but magical. Hayden ate a sandwich the size of a brick.'),
  review(P.seville, 'a', 'Too hot for a man of my constitution.', 'Gorgeous, orange-scented, and roughly the temperature of the sun. Tapas were the best of the trip.'),
  review(P.seville, 'b', 'Flamenco gave me goosebumps.', 'Plaza de España is unreal. Ate my body weight in jamón. Would happily melt here again.'),
  review(P.tokyo, 'a', 'Konbini egg sandwich: 10/10.', 'Enormous and somehow perfectly calm. Every meal was the best meal. Golden Gai is the coziest place on Earth.'),
  review(P.tokyo, 'b', 'Need more days. Need more yen.', 'Overwhelming in a lovely way. Shibuya at night is a fever dream. Too many people for my taste though.'),
  review(P.kyoto, 'a', 'Temples: many. Steps: more.', 'Beautiful, but we shared it with everyone else on Earth. The early mornings were the real magic.'),
  review(P.kyoto, 'b', 'Favourite place of the year.', 'Dawn at Fushimi Inari was the most peaceful hour of my life. Autumn leaves, tea, quiet lanes. Perfect.'),
  review(P.osaka, 'a', 'I would move here for the food.', 'Loud, cheerful, delicious. Osaka is Tokyo’s funny cousin. I have no regrets and several stains.'),
  review(P.osaka, 'b', 'Great food, a bit hectic.', 'Dōtonbori was fun for one night. The castle was lovely. Not my favourite but I see why Hayden is in love.'),
];

let ratN = 700;
const ratings: Rating[] = [];
const rate = (placeId: string, a: number[], b: number[]) => {
  const cats: RatingCategory[] = ['overall', 'food', 'sights', 'vibe', 'value', 'return'];
  cats.forEach((category, i) => {
    ratings.push({ id: sid(++ratN), placeId, person: 'a', category, score: a[i] });
    ratings.push({ id: sid(++ratN), placeId, person: 'b', category, score: b[i] });
  });
};
//                     overall food sights vibe value return
rate(P.lisbon, /* H */ [5, 5, 4, 5, 4, 5], /* S */ [5, 4, 5, 5, 4, 5]);
rate(P.porto, /*  H */ [4, 4, 4, 5, 5, 4], /* S */ [5, 4, 5, 4, 5, 5]);
rate(P.seville, /*H */ [4, 5, 5, 3, 4, 3], /* S */ [5, 5, 5, 5, 4, 5]);
rate(P.tokyo, /*  H */ [5, 5, 4, 5, 3, 5], /* S */ [4, 5, 4, 3, 3, 4]);
rate(P.kyoto, /*  H */ [4, 4, 5, 3, 3, 3], /* S */ [5, 4, 5, 5, 3, 5]);
rate(P.osaka, /*  H */ [5, 5, 3, 5, 5, 5], /* S */ [3, 5, 3, 2, 4, 3]);

let spotN = 800;
const spot = (placeId: string, name: string, kind: Spot['kind'], lat: number, lng: number, note: string, person?: 'a' | 'b'): Spot => ({
  id: sid(++spotN),
  placeId,
  name,
  kind,
  lat,
  lng,
  note,
  person,
});
const spots: Spot[] = [
  spot(P.lisbon, 'Miradouro da Senhora do Monte', 'view', 38.7192, -9.1328, 'The best sunset in Lisbon. Bring wine, arrive early.', 'b'),
  spot(P.lisbon, 'Pastéis de Belém', 'food', 38.6975, -9.2032, 'The original. Queue moves fast. Get six.', 'a'),
  spot(P.lisbon, 'Time Out Market', 'food', 38.7069, -9.1459, 'Busy but brilliant for trying everything at once.'),
  spot(P.porto, 'Livraria Lello', 'sight', 41.1469, -8.6149, 'Book a slot online; the staircase is real.', 'b'),
  spot(P.porto, 'Café Santiago', 'food', 41.1476, -8.607, 'Home of the francesinha. Share one. Seriously.', 'a'),
  spot(P.porto, 'Jardim do Morro', 'view', 41.1374, -8.6094, 'Sunset over the Ribeira, with buskers.'),
  spot(P.seville, 'Plaza de España', 'sight', 37.3772, -5.9869, 'Hire a rowing boat. Argue about steering.', 'b'),
  spot(P.seville, 'El Rinconcillo', 'drink', 37.3933, -5.9884, 'Oldest bar in town (1670). They chalk your bill on the counter.', 'a'),
  spot(P.seville, 'Setas de Sevilla', 'view', 37.3933, -5.9917, 'The giant mushroom. Walk the roof at dusk.'),
  spot(P.tokyo, 'Golden Gai', 'drink', 35.6938, 139.7046, 'Tiny bars, six seats each. Pick the one with the jazz.', 'a'),
  spot(P.tokyo, 'Shibuya Sky', 'view', 35.6585, 139.7022, 'Book the slot before sunset.', 'b'),
  spot(P.tokyo, 'Tsukiji Outer Market', 'food', 35.6655, 139.7707, 'Tamagoyaki on a stick for breakfast.'),
  spot(P.kyoto, 'Fushimi Inari Taisha', 'sight', 34.9671, 135.7727, 'Go at dawn. Keep climbing past the crowds.', 'b'),
  spot(P.kyoto, 'Arashiyama Bamboo Grove', 'sight', 35.017, 135.6717, 'Crowded by 8am; the river walk afterwards is lovely.'),
  spot(P.kyoto, 'Nishiki Market', 'food', 35.005, 135.7649, 'Pickles, tofu doughnuts, tiny octopus.', 'a'),
  spot(P.osaka, 'Dōtonbori', 'food', 34.6687, 135.5013, 'Takoyaki crawl. Mind the steam.', 'a'),
  spot(P.osaka, 'Kuromon Market', 'food', 34.6653, 135.5066, 'Wagyu skewers for lunch. No regrets.'),
  spot(P.osaka, 'Osaka Castle', 'sight', 34.6873, 135.5262, 'Gardens beat the museum inside.', 'b'),
];

// Little engraved "prints" so the gallery has something to show before real photos arrive.
type Scene = 'coast' | 'roofs' | 'tower' | 'torii' | 'hills' | 'lanterns';
function sceneSvg(scene: Scene, sky: [string, string], ground: string, sun: string): string {
  const shapes: Record<Scene, string> = {
    coast: `<path d="M0 150 Q60 120 120 140 T240 130 L240 240 L0 240Z" fill="${ground}"/><path d="M0 175 Q40 168 80 175 T160 175 T240 172 L240 240 L0 240Z" fill="#5b7d8a" opacity=".85"/>`,
    roofs: `<path d="M0 240 L0 160 L30 140 L60 160 L60 130 L95 105 L130 130 L130 150 L160 125 L195 150 L195 120 L215 100 L240 120 L240 240Z" fill="${ground}"/><g fill="#f4e3b0" opacity=".8">${[20, 75, 110, 170, 210].map((x) => `<rect x="${x}" y="${170 + (x % 3) * 8}" width="6" height="9"/>`).join('')}</g>`,
    tower: `<path d="M0 200 Q120 185 240 200 L240 240 L0 240Z" fill="${ground}"/><path d="M112 200 L118 80 L122 80 L128 200Z M106 150 L134 150 M109 120 L131 120" stroke="#2b1d0e" stroke-width="3" fill="#2b1d0e"/>`,
    torii: `<path d="M0 200 Q120 190 240 200 L240 240 L0 240Z" fill="${ground}"/><g fill="#b23a2a"><rect x="62" y="80" width="116" height="10" rx="3"/><rect x="72" y="100" width="96" height="7"/><rect x="80" y="86" width="9" height="114"/><rect x="151" y="86" width="9" height="114"/></g>`,
    hills: `<path d="M0 170 Q50 110 110 160 T240 140 L240 240 L0 240Z" fill="${ground}" opacity=".7"/><path d="M0 200 Q80 160 160 195 T240 190 L240 240 L0 240Z" fill="${ground}"/>`,
    lanterns: `<rect x="0" y="190" width="240" height="50" fill="${ground}"/><g>${[40, 90, 140, 190].map((x, i) => `<line x1="${x}" y1="0" x2="${x}" y2="${50 + i * 12}" stroke="#2b1d0e"/><ellipse cx="${x}" cy="${68 + i * 12}" rx="14" ry="19" fill="#e2573b"/><ellipse cx="${x}" cy="${68 + i * 12}" rx="7" ry="15" fill="#f6b25c" opacity=".7"/>`).join('')}</g>`,
  };
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 240"><defs><linearGradient id="s" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${sky[0]}"/><stop offset="1" stop-color="${sky[1]}"/></linearGradient></defs><rect width="240" height="240" fill="url(#s)"/><circle cx="170" cy="70" r="22" fill="${sun}" opacity=".9"/>${shapes[scene]}<rect width="240" height="240" fill="#704b1c" opacity=".12"/></svg>`;
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
}
let photoN = 900;
const photo = (placeId: string, caption: string, scene: Scene, sky: [string, string], ground: string, sun = '#f7d68a'): Photo => ({
  id: sid(++photoN),
  placeId,
  path: sceneSvg(scene, sky, ground, sun),
  caption,
  bytes: 0,
  width: 240,
  height: 240,
});
const photos: Photo[] = [
  photo(P.lisbon, 'Sunset, Senhora do Monte', 'roofs', ['#f2a65a', '#f7d9a0'], '#7a4a3a'),
  photo(P.lisbon, 'Belém, three pastéis in', 'tower', ['#9cc3d6', '#e8efe9'], '#c9b28a'),
  photo(P.porto, 'The Ribeira at dusk', 'coast', ['#5e6f9c', '#e9b78c'], '#6b4b3e'),
  photo(P.seville, 'Orange trees & 34°C', 'hills', ['#f0c26a', '#fbe7b5'], '#a7763f', '#fff1c4'),
  photo(P.tokyo, 'Golden Gai, 1am', 'lanterns', ['#1e2440', '#3d3a5c'], '#2a2030'),
  photo(P.kyoto, 'Fushimi Inari, 6am', 'torii', ['#c9d7e3', '#f3e2c4'], '#6a7a4f'),
  photo(P.kyoto, 'Arashiyama in autumn', 'hills', ['#e9c8a0', '#f7e7cb'], '#b0562f'),
  photo(P.osaka, 'Dōtonbori glow', 'roofs', ['#3b2a5a', '#d4677a'], '#2c2033', '#ffcf6b'),
];

// Our own vibe scores for the countries we've 'visited' in the seed data.
let vibeN = 1000;
const vibeRatings: VibeRating[] = [];
const vibe = (iso3: string, person: 'a' | 'b', scores: Record<string, number>) =>
  Object.entries(scores).forEach(([dimension, score]) => vibeRatings.push({ id: sid(++vibeN), iso3, person, dimension, score }));
vibe('PRT', 'a', { affordability: 7, food: 9, nightlife: 7, culture: 8, beaches: 8, safety: 9 });
vibe('PRT', 'b', { affordability: 7, food: 8, nightlife: 6, culture: 9, beaches: 9, safety: 9 });
vibe('ESP', 'a', { food: 10, nightlife: 9, culture: 8, safety: 8 });
vibe('ESP', 'b', { food: 9, nightlife: 7, culture: 10, safety: 8 });
vibe('JPN', 'a', { affordability: 5, food: 10, nightlife: 9, shopping: 8, culture: 9, ease: 9, safety: 10 });
vibe('JPN', 'b', { affordability: 4, food: 9, nightlife: 6, shopping: 10, culture: 10, ease: 8, safety: 10 });

export function buildSeed(): Omit<AtlasData, 'settings'> {
  return {
    places: structuredClone(places),
    trips: structuredClone(trips),
    tripStops: structuredClone(tripStops),
    tripDays: structuredClone(tripDays),
    visits: structuredClone(visits),
    reviews: structuredClone(reviews),
    ratings: structuredClone(ratings),
    spots: structuredClone(spots),
    photos: structuredClone(photos),
    achievements: [],
    vibeRatings: structuredClone(vibeRatings),
  };
}

export function seededData(): AtlasData {
  return { settings: { ...structuredClone(DEFAULT_SETTINGS), hasSeed: true }, ...buildSeed() };
}

export function emptyData(settings: AtlasSettings): AtlasData {
  return {
    settings: { ...settings, hasSeed: false },
    places: [],
    trips: [],
    tripStops: [],
    tripDays: [],
    visits: [],
    reviews: [],
    ratings: [],
    spots: [],
    photos: [],
    achievements: [],
    vibeRatings: [],
  };
}
