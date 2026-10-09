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
}

const KEY = 'our-atlas:v1';

export function readLocalSnapshot(): AtlasData | null {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as AtlasData) : null;
  } catch {
    return null;
  }
}

export function writeLocalSnapshot(data: AtlasData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(data));
  } catch (e) {
    console.warn('Could not save to localStorage', e);
  }
}

/** Demo mode: everything lives in this browser. */
export class LocalRepo implements Repo {
  mode = 'local' as const;
  private pending: AtlasData | null = null;

  async load() {
    const snap = readLocalSnapshot();
    if (snap) return migrate(snap);
    const seeded = seededData();
    writeLocalSnapshot(seeded);
    return seeded;
  }

  async commit(_change: Change, next: AtlasData) {
    // Coalesce a burst of changes (e.g. a cascading delete) into one write at the end of the
    // current task. A timer could be lost if the tab closes or navigates first; a microtask can't.
    const first = this.pending === null;
    this.pending = next;
    if (first)
      queueMicrotask(() => {
        if (this.pending) writeLocalSnapshot(this.pending);
        this.pending = null;
      });
  }
}

/** Fill in any tables/fields added after a snapshot was written. */
export function migrate(d: Partial<AtlasData>): AtlasData {
  const base = seededData();
  const settings = { ...base.settings, hasSeed: false, ...d.settings };
  // The first, antique design used darker inks; move old defaults to the new ones.
  const OLD_INKS: Record<string, string> = { '#1d3b6b': '#2563eb', '#8c2d2d': '#e11d48' };
  settings.people = settings.people.map((p) => ({ ...p, ink: OLD_INKS[p.ink] ?? p.ink, hand: p.hand === 'pencil' ? 'caveat' : p.hand })) as typeof settings.people;
  for (const dim of settings.vibeDimensions)
    for (const k of ['a', 'b'] as const) settings.vibeWeights[k][dim.id] ??= 3;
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
