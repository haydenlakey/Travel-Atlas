import type { AtlasData, TableName } from './types';
import { RATING_CATEGORIES, SPOT_KINDS } from './types';
import { seededData } from './seed';
import { migrate } from './repo';
import { compressPhoto, photoBlob, storePhotoBlob } from '../lib/photoStorage';

type Obj = Record<string, unknown>;
const object = (v: unknown): Obj => {
  if (!v || typeof v !== 'object' || Array.isArray(v)) throw new Error('Expected an object.');
  return v as Obj;
};
const text = (v: unknown, max = 20000): v is string => typeof v === 'string' && v.length <= max;
const num = (v: unknown, a: number, b: number) => typeof v === 'number' && Number.isFinite(v) && v >= a && v <= b;
const date = (v: unknown) =>
  typeof v === 'string' &&
  /^\d{4}-\d{2}-\d{2}$/.test(v) &&
  !Number.isNaN(Date.parse(v)) &&
  new Date(v + 'T12:00:00Z').toISOString().slice(0, 10) === v;
const id = (v: unknown) => typeof v === 'string' && /^[\w:-]{1,150}$/.test(v);
const person = (v: unknown) => v === 'a' || v === 'b';
const string = (v: unknown) => text(v);
const enumOf = (values: readonly unknown[]) => (v: unknown) => values.includes(v);
type Check = (v: unknown) => boolean;
const schemas: Record<TableName, Record<string, Check>> = {
  places: {
    id,
    iso3: (v) => text(v, 8),
    country: string,
    city: string,
    region: string,
    lat: (v) => num(v, -90, 90),
    lng: (v) => num(v, -180, 180),
    status: enumOf(['visited', 'wishlist']),
    wishReason: string,
    wishPriority: (v) => num(v, 1, 3) && Number.isInteger(v),
    createdAt: (v) => text(v, 40) && !Number.isNaN(Date.parse(v)),
  },
  trips: {
    id,
    name: string,
    startDate: date,
    endDate: date,
    summary: string,
    highlights: (v) => Array.isArray(v) && v.length <= 1000 && v.every((x) => text(x)),
  },
  tripStops: { id, tripId: id, placeId: id, position: (v) => num(v, 0, 100000) && Number.isInteger(v) },
  tripDays: { id, tripId: id, date, placeId: id, summary: string },
  visits: { id, placeId: id, tripId: id, startDate: date, endDate: date },
  reviews: { id, placeId: id, person, notes: string, review: string },
  ratings: { id, placeId: id, person, category: enumOf(RATING_CATEGORIES), score: (v) => num(v, 1, 5) && Number.isInteger(v) },
  spots: {
    id,
    placeId: id,
    name: string,
    kind: enumOf(SPOT_KINDS),
    lat: (v) => num(v, -90, 90),
    lng: (v) => num(v, -180, 180),
    note: string,
    person,
  },
  photos: {
    id,
    placeId: id,
    path: (v) => photoPath(v),
    thumbPath: (v) => photoPath(v),
    caption: string,
    bytes: (v) => num(v, 0, 100000000),
    width: (v) => num(v, 1, 100000),
    height: (v) => num(v, 1, 100000),
    takenAt: date,
  },
  achievements: { id, unlockedAt: (v) => text(v, 40) && !Number.isNaN(Date.parse(v)) },
  vibeRatings: { id, iso3: (v) => text(v, 8), person, dimension: id, score: (v) => num(v, 0, 10) },
};
const optional = new Set(['region', 'wishReason', 'wishPriority', 'thumbPath', 'takenAt']);
const isOptional = (table: TableName, field: string) =>
  optional.has(field) ||
  (field === 'person' && table === 'spots') ||
  (field === 'placeId' && table === 'tripDays') ||
  (field === 'tripId' && table === 'visits');
