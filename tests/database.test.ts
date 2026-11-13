import { beforeAll, afterAll, describe, it, expect } from 'vitest';
import { PGlite } from '@electric-sql/pglite';
import { readFileSync } from 'node:fs';
import { seededData } from '../src/data/seed';
let db: PGlite;
const editor = '11111111-1111-4111-8111-111111111111';
async function role(name: string, email = '') {
  await db.exec(
    `reset role; select set_config('test.uid', '${email ? editor : ''}', false); select set_config('test.email', '${email}', false); set role ${name};`,
  );
}
async function save(data: unknown, rev: number) {
  return db.query<{ revision: number }>('select public.save_atlas($1::jsonb,$2) as revision', [JSON.stringify(data), rev]);
}
async function read() {
  const r = await db.query<{ snapshot: { revision: number; data: ReturnType<typeof seededData> } | null }>(
    'select public.read_atlas() as snapshot',
  );
  return r.rows[0].snapshot;
}
beforeAll(async () => {
  db = new PGlite();
  await db.exec(readFileSync(new URL('./db-bootstrap.sql', import.meta.url), 'utf8'));
  await db.exec(readFileSync(new URL('../supabase/migrations/0001_init.sql', import.meta.url), 'utf8'));
  await db.exec("insert into public.editors values ('hayden@example.com','a'),('suzelle@example.com','b')");
}, 30000);
afterAll(async () => await db.close());
describe('Postgres migration and permission boundaries', () => {
  it('starts private and denies anonymous and unlisted saves', async () => {
    await role('anon');
    expect(await read()).toBeNull();
    await expect(save(seededData(), 0)).rejects.toThrow();
    await role('authenticated', 'stranger@example.com');
    expect((await db.query<{ allowed: boolean }>('select public.is_editor() as allowed')).rows[0].allowed).toBe(false);
    await expect(save(seededData(), 0)).rejects.toThrow('Only allowed editors');
  });
  it('saves and reads all linked records as one editor transaction', async () => {
    await role('authenticated', 'hayden@example.com');
    expect((await save(seededData(), 0)).rows[0].revision).toBe(1);
    const snapshot = await read();
    expect(snapshot!.data.places).toHaveLength(10);
    expect(snapshot!.data.tripStops).toHaveLength(seededData().tripStops.length);
    expect(snapshot!.data.trips[0].startDate).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    await expect(db.exec('update public.settings set is_public=true')).rejects.toThrow();
  });
  it('rejects stale saves without changing data', async () => {
    const d = seededData();
    d.settings.title = 'A stale overwrite';
    await expect(save(d, 0)).rejects.toThrow('shared atlas changed');
    expect((await read())!.data.settings.title).not.toBe(d.settings.title);
  });
  it('rolls back the entire snapshot on a broken reference', async () => {
    const d = seededData();
    d.visits[0].placeId = 'missing';
    await expect(save(d, 1)).rejects.toThrow();
    expect((await read())!.revision).toBe(1);
    expect((await read())!.data.places).toHaveLength(10);
  });
  it('public viewing grants read but never writes or allowlist access', async () => {
    const d = seededData();
    d.settings.isPublic = true;
    await save(d, 1);
    await role('anon');
    expect((await read())!.data.photos.length).toBeGreaterThan(0);
    await expect(db.exec('select * from public.editors')).rejects.toThrow();
    await expect(save(d, 2)).rejects.toThrow();
    await expect(db.exec("insert into storage.objects values ('no','photos','atlas/no/full.jpg')")).rejects.toThrow();
  });
  it('storage follows editor and private/public access rules', async () => {
    await role('authenticated', 'hayden@example.com');
    await db.exec("insert into storage.objects values ('yes','photos','atlas/example/full.jpg')");
    await expect(db.exec("insert into storage.objects values ('bad','photos','outside/example.jpg')")).rejects.toThrow();
    await role('anon');
    expect((await db.query('select * from storage.objects')).rows).toHaveLength(1);
    await role('authenticated', 'suzelle@example.com');
    const d = seededData();
    d.settings.isPublic = false;
    await save(d, 2);
    await role('anon');
    expect(await read()).toBeNull();
    expect((await db.query('select * from storage.objects')).rows).toHaveLength(0);
    await role('authenticated', 'stranger@example.com');
    expect((await db.query('select * from public.places')).rows).toHaveLength(0);
    await expect(
      db.exec("delete from storage.objects where id='yes' returning *").then((r) => {
        if (r[0].rows.length === 0) throw new Error('not allowed');
      }),
    ).rejects.toThrow();
  });
});
