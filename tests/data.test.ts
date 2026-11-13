import { beforeEach, describe, expect, it, vi } from 'vitest';
import { seededData } from '../src/data/seed';
import { parseBackup, validateAtlas } from '../src/data/backup';
import { atlasStats, passportStamps, achievements } from '../src/lib/stats';
import { useAtlas } from '../src/store';
import { addPlace, addStop, deletePlace, deleteTrip } from '../src/data/actions';
import { migrate } from '../src/data/repo';
export function memoryStorage() {
  const data = new Map<string, string>();
  return {
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => {
      data.set(k, v);
    },
    removeItem: (k: string) => {
      data.delete(k);
    },
    clear: () => data.clear(),
  };
}
beforeEach(() => vi.stubGlobal('localStorage', memoryStorage()));
describe('Backup safety', () => {
  it('round trips all seeded tables and self-contained photos', () => {
    const d = seededData();
    expect(parseBackup({ format: 'our-atlas', version: 1, data: d })).toEqual(d);
  });
  it.each([
    (d: ReturnType<typeof seededData>) => {
      d.ratings[0].score = 9;
    },
    (d: ReturnType<typeof seededData>) => {
      d.visits[0].placeId = 'not-there';
    },
    (d: ReturnType<typeof seededData>) => {
      d.trips[0].endDate = '2000-01-01';
    },
    (d: ReturnType<typeof seededData>) => {
      d.places.push(d.places[0]);
    },
    (d: ReturnType<typeof seededData>) => {
      d.settings.people[0].ink = 'javascript:bad';
    },
    (d: ReturnType<typeof seededData>) => {
      d.trips[0].startDate = '2026-02-30';
    },
    (d: ReturnType<typeof seededData>) => {
      d.reviews.push({ ...d.reviews[0], id: 'another' });
    },
  ])('rejects corrupt data before any records are replaced', (bad) => {
    const d = seededData();
    bad(d);
    expect(() => validateAtlas(d)).toThrow();
  });
  it('rejects external or missing media in portable imports', () => {
    const d = seededData();
    d.photos[0].path = 'https://evil.example/photo';
    expect(() => parseBackup(d)).toThrow();
    d.photos[0].path = 'idb:missing';
    expect(() => parseBackup(d)).toThrow('missing photo');
  });
  it('does not mutate default settings during migration', () => {
    const d = seededData(),
      before = structuredClone(d);
    migrate(d).settings.vibeWeights.a.food = 0;
    expect(d).toEqual(before);
  });
});
describe('Local editing and cascades', () => {
  beforeEach(async () => {
    await useAtlas.getState().init();
  });
  it('deduplicates cities and keeps places when a trip is removed', () => {
    const state = useAtlas.getState();
    const trip = state.data.trips[0];
    const p = state.data.places.find((p) => p.status === 'visited')!;
    expect(addPlace(p).id).toBe(p.id);
    addStop(trip.id, p.id);
    deleteTrip(trip.id);
    expect(useAtlas.getState().data.places.some((x) => x.id === p.id)).toBe(true);
    expect(useAtlas.getState().data.visits.every((v) => v.tripId !== trip.id)).toBe(true);
    expect(() => validateAtlas(useAtlas.getState().data)).not.toThrow();
  });
  it('deletes linked records and leaves day text unlinked', () => {
    const p = useAtlas.getState().data.places[0];
    deletePlace(p.id);
    const d = useAtlas.getState().data;
    expect(d.photos.some((x) => x.placeId === p.id)).toBe(false);
    expect(d.tripDays.every((x) => x.placeId !== p.id)).toBe(true);
    expect(() => validateAtlas(d)).not.toThrow();
  });
  it('shows quota errors instead of reporting a successful save', async () => {
    vi.stubGlobal('localStorage', {
      ...memoryStorage(),
      setItem: () => {
        throw new Error('Quota exceeded');
      },
    });
    useAtlas.getState().updateSettings({ title: 'Still in memory' });
    await Promise.resolve();
    await Promise.resolve();
    expect(useAtlas.getState().saveState).toBe('error');
    expect(useAtlas.getState().data.settings.title).toBe('Still in memory');
  });
});
describe('Travel derivations', () => {
  it('calculates route distance, stamps and achievements from records', () => {
    const d = seededData(),
      s = atlasStats(d);
    expect(s.places.length).toBe(6);
    expect(s.distance).toBeGreaterThan(20000);
    expect(s.continents.size).toBe(2);
    expect(passportStamps(d)).toHaveLength(3);
    expect(achievements(d).find((a) => a.id === 'equator')!.unlocked).toBe(false);
  });
});
