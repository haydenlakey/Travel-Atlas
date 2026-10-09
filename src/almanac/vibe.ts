import type { AtlasData, PersonKey, VibeDimension } from '../data/types';
import type { AlmanacIndex, AlmanacIndexRow } from './types';

export type Scores = Record<string, number | null>;

/** Editorial baseline for every dimension we have one for (custom dimensions have none). */
export function baselineScores(row: AlmanacIndexRow | undefined, index: AlmanacIndex | null): Scores {
  if (!row || !index) return {};
  return Object.fromEntries(index.vibeKeys.map((k, i) => [k, row.v[i] ?? null]));
}

/** One person's own ratings for a country. */
export function personScores(data: AtlasData, iso3: string, person: PersonKey): Scores {
  const out: Scores = {};
  for (const r of data.vibeRatings) if (r.iso3 === iso3 && r.person === person) out[r.dimension] = r.score;
  return out;
}

/** What we'd expect: our own ratings where we've given them, the baseline otherwise. */
export function effectiveScores(base: Scores, a: Scores, b: Scores, dims: VibeDimension[]): Scores {
  const out: Scores = {};
  for (const d of dims) {
    const ours = [a[d.id], b[d.id]].filter((v): v is number => v != null);
    out[d.id] = ours.length ? ours.reduce((s, v) => s + v, 0) / ours.length : (base[d.id] ?? null);
  }
  return out;
}

/** Weighted match 0..1 for one person's weights; null when nothing is scored or nothing matters. */
export function matchScore(scores: Scores, weights: Record<string, number>, dims: VibeDimension[]): number | null {
  let num = 0;
  let den = 0;
  for (const d of dims) {
    const s = scores[d.id];
    const w = weights[d.id] ?? 0;
    if (s == null || w <= 0) continue;
    num += w * s;
    den += w * 10;
  }
  return den ? num / den : null;
}

export interface Match {
  a: number | null;
  b: number | null;
  both: number | null;
}

export function matchFor(data: AtlasData, row: AlmanacIndexRow | undefined, index: AlmanacIndex | null): Match {
  const dims = data.settings.vibeDimensions;
  const iso3 = row?.k ?? '';
  const scores = effectiveScores(baselineScores(row, index), personScores(data, iso3, 'a'), personScores(data, iso3, 'b'), dims);
  const a = matchScore(scores, data.settings.vibeWeights.a, dims);
  const b = matchScore(scores, data.settings.vibeWeights.b, dims);
  const vals = [a, b].filter((v): v is number => v != null);
  return { a, b, both: vals.length ? vals.reduce((s, v) => s + v, 0) / vals.length : null };
}

export const pct = (v: number | null | undefined) => (v == null ? '—' : `${Math.round(v * 100)}%`);

/* ---- Sequential ramp for the globe's match mode: one hue (orange), dark = low, light = high,
   because the globe sits on a dark surface. ---- */
export const MATCH_RAMP = ['#4a2e1c', '#7a3f14', '#b45309', '#ea7a1f', '#fb9e4b', '#fed7aa'];

export function rampColour(t: number): string {
  const x = Math.max(0, Math.min(1, t)) * (MATCH_RAMP.length - 1);
  const i = Math.min(MATCH_RAMP.length - 2, Math.floor(x));
  const f = x - i;
  const a = hex(MATCH_RAMP[i]);
  const b = hex(MATCH_RAMP[i + 1]);
  return `rgb(${a.map((v, k) => Math.round(v + (b[k] - v) * f)).join(',')})`;
}
const hex = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));

/** Spread matches over the ramp using the observed range, so differences are visible. */
export function matchDomain(values: number[]): [number, number] {
  if (!values.length) return [0, 1];
  const sorted = [...values].sort((x, y) => x - y);
  const lo = sorted[Math.floor(sorted.length * 0.05)];
  const hi = sorted[Math.ceil(sorted.length * 0.95) - 1];
  return hi - lo < 0.05 ? [lo - 0.05, hi + 0.05] : [lo, hi];
}
