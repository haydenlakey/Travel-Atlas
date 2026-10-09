import { create } from 'zustand';
import type { AtlasData, AtlasSettings, RowOf, TableName } from './data/types';
import { LocalRepo, type Change, type Repo } from './data/repo';
import { emptyData, isSeedId, seededData } from './data/seed';

interface AtlasStore {
  status: 'loading' | 'ready' | 'error';
  error?: string;
  repo: Repo;
  data: AtlasData;
  init(): Promise<void>;
  upsert<T extends TableName>(table: T, rows: RowOf<T> | RowOf<T>[]): void;
  remove(table: TableName, ids: string | string[]): void;
  updateSettings(patch: Partial<AtlasSettings>): void;
  replaceAll(data: AtlasData): void;
  clearSeed(): void;
  restoreSeed(): void;
}

export const useAtlas = create<AtlasStore>((set, get) => {
  const apply = (next: AtlasData, change: Change) => {
    set({ data: next });
    get()
      .repo.commit(change, next)
      .catch((e) => console.error('Save failed', e));
  };

  return {
    status: 'loading',
    repo: new LocalRepo(),
    data: seededData(),

    async init() {
      try {
        const data = await get().repo.load();
        set({ data, status: 'ready' });
      } catch (e) {
        set({ status: 'error', error: String(e) });
      }
    },

    upsert(table, rows) {
      const list = (Array.isArray(rows) ? rows : [rows]) as { id: string }[];
      if (!list.length) return;
      const ids = new Set(list.map((r) => r.id));
      const cur = get().data[table] as { id: string }[];
      const next = { ...get().data, [table]: [...cur.filter((r) => !ids.has(r.id)), ...list] };
      apply(next, { kind: 'upsert', table, rows: list });
    },

    remove(table, ids) {
      const set_ = new Set(Array.isArray(ids) ? ids : [ids]);
      if (!set_.size) return;
      const cur = get().data[table] as { id: string }[];
      const next = { ...get().data, [table]: cur.filter((r) => !set_.has(r.id)) };
      apply(next, { kind: 'remove', table, ids: [...set_] });
    },

    updateSettings(patch) {
      const settings = { ...get().data.settings, ...patch };
      apply({ ...get().data, settings }, { kind: 'settings', settings });
    },

    replaceAll(data) {
      apply(data, { kind: 'replace' });
    },

    clearSeed() {
      // Remove only the example rows (and anything of ours hanging off an example place or trip).
      const cur = get().data;
      const gonePlaces = new Set(cur.places.filter((p) => isSeedId(p.id)).map((p) => p.id));
      const goneTrips = new Set(cur.trips.filter((t) => isSeedId(t.id)).map((t) => t.id));
      const keep = (r: { id: string; placeId?: string; tripId?: string }) =>
        !isSeedId(r.id) && !(r.placeId && gonePlaces.has(r.placeId)) && !(r.tripId && goneTrips.has(r.tripId));
      const next = emptyData(cur.settings);
      for (const table of Object.keys(next).filter((k) => k !== 'settings') as TableName[]) {
        (next[table] as { id: string }[]) = (cur[table] as { id: string; placeId?: string; tripId?: string }[]).filter(keep);
      }
      // Visits that belonged to an example trip survive, unlinked.
      next.visits = next.visits.map((v) => (v.tripId && goneTrips.has(v.tripId) ? { ...v, tripId: undefined } : v));
      apply(next, { kind: 'replace' });
    },

    restoreSeed() {
      // Add the example rows back alongside whatever we've recorded ourselves.
      const seeded = seededData();
      const cur = get().data;
      const next = { ...cur, settings: { ...cur.settings, hasSeed: true } } as AtlasData;
      for (const table of Object.keys(seeded).filter((k) => k !== 'settings') as TableName[]) {
        const have = new Set((cur[table] as { id: string }[]).map((r) => r.id));
        (next[table] as { id: string }[]) = [...(cur[table] as { id: string }[]), ...(seeded[table] as { id: string }[]).filter((r) => !have.has(r.id))];
      }
      apply(next, { kind: 'replace' });
    },
  };
});

export const useData = () => useAtlas((s) => s.data);
export const useSettings = () => useAtlas((s) => s.data.settings);
