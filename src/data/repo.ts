import type { AtlasData, AtlasSettings, TableName } from './types';
import { seededData } from './seed';

/** A single change made by the UI. Repositories persist it however suits them. */
export type Change =
  | { kind: 'upsert'; table: TableName; rows: { id: string }[] }
  | { kind: 'remove'; table: TableName; ids: string[] }
  | { kind: 'settings'; settings: AtlasSettings }
  | { kind: 'replace' };

export interface Repo {
  mode: 'local' | 'supabase';
  load(): Promise<AtlasData>;
  /** `next` is the full dataset after the change, for repos that persist snapshots. */
  commit(change: Change, next: AtlasData): Promise<void>;
  flush?(): Promise<void>;
}

const KEY = 'our-atlas:v1';

export function readLocalSnapshot(): AtlasData | null {
  const raw = localStorage.getItem(KEY);
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AtlasData;
  } catch {
    throw new Error('Your saved atlas could not be read. Download the recovery file before changing browser storage.');
  }
}

export function writeLocalSnapshot(data: AtlasData) {
  // Surface quota failures instead of pretending the edit was saved.
  localStorage.setItem(KEY, JSON.stringify(data));
}
export class LocalRepo implements Repo {
  mode = 'local' as const;
  async load() {
    const snap = readLocalSnapshot();
    if (snap) {
      if (typeof snap !== 'object' || !snap.settings || !Array.isArray(snap.places))
        throw new Error('Saved atlas has an invalid format. Download a recovery file.');
      const { validateAtlas } = await import('./backup');
      return validateAtlas(migrate(snap));
    }
    const seeded = seededData();
    writeLocalSnapshot(seeded);
    return seeded;
  }
  async commit(_change: Change, next: AtlasData) {
    writeLocalSnapshot(next);
  }
}

/** Fill in any tables/fields added after a snapshot was written. */
export function migrate(d: Partial<AtlasData>): AtlasData {
  const base = seededData();
  const settings = structuredClone({ ...base.settings, hasSeed: false, ...d.settings });
  // The first, antique design used darker inks; move old defaults to the new ones.
  const OLD_INKS: Record<string, string> = { '#1d3b6b': '#2563eb', '#8c2d2d': '#e11d48' };
  settings.people = settings.people.map((p) => ({
    ...p,
    ink: OLD_INKS[p.ink] ?? p.ink,
    hand: p.hand === 'pencil' ? 'caveat' : p.hand,
  })) as typeof settings.people;
  for (const dim of settings.vibeDimensions) for (const k of ['a', 'b'] as const) settings.vibeWeights[k][dim.id] ??= 3;
  return {
    settings,
    places: d.places ?? [],
    trips: d.trips ?? [],
    tripStops: d.tripStops ?? [],
    tripDays: d.tripDays ?? [],
    visits: d.visits ?? [],
    reviews: d.reviews ?? [],
    ratings: d.ratings ?? [],
    spots: d.spots ?? [],
    photos: d.photos ?? [],
    achievements: d.achievements ?? [],
    vibeRatings: d.vibeRatings ?? (d.settings?.hasSeed ? base.vibeRatings : []),
  };
}
