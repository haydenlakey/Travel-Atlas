import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useData } from '../store';
import { EmptyNote, Sheet } from '../components/Sheet';
import { wishlistPlaces } from '../lib/derived';
import { useTitle } from '../lib/hooks';
import { globeBus } from '../globe/bus';
import { useUi } from '../ui';
import { useMatches } from '../almanac/useMatch';
import { pct } from '../almanac/vibe';
import { Flag } from '../almanac/Flag';
import { useAlmanacIndex } from '../almanac/data';
import type { Place } from '../data/types';

const PRIORITY = { 3: 'Soon', 2: 'Someday', 1: 'One day, maybe' } as const;
type Sort = 'priority' | 'match' | 'name';

export function WishlistPage() {
  const data = useData();
  const navigate = useNavigate();
  const setDart = useUi((s) => s.setDart);
  const openAddPlace = useUi((s) => s.openAddPlace);
  const { matches } = useMatches();
  const { byKey } = useAlmanacIndex();
  const [sort, setSort] = useState<Sort>('priority');
  useTitle('Wishlist');

  const matchOf = (p: Place) => matches.get(p.iso3)?.both ?? -1;
  const wish = wishlistPlaces(data).sort((a, b) =>
    sort === 'match'
      ? matchOf(b) - matchOf(a)
      : sort === 'name'
        ? a.city.localeCompare(b.city)
        : (b.wishPriority ?? 1) - (a.wishPriority ?? 1) || matchOf(b) - matchOf(a),
  );

  const throwDart = () => {
    if (!wish.length) return;
    // Weighted towards the places we said "soon" about.
    const pool = wish.flatMap((p) => Array<Place>(p.wishPriority ?? 1).fill(p));
    const pick = pool[Math.floor(Math.random() * pool.length)];
    setDart(null);
    navigate('/');
    setTimeout(() => globeBus.emit({ type: 'spin', lat: pick.lat, lng: pick.lng, ms: 3400 }), 350);
    setTimeout(() => setDart(pick.id), 3900);
  };

  return (
    <Sheet head="Wishlist">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-5xl">Wishlist</h1>
          <p className="mt-1 text-muted">Places we want to go, and why.</p>
        </div>
        <span className="flex flex-wrap gap-2">
        <button type="button" onClick={() => openAddPlace({ status: 'wishlist' })} className="btn btn-ghost">
          + Add to wishlist
        </button>
        <button type="button" onClick={throwDart} disabled={!wish.length} className="btn bg-amber-400 font-semibold text-slate-950 hover:bg-amber-300 disabled:opacity-50">
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
            <circle cx="8" cy="8" r="6.5" />
            <circle cx="8" cy="8" r="3.5" />
            <circle cx="8" cy="8" r="0.8" fill="currentColor" />
          </svg>
          Throw a dart
        </button>
        </span>
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Sort wishlist">
        <span className="text-muted">Sort by</span>
        {(
          [
            ['priority', 'Priority'],
            ['match', 'Our vibe match'],
            ['name', 'A–Z'],
          ] as const
        ).map(([k, label]) => (
          <button key={k} type="button" aria-pressed={sort === k} onClick={() => setSort(k)} className={`chip ${sort === k ? '!bg-ink !text-white' : 'hover:bg-ink/10'}`}>
            {label}
          </button>
        ))}
      </div>

      {wish.length === 0 && (
        <div className="mt-6">
          <EmptyNote>Nowhere left to want to go? Impossible. Add somewhere.</EmptyNote>
        </div>
      )}
      <ul className="mt-5 grid gap-4 sm:grid-cols-2">
        {wish.map((p) => {
          const m = matches.get(p.iso3)?.both;
          return (
            <li key={p.id}>
              <Link to={`/city/${p.id}`} className="card group flex h-full flex-col px-5 py-4 transition hover:-translate-y-0.5 hover:shadow-lg">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-semibold leading-tight group-hover:underline">{p.city}</h2>
                    <p className="mt-0.5 flex items-center gap-1.5 text-sm text-muted">
                      <Flag code={byKey.get(p.iso3)?.f} width={16} /> {p.country}
                    </p>
                  </div>
                  <span className={`chip shrink-0 ${p.wishPriority === 3 ? '!bg-amber-100 !text-amber-900' : ''}`}>{PRIORITY[p.wishPriority ?? 1]}</span>
                </div>
                <p className="mt-3 flex-1 text-[15px] text-ink/80">{p.wishReason}</p>
                <div className="mt-4">
                  <div className="flex justify-between text-xs text-muted">
                    <span>Our vibe match</span>
                    <span className="tabular font-semibold text-ink">{pct(m)}</span>
                  </div>
                  <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-line">
                    <div className="h-full rounded-full bg-orange-500" style={{ width: `${Math.max(0, (m ?? 0) * 100)}%` }} />
                  </div>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
