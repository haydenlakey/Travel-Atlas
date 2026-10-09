import { useEffect, useState } from 'react';
import { create } from 'zustand';
import type { AlmanacEntry, AlmanacIndex, AlmanacIndexRow, Measured } from './types';

/*
 * The almanac works offline from a bundled snapshot (public/almanac). When an entry is
 * opened we quietly refresh the parts that change (exchange rates, economic figures,
 * leaders, history text) from free, keyless APIs, cache the result in localStorage,
 * and fall back to the snapshot on any failure. Hover cards only ever read the index.
 */

const DAY = 86_400_000;
const TTL = { fx: DAY, economy: 7 * DAY, leaders: 7 * DAY, history: 30 * DAY };

/* ------------------------------ index ------------------------------ */

interface IndexState {
  index: AlmanacIndex | null;
  byKey: Map<string, AlmanacIndexRow>;
  load(): Promise<AlmanacIndex>;
}

let indexPromise: Promise<AlmanacIndex> | null = null;

export const useAlmanacStore = create<IndexState>((set) => ({
  index: null,
  byKey: new Map(),
  load() {
    indexPromise ??= fetch('/almanac/index.json')
      .then((r) => {
        if (!r.ok) throw new Error('almanac index missing');
        return r.json() as Promise<AlmanacIndex>;
      })
      .then((index) => {
        const live = readFx();
        if (live) index.fx = { date: live.date, rates: { ...index.fx.rates, ...live.rates } };
        set({ index, byKey: new Map(index.countries.map((c) => [c.k, c])) });
        return index;
      })
      .catch((e) => {
        indexPromise = null;
        throw e;
      });
    return indexPromise;
  },
}));

/** Load the index once the globe has settled, so the first paint isn't slowed down. */
export function preloadAlmanacIndex() {
  const go = () => useAlmanacStore.getState().load().catch(() => undefined);
  if (typeof window.requestIdleCallback === 'function') window.requestIdleCallback(go, { timeout: 4000 });
  else window.setTimeout(go, 1500);
}

export function useAlmanacIndex() {
  const index = useAlmanacStore((s) => s.index);
  const byKey = useAlmanacStore((s) => s.byKey);
  useEffect(() => {
    if (!index) useAlmanacStore.getState().load().catch(() => undefined);
  }, [index]);
  return { index, byKey };
}

/* ------------------------------ entries ------------------------------ */

const entryCache = new Map<string, Promise<AlmanacEntry | null>>();

function loadSnapshot(key: string) {
  if (!entryCache.has(key)) {
    entryCache.set(
      key,
      fetch(`/almanac/c/${encodeURIComponent(key)}.json`)
        .then((r) => (r.ok ? (r.json() as Promise<AlmanacEntry>) : null))
        .catch(() => null),
    );
  }
  return entryCache.get(key)!;
}

export function useAlmanacEntry(key: string | undefined) {
  const [state, setState] = useState<{ key?: string; entry: AlmanacEntry | null; loading: boolean }>({ entry: null, loading: true });
  useEffect(() => {
    if (!key) return;
    let alive = true;
    setState({ key, entry: null, loading: true });
    loadSnapshot(key).then((snap) => {
      if (!alive) return;
      if (!snap) return setState({ key, entry: null, loading: false });
      const withCache = applyLive(structuredClone(snap), readLive(key));
      setState({ key, entry: withCache, loading: false });
      refreshLive(withCache).then((fresh) => alive && fresh && setState({ key, entry: fresh, loading: false }));
    });
    return () => {
      alive = false;
    };
  }, [key]);
  return state.key === key ? state : { entry: null, loading: true };
}

/** Fetch both snapshot entries for compare mode. */
export function useAlmanacEntries(a?: string, b?: string) {
  return [useAlmanacEntry(a), useAlmanacEntry(b)] as const;
}

/* ------------------------------ live refresh ------------------------------ */

interface LiveCache {
  economy?: { at: number; data: Partial<AlmanacEntry['economy']> & { population?: Measured; lifeExpectancy?: Measured } };
  leaders?: { at: number; hos: string | null; hog: string | null };
  history?: { at: number; title: string; url: string; paragraphs: string[] };
}

const liveKey = (k: string) => `atlas:live:${k}`;

function readLive(key: string): LiveCache {
  try {
    return JSON.parse(localStorage.getItem(liveKey(key)) ?? '{}') as LiveCache;
  } catch {
    return {};
  }
}
function writeLive(key: string, patch: LiveCache) {
  try {
    localStorage.setItem(liveKey(key), JSON.stringify({ ...readLive(key), ...patch }));
  } catch {
    /* storage full or blocked: the snapshot is still fine */
  }
}

