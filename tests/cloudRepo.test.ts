import { beforeEach, afterEach, expect, it, vi } from 'vitest';
import { seededData } from '../src/data/seed';
const { rpc } = vi.hoisted(() => ({ rpc: vi.fn() }));
vi.mock('../src/data/cloud', () => ({ cloudClient: () => ({ rpc }), cloudCachePrefix: () => 'test-cloud:' }));
import { SupabaseRepo } from '../src/data/cloudRepo';
beforeEach(() => {
  const cache = new Map<string, string>();
  vi.stubGlobal('localStorage', {
    getItem: (k: string) => cache.get(k) ?? null,
    setItem: (k: string, v: string) => cache.set(k, v),
    removeItem: (k: string) => cache.delete(k),
  });
  vi.useFakeTimers();
  rpc.mockReset();
});
afterEach(() => vi.useRealTimers());
it('batches keystrokes, sends the latest snapshot and advances the revision', async () => {
  rpc.mockResolvedValueOnce({ data: { revision: 2, data: seededData() }, error: null });
  const report = vi.fn(),
    repo = new SupabaseRepo('user', report);
  await repo.load();
  const d = seededData();
  d.settings.title = 'First';
  await repo.commit({ kind: 'replace' }, d);
  d.settings.title = 'Last';
  await repo.commit({ kind: 'replace' }, d);
  rpc.mockResolvedValueOnce({ data: 3, error: null });
  await repo.flush();
  expect(rpc).toHaveBeenCalledTimes(2);
  expect(rpc.mock.calls[1][1].snapshot.settings.title).toBe('Last');
  expect(repo.revision).toBe(3);
  expect(report).toHaveBeenLastCalledWith('saved');
});
it('preserves failed edits across reload and never silently overwrites newer cloud data', async () => {
  rpc.mockResolvedValueOnce({ data: { revision: 4, data: seededData() }, error: null });
  const report = vi.fn(),
    repo = new SupabaseRepo('user', report);
  await repo.load();
  const d = seededData();
  d.settings.title = 'Unsynced memory';
  await repo.commit({ kind: 'replace' }, d);
  rpc.mockResolvedValueOnce({ data: null, error: { message: 'shared atlas changed' } });
  await expect(repo.flush()).rejects.toBeTruthy();
  expect(report).toHaveBeenLastCalledWith('error', expect.stringContaining('Not synced'));
  const restored = new SupabaseRepo('user', report);
  expect((await restored.load()).settings.title).toBe('Unsynced memory');
  expect(restored.revision).toBe(4);
  expect(rpc).toHaveBeenCalledTimes(2);
});
it('serializes edits arriving during an in-flight save', async () => {
  rpc.mockResolvedValueOnce({ data: { revision: 1, data: seededData() }, error: null });
  const repo = new SupabaseRepo('user', () => {});
  await repo.load();
  let finish: (v: unknown) => void = () => {};
  rpc.mockImplementationOnce(
    () =>
      new Promise((resolve) => {
        finish = resolve;
      }),
  );
  const d = seededData();
  await repo.commit({ kind: 'replace' }, d);
  const pending = repo.flush();
  d.settings.title = 'Edited while sending';
  await repo.commit({ kind: 'replace' }, d);
  rpc.mockResolvedValueOnce({ data: 3, error: null });
  finish({ data: 2, error: null });
  await pending;
  expect(rpc.mock.calls[2][1].expected_revision).toBe(2);
  expect(rpc.mock.calls[2][1].snapshot.settings.title).toBe('Edited while sending');
  expect(repo.revision).toBe(3);
});
it('uses a signed-in clean cache read-only on network failure but never on access denial', async () => {
  rpc.mockResolvedValueOnce({ data: { revision: 8, data: seededData() }, error: null });
  const report = vi.fn(),
    repo = new SupabaseRepo('user', report);
  await repo.load();
  rpc.mockResolvedValueOnce({ data: null, error: { message: 'TypeError: Failed to fetch' } });
  const offline = new SupabaseRepo('user', report);
  expect((await offline.load()).places.length).toBe(10);
  expect(offline.offline).toBe(true);
  rpc.mockResolvedValueOnce({ data: null, error: { message: 'permission denied' } });
  await expect(new SupabaseRepo('user', report).load()).rejects.toBeTruthy();
});
