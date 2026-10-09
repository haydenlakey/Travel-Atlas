export function roman(n: number): string {
  if (n <= 0) return '—';
  const map: [number, string][] = [
    [1000, 'M'],
    [900, 'CM'],
    [500, 'D'],
    [400, 'CD'],
    [100, 'C'],
    [90, 'XC'],
    [50, 'L'],
    [40, 'XL'],
    [10, 'X'],
    [9, 'IX'],
    [5, 'V'],
    [4, 'IV'],
    [1, 'I'],
  ];
  let out = '';
  for (const [v, s] of map) while (n >= v) ((out += s), (n -= v));
  return out;
}

const parse = (iso: string) => new Date(iso + 'T12:00:00');

export function fmtDate(iso?: string, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return '';
  return parse(iso).toLocaleDateString('en-GB', opts);
}

export function fmtRange(a?: string, b?: string) {
  if (!a) return '';
  if (!b || a === b) return fmtDate(a);
  const da = parse(a);
  const db = parse(b);
  if (da.getFullYear() === db.getFullYear()) {
    if (da.getMonth() === db.getMonth())
      return `${da.getDate()}–${fmtDate(b)}`;
    return `${fmtDate(a, { day: 'numeric', month: 'short' })} – ${fmtDate(b)}`;
  }
  return `${fmtDate(a)} – ${fmtDate(b)}`;
}

export function daysBetween(a: string, b: string) {
  return Math.round((parse(b).getTime() - parse(a).getTime()) / 86400000);
}

export function year(iso?: string) {
  return iso ? parse(iso).getFullYear() : undefined;
}

/** 38.7223 → 38°43′N, the way an engraver would letter it. */
export function dms(value: number, axis: 'lat' | 'lng') {
  const hemi = axis === 'lat' ? (value >= 0 ? 'N' : 'S') : value >= 0 ? 'E' : 'W';
  const abs = Math.abs(value);
  const deg = Math.floor(abs);
  const min = Math.round((abs - deg) * 60);
  return min === 60 ? `${deg + 1}°00′${hemi}` : `${deg}°${String(min).padStart(2, '0')}′${hemi}`;
}

export const fmtKm = (km: number) => `${Math.round(km).toLocaleString('en-GB')} km`;

export function plural(n: number, one: string, many = one + 's') {
  return `${n} ${n === 1 ? one : many}`;
}

/** 10_400_000 → "10.4 M", 52_000 → "52 k". */
export function fmtCompact(n: number) {
  const a = Math.abs(n);
  if (a >= 1e12) return `${(n / 1e12).toFixed(a >= 1e13 ? 0 : 1)} tn`;
  if (a >= 1e9) return `${(n / 1e9).toFixed(a >= 1e10 ? 0 : 1)} bn`;
  if (a >= 1e6) return `${(n / 1e6).toFixed(a >= 1e7 ? 0 : 1)} M`;
  if (a >= 1e3) return `${Math.round(n / 1e3)} k`;
  return String(Math.round(n));
}

export const fmtNum = (n: number, digits = 0) => n.toLocaleString('en-GB', { maximumFractionDigits: digits });