function photoPath(v: unknown) {
  return (
    typeof v === 'string' &&
    (v.startsWith('idb:') ||
      /^atlas\/[\w-]+\/(full|thumb)\.jpg$/.test(v) ||
      /^data:image\/(jpeg|png|webp|gif|avif|svg\+xml)[;,]/.test(v)) &&
    v.length < 2_000_000
  );
}
export function validateAtlas(input: unknown): AtlasData {
  const raw = object(input),
    settings = object(raw.settings),
    base = seededData().settings;
  for (const k of ['title', 'motto']) if (!text(settings[k], 500)) throw new Error(`Invalid settings.${k}`);
  if (settings.id !== 'atlas' || typeof settings.isPublic !== 'boolean' || typeof settings.hasSeed !== 'boolean')
    throw new Error('Invalid atlas settings.');
  if (!Array.isArray(settings.people) || settings.people.length !== 2) throw new Error('Two people are required.');
  settings.people.forEach((v, i) => {
    const p = object(v);
    if (
      p.key !== ['a', 'b'][i] ||
      !text(p.name, 100) ||
      !/^#[a-f\d]{6}$/i.test(String(p.ink)) ||
      !['caveat', 'kalam', 'pencil'].includes(String(p.hand))
    )
      throw new Error('Invalid person settings.');
  });
  const home = object(settings.home);
  if (!text(home.name, 200) || !text(home.iso3, 8) || !num(home.lat, -90, 90) || !num(home.lng, -180, 180))
    throw new Error('Invalid home base.');
  const dims = settings.vibeDimensions;
  if (!Array.isArray(dims) || dims.length > 100) throw new Error('Invalid vibe dimensions.');
  const seenDims = new Set<string>();
  for (const v of dims) {
    const d = object(v);
    if (!id(d.id) || seenDims.has(d.id as string) || !text(d.label, 100) || typeof d.builtIn !== 'boolean')
      throw new Error('Invalid vibe dimension.');
    seenDims.add(d.id as string);
  }
  const weights = object(settings.vibeWeights);
  for (const who of ['a', 'b']) {
    const w = object(weights[who]);
    for (const value of Object.values(w)) if (!num(value, 0, 5)) throw new Error('Invalid vibe weight.');
  }
  const data = migrate({ settings: { ...base, ...settings } as AtlasData['settings'] });
  for (const table of Object.keys(schemas) as TableName[]) {
    const rows = raw[table] ?? (table === 'vibeRatings' ? [] : undefined);
    if (!Array.isArray(rows) || rows.length > 100000) throw new Error(`Invalid or missing ${table}.`);
    const seen = new Set<string>();
    (data[table] as unknown as Obj[]) = rows.map((v) => {
      const r = object(v),
        clean: Obj = {};
      for (const [field, check] of Object.entries(schemas[table])) {
        if (r[field] == null && isOptional(table, field)) continue;
        if (!check(r[field])) throw new Error(`Invalid ${table}.${field}.`);
        clean[field] = r[field];
      }
      if (seen.has(clean.id as string)) throw new Error(`Duplicate ${table} ID.`);
      seen.add(clean.id as string);
      if (clean.startDate && String(clean.endDate) < String(clean.startDate)) throw new Error('End dates must follow start dates.');
      return clean;
    });
  }
  const places = new Set(data.places.map((p) => p.id)),
    trips = new Set(data.trips.map((t) => t.id));
  for (const table of Object.keys(schemas) as TableName[])
    for (const row of data[table] as unknown as Obj[]) {
      if (row.placeId && !places.has(row.placeId as string)) throw new Error(`${table} references a missing place.`);
      if (row.tripId && !trips.has(row.tripId as string)) throw new Error(`${table} references a missing trip.`);
    }
  const unique = (rows: unknown[], keys: string[]) => {
    const seen = new Set();
    for (const v of rows) {
      const r = v as Obj,
        k = keys.map((k) => r[k]).join('|');
      if (seen.has(k)) throw new Error('Duplicate linked records.');
      seen.add(k);
    }
  };
  unique(data.reviews, ['placeId', 'person']);
  unique(data.ratings, ['placeId', 'person', 'category']);
  unique(data.vibeRatings, ['iso3', 'person', 'dimension']);
  unique(data.tripStops, ['tripId', 'placeId']);
  unique(data.tripStops, ['tripId', 'position']);
  return data;
}
export function downloadJson(value: unknown, filename: string) {
  const url = URL.createObjectURL(new Blob([JSON.stringify(value, null, 2)], { type: 'application/json' }));
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
const dataUrl = (blob: Blob) =>
  new Promise<string>((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result));
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
export async function exportBackup(data: AtlasData) {
  const copy = structuredClone(data);
  let encodedBytes = 0;
  for (const p of copy.photos) {
    p.path = await dataUrl(await photoBlob(p.path));
    if (p.thumbPath) p.thumbPath = await dataUrl(await photoBlob(p.thumbPath));
    encodedBytes += p.path.length + (p.thumbPath?.length ?? 0);
    if (encodedBytes > 90 * 1024 * 1024)
      throw new Error(
        'This atlas is too large for the 100 MB JSON restore limit. Export records separately and retain your original photos.',
      );
  }
  return { format: 'our-atlas', version: 1, exportedAt: new Date().toISOString(), data: copy };
}
export function parseBackup(raw: unknown) {
  const value = object(raw);
  if (value.format && (value.format !== 'our-atlas' || value.version !== 1)) throw new Error('Unsupported backup version.');
  const data = validateAtlas(value.data ?? value);
  for (const p of data.photos)
    if (!p.path.startsWith('data:') || (p.thumbPath && !p.thumbPath.startsWith('data:')))
      throw new Error('This backup is missing photo files. Export a full backup from the original atlas.');
  return data;
}
export async function materializeBackup(data: AtlasData) {
  const copy = structuredClone(data);
  for (const p of copy.photos) {
    // Seed illustrations are self-contained SVGs; real images are sanitized JPEGs.
    if (p.path.startsWith('data:image/svg+xml')) continue;
    const blob = await photoBlob(p.path),
      image = await compressPhoto(blob),
      mediaId = crypto.randomUUID();
    p.path = await storePhotoBlob(mediaId, 'full', image.full);
    p.thumbPath = await storePhotoBlob(mediaId, 'thumb', image.thumb);
    p.bytes = image.full.size + image.thumb.size;
    p.width = image.width;
    p.height = image.height;
  }
  return copy;
}
