import { Timeline } from './Timeline';
import { Link } from 'react-router-dom';
import { AnimatePresence, motion } from 'framer-motion';
import { useUi } from '../ui';
import { useData } from '../store';
import { globeBus } from '../globe/bus';
import { placeById, tripsSorted, visitedCountries, visitedPlaces } from '../lib/derived';
import { plural } from '../lib/format';
import { MATCH_RAMP, pct } from '../almanac/vibe';
import { useMatchDomain } from '../almanac/useMatch';

/** Everything that floats over the globe. Kept to the edges so the globe is never covered. */
export function HomeOverlay() {
  const data = useData();
  const { settings } = data;
  const until = useUi(s => s.until);
  const countries = visitedCountries(data, until ?? undefined).size;
  const shownIds = until ? new Set(data.visits.filter(v => v.startDate <= until).map(v => v.placeId)) : null;
  const cities = visitedPlaces(data).filter(p => !shownIds || shownIds.has(p.id)).length;
  const trips = tripsSorted(data).filter(t => !until || t.startDate <= until);
  const mode = useUi((s) => s.globeMode);
  const setMode = useUi((s) => s.setGlobeMode);
  const dartId = useUi((s) => s.dart);
  const setDart = useUi((s) => s.setDart);
  const dart = placeById(data, dartId ?? undefined);
  const domain = useMatchDomain();

  return (
    <div className="pointer-events-none fixed inset-0 z-10 print:hidden">
      <h1 className="sr-only">
        {settings.title}: everywhere {settings.people[0].name} and {settings.people[1].name} have been
      </h1>

      {/* Bottom-left: stats, mode switch, legend */}
      <div className="pointer-events-auto absolute bottom-[calc(4.75rem+env(safe-area-inset-bottom))] left-3 right-3 flex flex-col gap-2 sm:right-auto md:bottom-6 md:left-6">
        <Timeline />
        <div className="glass flex w-fit items-center gap-3 rounded-2xl px-4 py-2.5 text-slate-200">
          <Stat n={countries} label={countries === 1 ? 'country' : 'countries'} />
          <span className="h-6 w-px bg-white/15" />
          <Stat n={cities} label={cities === 1 ? 'city' : 'cities'} />
          <span className="h-6 w-px bg-white/15" />
          <Stat n={trips.length} label={trips.length === 1 ? 'trip' : 'trips'} />
        </div>

        <div className="glass flex w-fit flex-col gap-2 rounded-2xl p-1.5 text-sm" role="group" aria-label="Globe mode">
          <div className="flex gap-1">
            {(
              [
                ['atlas', 'Our travels'],
                ['match', 'Vibe match'],
              ] as const
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                aria-pressed={mode === m}
                onClick={() => setMode(m)}
                className={`rounded-xl px-3 py-1.5 font-medium transition-colors ${mode === m ? 'bg-white text-slate-900' : 'text-slate-300 hover:bg-white/10'}`}
              >
                {label}
              </button>
            ))}
          </div>
          {mode === 'atlas' ? (
            <ul className="flex flex-wrap gap-x-3 gap-y-1 px-2 pb-1 text-xs text-slate-300">
              <Key swatch="bg-teal-300" label="Visited" />
              <Key swatch="bg-[repeating-linear-gradient(135deg,#fbbf24_0_2px,transparent_2px_4px)] ring-1 ring-amber-300" label="Wishlist" />
              <Key swatch="bg-violet-400" label="Home" />
            </ul>
          ) : (
            <div className="px-2 pb-1 text-xs text-slate-300">
              <div className="mb-1 flex justify-between">
                <span>Less our vibe</span>
                <span>More our vibe</span>
              </div>
              <div className="h-2 w-56 rounded-full" style={{ background: `linear-gradient(90deg, ${MATCH_RAMP.join(',')})` }} />
              <div className="tabular mt-1 flex justify-between text-slate-400">
                <span>{domain ? pct(domain[0]) : '…'}</span>
                <span className="text-slate-300">
                  <span className="mr-1 inline-block h-2 w-2 rounded-full bg-teal-300 align-middle" /> visited
                </span>
                <span>{domain ? pct(domain[1]) : '…'}</span>
              </div>
              <Link to="/settings" className="mt-1.5 inline-block text-teal-300 underline-offset-2 hover:underline">
                Adjust what matters to us →
              </Link>
            </div>
          )}
        </div>
      </div>

      {/* Bottom-right: fly home */}
      <div className="pointer-events-auto absolute bottom-[calc(4.75rem+env(safe-area-inset-bottom))] right-3 hidden sm:block md:bottom-6 md:right-6">
        <button
          type="button"
          onClick={() => globeBus.emit({ type: 'fly', lat: settings.home.lat, lng: settings.home.lng, altitude: 1.9 })}
          className="btn btn-glass"
          title={`Fly home to ${settings.home.name}`}
        >
          <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden>
            <circle cx="8" cy="8" r="6.2" />
            <path d="M8 3.2 9.6 8 8 12.8 6.4 8Z" fill="currentColor" />
          </svg>
          Home: {settings.home.name}
        </button>
      </div>

      <AnimatePresence>
        {dart && (
          <motion.div
            role="status"
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            className="glass pointer-events-auto absolute left-1/2 top-24 w-[min(92vw,24rem)] -translate-x-1/2 rounded-2xl p-5 text-center text-slate-100 shadow-2xl"
          >
            <p className="kicker !text-amber-300">The dart landed on</p>
            <p className="display mt-1 text-4xl">{dart.city}</p>
            <p className="text-sm text-slate-400">{dart.country}</p>
            {dart.wishReason && <p className="mt-2 text-sm text-slate-300">{dart.wishReason}</p>}
            <div className="mt-4 flex justify-center gap-2">
              <Link to={`/city/${dart.id}`} onClick={() => setDart(null)} className="btn bg-amber-300 text-slate-950 hover:bg-amber-200">
                Read the entry
              </Link>
              <button type="button" onClick={() => setDart(null)} className="btn btn-glass">
                Close
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <p className="sr-only">
        Inked so far: {plural(countries, 'country', 'countries')}, {plural(cities, 'city', 'cities')}, {plural(trips.length, 'trip')}. Use the Index for a
        keyboard-friendly list of every place.
      </p>
    </div>
  );
}

function Stat({ n, label }: { n: number; label: string }) {
  return (
    <span className="flex items-baseline gap-1.5">
      <span className="tabular text-xl font-semibold text-white">{n}</span>
      <span className="text-xs text-slate-400">{label}</span>
    </span>
  );
}

function Key({ swatch, label }: { swatch: string; label: string }) {
  return (
    <li className="flex items-center gap-1.5">
      <span className={`inline-block h-2.5 w-2.5 rounded-sm ${swatch}`} aria-hidden />
      {label}
    </li>
  );
}
