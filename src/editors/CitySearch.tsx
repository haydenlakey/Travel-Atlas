import { useEffect, useId, useState } from 'react';
import { searchCities, type CityHit } from '../lib/search';
import { Flag } from '../almanac/Flag';
import { useAlmanacIndex } from '../almanac/data';
import { fmtCompact } from '../lib/format';

/** Type-ahead city search (Open-Meteo allows autocomplete; we still debounce). */
export function CitySearch({ onPick, autoFocus = true, placeholder = 'Search for a city or town…' }: { onPick: (c: CityHit) => void; autoFocus?: boolean; placeholder?: string }) {
  const [q, setQ] = useState('');
  const [hits, setHits] = useState<CityHit[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState(0);
  const listId = useId();
  const { byKey } = useAlmanacIndex();

  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) {
      setHits([]);
      return;
    }
    const ctl = new AbortController();
    const t = window.setTimeout(() => {
      setBusy(true);
      setError(null);
      searchCities(query, ctl.signal)
        .then((h) => {
          setHits(h);
          setActive(0);
        })
        .catch((e) => {
          if (e.name !== 'AbortError') setError(navigator.onLine ? 'Search is unavailable right now.' : 'You’re offline; search needs a connection.');
        })
        .finally(() => setBusy(false));
    }, 280);
    return () => {
      window.clearTimeout(t);
      ctl.abort();
    };
  }, [q]);

  const pick = (c: CityHit) => {
    onPick(c);
    setQ('');
    setHits([]);
  };

  return (
    <div className="relative">
      <input
        type="search"
        role="combobox"
        aria-expanded={hits.length > 0}
        aria-controls={listId}
        aria-activedescendant={hits[active] ? `${listId}-${active}` : undefined}
        aria-autocomplete="list"
        aria-label="Search for a city or town"
        autoFocus={autoFocus}
        data-autofocus
        value={q}
        placeholder={placeholder}
        onChange={(e) => setQ(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') (e.preventDefault(), setActive((a) => Math.min(hits.length - 1, a + 1)));
          if (e.key === 'ArrowUp') (e.preventDefault(), setActive((a) => Math.max(0, a - 1)));
          if (e.key === 'Enter' && hits[active]) (e.preventDefault(), pick(hits[active]));
        }}
        className="w-full rounded-xl border border-line bg-white px-3.5 py-3 text-base focus:border-teal-600 focus:outline-none focus:ring-2 focus:ring-teal-600/20"
      />
      {busy && <span className="absolute right-3 top-3.5 h-4 w-4 animate-spin rounded-full border-2 border-teal-600 border-t-transparent" aria-label="Searching" />}
      {error && <p className="mt-2 text-sm text-rose-700">{error}</p>}
      {hits.length > 0 && (
        <ul id={listId} role="listbox" className="mt-2 max-h-72 overflow-y-auto rounded-xl border border-line bg-white p-1 shadow-lg">
          {hits.map((h, i) => (
            <li
              key={h.id}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={i === active}
              onMouseEnter={() => setActive(i)}
              onClick={() => pick(h)}
              className={`flex cursor-pointer items-center gap-3 rounded-lg px-3 py-2 ${i === active ? 'bg-teal-50' : ''}`}
            >
              <Flag code={byKey.get(h.iso3)?.f} width={22} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{h.name}</span>
                <span className="block truncate text-xs text-muted">{[h.region, h.country].filter(Boolean).join(', ')}</span>
              </span>
              {h.population ? <span className="tabular text-xs text-faint">{fmtCompact(h.population)}</span> : null}
            </li>
          ))}
        </ul>
      )}
      {q.trim().length >= 2 && !busy && !error && hits.length === 0 && <p className="mt-2 text-sm text-muted">No towns or cities by that name.</p>}
      <p className="mt-2 text-[11px] text-faint">City search by Open-Meteo (GeoNames data, CC BY 4.0)</p>
    </div>
  );
}
