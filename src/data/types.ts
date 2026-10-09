// The atlas data model. Mirrors supabase/migrations/*.sql (snake_case there, camelCase here).

export type PersonKey = 'a' | 'b';
export const PEOPLE: PersonKey[] = ['a', 'b'];

export interface Person {
  key: PersonKey;
  name: string;
  ink: string; // CSS colour
  hand: 'caveat' | 'kalam' | 'pencil';
}

export interface HomeBase {
  name: string;
  iso3: string;
  lat: number;
  lng: number;
}

/** A dimension of the 'is this place for us?' vibe ratings. Built-ins have editorial baselines. */
export interface VibeDimension {
  id: string;
  label: string;
  builtIn: boolean;
}

export interface AtlasSettings {
  id: 'atlas';
  title: string;
  motto: string;
  people: [Person, Person];
  home: HomeBase;
  isPublic: boolean;
  vibeDimensions: VibeDimension[];
  /** How much each of us cares about each dimension, 0 (not at all) to 5 (a lot). */
  vibeWeights: Record<PersonKey, Record<string, number>>;
  /** True while the example data is still loaded, so we can offer to clear it. */
  hasSeed: boolean;
}

export type PlaceStatus = 'visited' | 'wishlist';

export interface Place {
  id: string;
  iso3: string;
  country: string;
  city: string;
  region?: string;
  lat: number;
  lng: number;
  status: PlaceStatus;
  wishReason?: string;
  wishPriority?: 1 | 2 | 3; // 3 = soon, 1 = one day, maybe
  createdAt: string;
}

export interface Trip {
  id: string;
  name: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;
  summary: string;
  highlights: string[];
}

/** Ordered route of a trip. */
export interface TripStop {
  id: string;
  tripId: string;
  placeId: string;
  position: number;
}

export interface TripDay {
  id: string;
  tripId: string;
  date: string;
  placeId?: string;
  summary: string;
}

/** A stay in a place, optionally as part of a trip. */
export interface Visit {
  id: string;
  placeId: string;
  tripId?: string;
  startDate: string;
  endDate: string;
}

export interface Review {
  id: string;
  placeId: string;
  person: PersonKey;
  notes: string;
  review: string;
}

export const RATING_CATEGORIES = ['overall', 'food', 'sights', 'vibe', 'value', 'return'] as const;
export type RatingCategory = (typeof RATING_CATEGORIES)[number];
export const CATEGORY_LABELS: Record<RatingCategory, string> = {
  overall: 'Overall',
  food: 'Food',
  sights: 'Sights',
  vibe: 'Vibe',
  value: 'Value',
  return: 'Would return',
};

export interface Rating {
  id: string;
  placeId: string;
  person: PersonKey;
  category: RatingCategory;
  score: number; // 1–5
}

export const SPOT_KINDS = ['food', 'drink', 'view', 'sight', 'stay', 'shop', 'other'] as const;
export type SpotKind = (typeof SPOT_KINDS)[number];

export interface Spot {
  id: string;
  placeId: string;
  name: string;
  kind: SpotKind;
  lat: number;
  lng: number;
  note: string;
  person?: PersonKey;
}

export interface Photo {
  id: string;
  placeId: string;
  /** Storage path (Supabase), `idb:<id>` (local demo), or a data: URL (seed). */
  path: string;
  thumbPath?: string;
  caption: string;
  bytes: number;
  width: number;
  height: number;
  takenAt?: string;
}

/** Our own score for a country on one vibe dimension, 0–10. */
export interface VibeRating {
  id: string;
  iso3: string;
  person: PersonKey;
  dimension: string;
  score: number;
}

export interface Achievement {
  id: string; // achievement key
  unlockedAt: string;
}

export interface AtlasData {
  settings: AtlasSettings;
  places: Place[];
  trips: Trip[];
  tripStops: TripStop[];
  tripDays: TripDay[];
  visits: Visit[];
  reviews: Review[];
  ratings: Rating[];
  spots: Spot[];
  photos: Photo[];
  achievements: Achievement[];
  vibeRatings: VibeRating[];
}

export type TableName = Exclude<keyof AtlasData, 'settings'>;
export type RowOf<T extends TableName> = AtlasData[T][number];
