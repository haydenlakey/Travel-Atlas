import { useLayoutEffect, useRef, useState } from 'react';
import { useData } from '../store';
import { useAlmanacIndex } from '../almanac/data';
import { useMatches } from '../almanac/useMatch';
import { baselineScores, pct } from '../almanac/vibe';
import { Flag } from '../almanac/Flag';
import { VibeIcon } from '../almanac/VibeIcon';
import { countryName } from '../data/countries';
import { fmtCompact } from '../lib/format';
import { countryStatus, STATUS_LABEL } from '../lib/derived';

/**
 * The hover card for a country. Reads only bundled/in-memory data (the almanac index and our
 * own records), so it appears instantly. On touch screens it is "pinned": tap again to open.
 */
export function CountryCard({
  iso3,
  x,
  y,
  pinned,
  onOpen,
  onClose,
}: {
  iso3: string;
  x: number;
  y: number;
  pinned: boolean;
  onOpen: () => void;
  onClose: () => void;
}) {
  const data = useData();
  const { index, byKey } = useAlmanacIndex();
  const { matches } = useMatches();
  const row = byKey.get(iso3);
  const status = countryStatus(data, iso3);
  const match = matches.get(iso3);
  const base = baselineScores(row, index);
  const dims = data.settings.vibeDimensions.filter((d) => base[d.id] != null);

  // Keep the card on screen.
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ left: x + 16, top: y + 16 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const w = el.offsetWidth;
    const h = el.offsetHeight;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (pinned && vw < 640) setPos({ left: (vw - w) / 2, top: vh - h - 84 }); // bottom sheet on phones
    else setPos({ left: Math.min(Math.max(8, x + 18), vw - w - 8), top: y + h + 24 > vh ? Math.max(8, y - h - 14) : y + 18 });
  }, [x, y, pinned, iso3, row]);

  return (
    <div
      ref={ref}
      role={pinned ? 'dialog' : 'tooltip'}
      aria-label={`${row?.n ?? countryName(iso3)} summary`}
      className={`glass fixed z-40 w-[18.5rem] rounded-2xl p-3.5 text-slate-100 shadow-2xl ${pinned ? '' : 'pointer-events-none'}`}
      style={pos}
    >
      <div className="flex items-center gap-2.5">
        <Flag code={row?.f} width={30} />
        <div className="min-w-0 flex-1">
          <div className="truncate text-[15px] font-semibold leading-tight">{row?.n ?? countryName(iso3)}</div>
          <div className="truncate text-xs text-slate-400">{row?.r ?? ''}</div>
        </div>
        <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${STATUS_STYLE[status]}`}>{STATUS_LABEL[status]}</span>
      </div>

      {row ? (
        <>
          <dl className="mt-3 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
            <dt className="text-slate-400">Capital</dt>
            <dd className="truncate text-right">{row.c ?? '—'}</dd>
            <dt className="text-slate-400">Population</dt>
            <dd className="tabular text-right">{row.p ? fmtCompact(row.p) : '—'}</dd>
            <dt className="text-slate-400">Our vibe match</dt>
            <dd className="tabular text-right font-semibold text-orange-200">{pct(match?.both)}</dd>
          </dl>
          {dims.length > 0 && (
            <ul className="mt-3 grid grid-cols-5 gap-1.5" aria-label="Vibe scores out of 10 (editorial estimates)">
              {dims.map((d) => (
                <li key={d.id} className="flex flex-col items-center gap-1" title={`${d.label}: ${base[d.id]?.toFixed(1)} / 10`}>
                  <VibeIcon id={d.id} size={14} className="text-slate-300" />
                  <span className="h-1.5 w-full overflow-hidden rounded-full bg-white/10">
                    <span className="block h-full rounded-full bg-slate-200" style={{ width: `${(base[d.id]! / 10) * 100}%` }} />
                  </span>
                  <span className="sr-only">
                    {d.label} {base[d.id]?.toFixed(1)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <p className="mt-3 text-xs text-slate-400">{index ? 'No almanac entry for this place.' : 'Loading the almanac…'}</p>
      )}

      {pinned ? (
        <div className="mt-3 flex gap-2">
          <button type="button" onClick={onOpen} className="btn flex-1 justify-center bg-teal-400 text-slate-950 hover:bg-teal-300">
            Open almanac
          </button>
          <button type="button" onClick={onClose} className="btn btn-glass" aria-label="Close">
            ✕
          </button>
        </div>
      ) : (
        <p className="mt-2.5 text-[11px] text-slate-400">Click for the full almanac</p>
      )}
    </div>
  );
}

const STATUS_STYLE = {
  visited: 'bg-teal-400/20 text-teal-200',
  wishlist: 'bg-amber-400/20 text-amber-200',
  home: 'bg-violet-400/25 text-violet-200',
  unexplored: 'bg-white/10 text-slate-300',
} as const;