function applyLive(e: AlmanacEntry, live: LiveCache): AlmanacEntry {
  e.live = {};
  if (live.economy) {
    const { population, lifeExpectancy, ...eco } = live.economy.data;
    Object.assign(e.economy, eco);
    if (population) {
      e.basics.population = population;
      if (e.basics.area) e.basics.density = Math.round((population.value / e.basics.area) * 10) / 10;
    }
    if (lifeExpectancy) e.people.lifeExpectancy = lifeExpectancy;
    e.live.economy = new Date(live.economy.at).toISOString().slice(0, 10);
  }
  if (live.leaders) {
    if (live.leaders.hos) e.government.headOfState = live.leaders.hos;
    if (live.leaders.hog) e.government.headOfGovernment = live.leaders.hog;
    e.government.leadersAsOf = new Date(live.leaders.at).toISOString().slice(0, 10);
    e.live.leaders = e.government.leadersAsOf;
  }
  if (live.history && e.history) {
    e.history = { ...e.history, ...live.history };
    e.live.history = new Date(live.history.at).toISOString().slice(0, 10);
  }
  return e;
}

const stale = (at: number | undefined, ttl: number) => !at || Date.now() - at > ttl;

async function getJson<T>(url: string, init?: RequestInit, ms = 8000): Promise<T> {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), ms);
  try {
    const r = await fetch(url, { ...init, signal: ctl.signal });
    if (!r.ok) throw new Error(String(r.status));
    return (await r.json()) as T;
  } finally {
    clearTimeout(t);
  }
}

const WB_IND = {
  population: 'SP.POP.TOTL',
  gdp: 'NY.GDP.MKTP.CD',
  gdpPerCapita: 'NY.GDP.PCAP.CD',
  inflation: 'FP.CPI.TOTL.ZG',
  unemployment: 'SL.UEM.TOTL.ZS',
  lifeExpectancy: 'SP.DYN.LE00.IN',
} as const;

/** Refresh whatever is stale for this entry. Never throws; returns a new entry if anything changed. */
async function refreshLive(entry: AlmanacEntry): Promise<AlmanacEntry | null> {
  if (!navigator.onLine) return null;
  const key = entry.key;
  const cache = readLive(key);
  const jobs: Promise<boolean>[] = [];

  // Economy & demographics: World Bank (skipped for places it doesn't report on).
  if (entry.sources.worldBank && stale(cache.economy?.at, TTL.economy)) {
    const wbIso = entry.iso === 'UNK' ? 'XKX' : entry.iso;
    jobs.push(
      getJson<[unknown, { indicator: { id: string }; date: string; value: number | null }[] | null]>(
        `https://api.worldbank.org/v2/country/${wbIso}/indicator/${Object.values(WB_IND).join(';')}?source=2&format=json&mrnev=1&per_page=50`,
      )
        .then(([, rows]) => {
          if (!rows?.length) return false;
          const data: Record<string, Measured> = {};
          for (const [name, id] of Object.entries(WB_IND)) {
            const row = rows.find((r) => r.indicator.id === id && r.value != null);
            if (row) data[name] = { value: row.value!, year: row.date };
          }
          writeLive(key, { economy: { at: Date.now(), data } });
          return true;
        })
        .catch(() => false),
    );
  }

  // Leaders: Wikidata (current holders = statements without an end date).
  if (stale(cache.leaders?.at, TTL.leaders) && entry.iso.length === 3 && !['CYN', 'SOL', 'KAS', 'ATC', 'IOA'].includes(key)) {
    const q = `SELECT ?hosLabel ?hogLabel ?hosRank ?hogRank ?hosStart ?hogStart WHERE { ?c wdt:P298 "${entry.iso === 'UNK' ? 'XKX' : entry.iso}" .
      OPTIONAL { ?c p:P35 ?a . ?a ps:P35 ?hos ; wikibase:rank ?hosRank . FILTER NOT EXISTS { ?a pq:P582 ?x } OPTIONAL { ?a pq:P580 ?hosStart } }
      OPTIONAL { ?c p:P6 ?b . ?b ps:P6 ?hog ; wikibase:rank ?hogRank . FILTER NOT EXISTS { ?b pq:P582 ?y } OPTIONAL { ?b pq:P580 ?hogStart } }
      SERVICE wikibase:label { bd:serviceParam wikibase:language "en". } }`;
    jobs.push(
      getJson<{ results: { bindings: Record<string, { value: string }>[] } }>(
        `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(q)}`,
        { headers: { Accept: 'application/sparql-results+json' } },
      )
        .then((j) => {
          // Same rule as the build: preferred rank first, then the latest start date.
          const pick = (role: 'hos' | 'hog') => {
            const scored = new Map<string, string>();
            for (const b of j.results.bindings) {
              const name = b[`${role}Label`]?.value;
              if (!name || /^Q\d+$/.test(name)) continue;
              const t = (b[`${role}Rank`]?.value.endsWith('PreferredRank') ? '1' : '0') + (b[`${role}Start`]?.value ?? '');
              if (!scored.has(name) || scored.get(name)! < t) scored.set(name, t);
            }
            if (!scored.size) return null;
            const best = [...scored.values()].sort().at(-1);
            return [...scored].filter(([, t]) => t === best).map(([n]) => n).join(', ');
          };
          const hos = pick('hos');
          const hog = pick('hog');
          if (!hos && !hog) return false;
          writeLive(key, { leaders: { at: Date.now(), hos, hog } });
          return true;
        })
        .catch(() => false),
    );
  }

  // History text: Wikipedia, monthly.
  if (entry.history?.title && stale(cache.history?.at, TTL.history)) {
    const url = `https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&origin=*&prop=extracts|info&inprop=url&explaintext=1&exsectionformat=plain&redirects=1&titles=${encodeURIComponent(entry.history.title)}`;
    jobs.push(
      getJson<{ query?: { pages?: { title: string; fullurl: string; extract?: string; missing?: boolean }[] } }>(url, undefined, 12000)
        .then((j) => {
          const page = j.query?.pages?.[0];
          if (!page?.extract || page.missing) return false;
          const paragraphs = shorten(page.extract, 450);
          if (!paragraphs.length) return false;
          writeLive(key, { history: { at: Date.now(), title: page.title, url: page.fullurl, paragraphs } });
          return true;
        })
        .catch(() => false),
    );
  }

  // Exchange rates are global; refresh once a day for everyone.
  jobs.push(refreshFx());

  const changed = (await Promise.all(jobs)).some(Boolean);
  if (!changed) return null;
  const snap = await loadSnapshot(key);
  return snap ? applyLive(structuredClone(snap), readLive(key)) : null;
}

