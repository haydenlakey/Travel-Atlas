import type { AtlasData } from './types';
import type { Change, Repo } from './repo';
import { migrate } from './repo';
import { cloudClient, cloudCachePrefix } from './cloud';
export type SaveState = 'saved' | 'saving' | 'error';
export class SupabaseRepo implements Repo {
  mode = 'supabase' as const;
  revision = 0;
  offline = false;
  private cacheAllowed: boolean;
  private timer?: ReturnType<typeof setTimeout>;
  private pending?: AtlasData;
  private active?: Promise<void>;
  private failed = false;
  private key: string;
  private report: (state: SaveState, error?: string) => void;
  constructor(userId: string, report: (state: SaveState, error?: string) => void) {
    this.key = cloudCachePrefix() + userId;
    this.report = report;
    this.cacheAllowed = userId !== 'public';
  }
  async load(): Promise<AtlasData> {
    const raw = localStorage.getItem(this.key);
    if (raw) {
      const cache = JSON.parse(raw);
      if (cache.pending) {
        this.revision = cache.revision;
        this.pending = migrate(cache.data);
        this.failed = true;
        this.report('error', 'This browser has unsynced changes. Export a backup, then retry saving or reload the shared atlas.');
        return this.pending;
      }
    }
    const { data, error } = await cloudClient().rpc('read_atlas');
    if (error) {
      // Never use a cache for an authorization denial or for anonymous visitors.
      if (raw && this.cacheAllowed && /fetch|network|connection/i.test(error.message)) {
        const cached = JSON.parse(raw);
        this.revision = cached.revision;
        this.offline = true;
        this.report('error', 'Offline: showing this account’s cached atlas read-only. Reconnect and refresh before editing.');
        return migrate(cached.data);
      }
      throw error;
    }
    if (!data) throw new Error('This atlas is private. Sign in with an allowed email.');
    this.revision = data.revision;
    this.offline = false;
    const loaded = migrate(data.data);
    localStorage.setItem(this.key, JSON.stringify({ revision: this.revision, pending: false, data: loaded }));
    return loaded;
  }
  async commit(_change: Change, next: AtlasData) {
    this.pending = structuredClone(next);
    localStorage.setItem(this.key, JSON.stringify({ revision: this.revision, pending: true, data: next }));
    this.report('saving');
    clearTimeout(this.timer);
    if (this.failed) {
      this.report('error', 'Changes remain in this browser. Retry saving or export a backup.');
      return;
    }
    this.timer = setTimeout(() => {
      void this.flush().catch(() => undefined);
    }, 400);
  }
  async flush(): Promise<void> {
    clearTimeout(this.timer);
    if (this.active) {
      await this.active;
      if (this.pending) return this.flush();
      return;
    }
    if (!this.pending) return;
    const next = this.pending;
    this.pending = undefined;
    this.active = (async () => {
      try {
        const { data, error } = await cloudClient().rpc('save_atlas', { snapshot: next, expected_revision: this.revision });
        if (error) throw error;
        this.revision = data;
        this.failed = false;
        localStorage.setItem(this.key, JSON.stringify({ revision: this.revision, pending: !!this.pending, data: this.pending ?? next }));
        this.report(this.pending ? 'saving' : 'saved');
      } catch (e) {
        this.pending ??= next;
        this.failed = true;
        this.report(
          'error',
          `Not synced: ${(e as { message?: string }).message ?? String(e)}. Export a backup before reloading. Another editor may have changed the atlas.`,
        );
        throw e;
      }
    })();
    try {
      await this.active;
    } finally {
      this.active = undefined;
    }
    if (this.pending) await this.flush();
  }
  async discardAndLoad() {
    clearTimeout(this.timer);
    if (this.active) await this.active.catch(() => undefined);
    this.pending = undefined;
    this.failed = false;
    const previous = localStorage.getItem(this.key);
    localStorage.removeItem(this.key);
    try {
      return await this.load();
    } catch (e) {
      if (previous) localStorage.setItem(this.key, previous);
      throw e;
    }
  }
}
