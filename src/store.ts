import { create } from 'zustand';
import type { AtlasData, AtlasSettings, RowOf, TableName } from './data/types';
import { LocalRepo, type Change, type Repo } from './data/repo';
import { emptyData, isSeedId, seededData, DEFAULT_SETTINGS } from './data/seed';
interface AtlasStore {
  status: 'loading' | 'ready' | 'error';
  error?: string;
  saveState: 'saved' | 'saving' | 'error';
  saveError?: string;
  canEdit: boolean;
  email?: string;
  cloud: boolean;
  repo: Repo;
  data: AtlasData;
  init(): Promise<void>;
  retrySave(): Promise<void>;
  reloadCloud(): Promise<void>;
  upsert<T extends TableName>(table: T, rows: RowOf<T> | RowOf<T>[]): void;
  remove(table: TableName, ids: string | string[]): void;
  updateSettings(patch: Partial<AtlasSettings>): void;
  replaceAll(data: AtlasData): void;
  clearSeed(): void;
  restoreSeed(): void;
}
let initializing: Promise<void> | undefined;
let authSubscribed = false;
let generation = 0;
export const useAtlas = create<AtlasStore>((set, get) => {
  const apply = (next: AtlasData, change: Change) => {
    if (!get().canEdit || get().status !== 'ready') return;
    set({ data: next, saveState: 'saving', saveError: undefined });
    get()
      .repo.commit(change, next)
      .then(() => {
        if (get().repo.mode === 'local') set({ saveState: 'saved' });
      })
      .catch((e) => set({ saveState: 'error', saveError: `Could not save: ${String(e)}. Export a backup now.` }));
  };
  const report = (saveState: AtlasStore['saveState'], saveError?: string) => set({ saveState, saveError });
  return {
    status: 'loading',
    saveState: 'saved',
    canEdit: false,
    cloud: false,
    repo: new LocalRepo(),
    data: emptyData(structuredClone(DEFAULT_SETTINGS)),
    init() {
      if (initializing) return initializing;
      const epoch = ++generation;
      initializing = (async () => {
        set({ status: 'loading', canEdit: false, error: undefined, saveError: undefined, saveState: 'saved' });
        try {
          const { cloudConfigured, cloudConfigError, cloudClient } = await import('./data/cloud');
          if (cloudConfigError)
            throw new Error('Set both VITE_SUPABASE_URL and VITE_SUPABASE_PUBLISHABLE_KEY, or remove both for local mode.');
          if (cloudConfigured) {
            set({ cloud: true, data: emptyData(structuredClone(DEFAULT_SETTINGS)) });
            const client = cloudClient();
            const { data: sessionData, error } = await client.auth.getSession();
            if (error) throw error;
            if (epoch !== generation) return;
            const user = sessionData.session?.user;
            const { SupabaseRepo } = await import('./data/cloudRepo');
            const repo = new SupabaseRepo(user?.id ?? 'public', (state, error) => {
              if (epoch === generation) report(state, error);
            });
            set({ repo, email: user?.email });
            if (!authSubscribed) {
              authSubscribed = true;
              let identity = user?.id;
              client.auth.onAuthStateChange((_event, session) => {
                if (identity === session?.user.id) return;
                identity = session?.user.id;
                queueMicrotask(() => {
                  initializing = undefined;
                  void get().init();
                });
              });
            }
            const data = await repo.load();
            const { data: editor, error: editorError } = await client.rpc('is_editor');
            if (editorError && !repo.offline) throw editorError;
            if (epoch === generation) set({ data, canEdit: !!editor && !repo.offline, status: 'ready' });
          } else {
            const repo = new LocalRepo();
            const data = await repo.load();
            if (epoch === generation) set({ repo, data, cloud: false, canEdit: true, status: 'ready' });
          }
        } catch (e) {
          if (epoch === generation) set({ status: 'error', error: (e as { message?: string }).message ?? String(e), canEdit: false });
        }
      })().finally(() => {
        if (epoch === generation) initializing = undefined;
      });
      return initializing;
    },
    async retrySave() {
      try {
        await get().repo.flush?.();
      } catch {
        /* Repo reports the failure. */
      }
    },
    async reloadCloud() {
      const repo = get().repo;
      if ('discardAndLoad' in repo) {
        set({ canEdit: false });
        try {
          const data = await (repo as import('./data/cloudRepo').SupabaseRepo).discardAndLoad();
          if (repo !== get().repo || (repo as import('./data/cloudRepo').SupabaseRepo).offline) return;
          const { cloudClient } = await import('./data/cloud');
          const { data: editor, error } = await cloudClient().rpc('is_editor');
          if (error) throw error;
          if (repo !== get().repo) return;
          set({ data, canEdit: !!editor, saveState: 'saved', saveError: undefined });
        } catch (e) {
          report('error', String(e));
        }
      }
    },
    upsert(table, rows) {
      const list = (Array.isArray(rows) ? rows : [rows]) as { id: string }[];
      if (!list.length) return;
      const ids = new Set(list.map((r) => r.id));
      const cur = get().data[table] as { id: string }[];
      apply({ ...get().data, [table]: [...cur.filter((r) => !ids.has(r.id)), ...list] }, { kind: 'upsert', table, rows: list });
    },
    remove(table, ids) {
      const gone = new Set(Array.isArray(ids) ? ids : [ids]);
      if (!gone.size) return;
      const cur = get().data[table] as { id: string }[];
      apply({ ...get().data, [table]: cur.filter((r) => !gone.has(r.id)) }, { kind: 'remove', table, ids: [...gone] });
    },
    updateSettings(patch) {
      const settings = { ...get().data.settings, ...patch };
      apply({ ...get().data, settings }, { kind: 'settings', settings });
    },
    replaceAll(data) {
      apply(data, { kind: 'replace' });
    },
    clearSeed() {
      const cur = get().data;
      const gonePlaces = new Set(cur.places.filter((p) => isSeedId(p.id)).map((p) => p.id));
      const goneTrips = new Set(cur.trips.filter((t) => isSeedId(t.id)).map((t) => t.id));
      const keep = (r: { id: string; placeId?: string; tripId?: string }) =>
        !isSeedId(r.id) && !(r.placeId && gonePlaces.has(r.placeId)) && !(r.tripId && goneTrips.has(r.tripId));
      const next = emptyData(cur.settings);
      for (const table of Object.keys(next).filter((k) => k !== 'settings') as TableName[])
        (next[table] as { id: string }[]) = (cur[table] as { id: string; placeId?: string; tripId?: string }[]).filter(keep);
      apply(next, { kind: 'replace' });
    },
    restoreSeed() {
      const seed = seededData(),
        cur = get().data;
      const next = { ...cur, settings: { ...cur.settings, hasSeed: true } };
      for (const table of Object.keys(seed).filter((k) => k !== 'settings') as TableName[]) {
        const have = new Set((cur[table] as { id: string }[]).map((r) => r.id));
        (next[table] as { id: string }[]) = [...cur[table], ...seed[table].filter((r) => !have.has(r.id))];
      }
      apply(next, { kind: 'replace' });
    },
  };
});
export const useData = () => useAtlas((s) => s.data);
export const useSettings = () => useAtlas((s) => s.data.settings);