/* ------------------------------ exchange rates ------------------------------ */

const FX_KEY = 'atlas:fx';
interface FxCache {
  at: number;
  date: string;
  rates: Record<string, number>;
}
function readFx(): FxCache | null {
  try {
    return JSON.parse(localStorage.getItem(FX_KEY) ?? 'null') as FxCache | null;
  } catch {
    return null;
  }
}

let fxInFlight: Promise<boolean> | null = null;
/** Frankfurter (ECB, ~30 currencies) first, fawazahmed0's currency-api for everything else. */
export function refreshFx(): Promise<boolean> {
  const cur = readFx();
  if (!stale(cur?.at, TTL.fx)) return Promise.resolve(false);
  fxInFlight ??= Promise.allSettled([
    getJson<{ date: string; rates: Record<string, number> }>('https://api.frankfurter.dev/v1/latest?from=ZAR'),
    getJson<{ date: string; zar: Record<string, number> }>('https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/zar.json'),
  ])
    .then(([ecb, other]) => {
      const rates: Record<string, number> = {};
      let date = '';
      if (other.status === 'fulfilled') {
        for (const [k, v] of Object.entries(other.value.zar)) rates[k.toUpperCase()] = v;
        date = other.value.date;
      }
      if (ecb.status === 'fulfilled') {
        Object.assign(rates, ecb.value.rates);
        date = ecb.value.date;
      }
      if (!date) return false;
      rates.ZAR = 1;
      try {
        localStorage.setItem(FX_KEY, JSON.stringify({ at: Date.now(), date, rates }));
      } catch {
        /* ignore */
      }
      const store = useAlmanacStore.getState();
      if (store.index) useAlmanacStore.setState({ index: { ...store.index, fx: { date, rates: { ...store.index.fx.rates, ...rates } } } });
      return true;
    })
    .finally(() => {
      fxInFlight = null;
    });
  return fxInFlight;
}

/* ------------------------------ helpers ------------------------------ */

/** First ~N words of an article: whole paragraphs, finishing on a sentence. Mirrors the build script. */
export function shorten(text: string, words: number): string[] {
  const paras = text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.split(' ').length > 12);
  const out: string[] = [];
  let count = 0;
  for (const p of paras) {
    const w = p.split(/\s+/).length;
    if (count + w <= words) {
      out.push(p);
      count += w;
      continue;
    }
    const sentences = p.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [];
    let partial = '';
    for (const s of sentences) {
      if (count + (partial + s).split(/\s+/).length > words) break;
      partial += s;
    }
    if (partial.split(/\s+/).length > 15) out.push(partial.trim());
    break;
  }
  return out;
}
