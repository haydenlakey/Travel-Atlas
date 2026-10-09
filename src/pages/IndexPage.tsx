import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useData } from '../store';
import { EmptyNote, SectionTitle, Sheet } from '../components/Sheet';
import { plateNumbers, tripsSorted } from '../lib/derived';
import { countryName } from '../data/countries';
import { dms, fmtRange, roman } from '../lib/format';
import { useTitle } from '../lib/hooks';
import { useAlmanacIndex } from '../almanac/data';
import { Flag } from '../almanac/Flag';

/** The gazetteer: every place in the atlas, plus the full country almanac. Also the keyboard-friendly way in. */
export function IndexPage() {
  const data = useData();
  useTitle('Index');
  const { index } = useAlmanacIndex();
  const [q, setQ] = useState('');
  const plates = plateNumbers(data);
  const countries = [...plates.entries()].sort((a, b) => a[1] - b[1]);
  const places = [...data.places].sort((a, b) => a.city.localeCompare(b.city));
  const allCountries = useMemo(() => (index?.countries ?? []).slice().sort((a, b) => a.n.localeCompare(b.n)), [index]);
  const filtered = q ? allCountries.filter((c) => c.n.toLowerCase().includes(q.toLowerCase()) || (c.c ?? '').toLowerCase().includes(q.toLowerCase())) : allCountries;

  return (
    <Sheet head="Index">
      <h1 className="display text-5xl">Index</h1>
      <p className="mt-1 text-muted">Every country, place and trip in this atlas.</p>

      <div className="grid gap-x-12 md:grid-cols-2">
        <section>
          <SectionTitle sub="Numbered in the order we first visited.">Our countries</SectionTitle>
          {countries.length === 0 && <EmptyNote>No countries yet: the atlas awaits its first.</EmptyNote>}
          <ol className="space-y-1">
            {countries.map(([iso, n]) => (
              <li key={iso} className="flex items-baseline">
                <span className="tabular w-10 shrink-0 text-sm text-faint">{roman(n)}</span>
                <Link to={`/country/${iso}`} className="font-medium hover:text-teal-700 hover:underline">
                  {countryName(iso)}
                </Link>
                <span className="leaders" />
                <span className="text-xs text-muted">Plate {roman(n)}</span>
              </li>
            ))}
          </ol>

          <SectionTitle>Trips</SectionTitle>
          {data.trips.length === 0 && <EmptyNote>None as yet.</EmptyNote>}
          <ol className="space-y-1">
            {tripsSorted(data).map((t) => (
              <li key={t.id} className="flex items-baseline">
                <Link to={`/trip/${t.id}`} className="font-medium hover:text-teal-700 hover:underline">
                  {t.name}
                </Link>
                <span className="leaders" />
                <span className="tabular text-xs text-muted">{fmtRange(t.startDate, t.endDate)}</span>
              </li>
            ))}
          </ol>

          <SectionTitle sub="Italic entries are on the wishlist.">Places</SectionTitle>
          {places.length === 0 && <EmptyNote>Not a single place. A very short gazetteer.</EmptyNote>}
          <ul className="space-y-1">
            {places.map((p) => (
              <li key={p.id} className="flex items-baseline">
                <Link to={`/city/${p.id}`} className={`hover:text-teal-700 hover:underline ${p.status === 'wishlist' ? 'italic text-amber-800' : 'font-medium'}`}>
                  {p.city}
                </Link>
                <span className="ml-1 text-sm text-muted">, {p.country}</span>
                <span className="leaders" />
                <span className="tabular whitespace-nowrap text-xs text-faint">
                  {dms(p.lat, 'lat')} {dms(p.lng, 'lng')}
                </span>
              </li>
            ))}
          </ul>
        </section>

        <section>
          <SectionTitle sub="Open any country's almanac.">All countries</SectionTitle>
          <input
            type="search"
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Search countries or capitals"
            aria-label="Search countries or capitals"
            className="mb-3 w-full rounded-full border border-line bg-white px-4 py-2"
          />
          {!index && <p className="text-sm text-muted">Loading the almanac…</p>}
          <ul className="max-h-[70vh] space-y-0.5 overflow-y-auto pr-1">
            {filtered.map((c) => (
              <li key={c.k}>
                <Link to={`/country/${c.k}`} className="flex items-center gap-2.5 rounded-lg px-2 py-1.5 hover:bg-ink/5">
                  <Flag code={c.f} width={20} />
                  <span className="flex-1 truncate">{c.n}</span>
                  <span className="truncate text-xs text-muted">{c.c}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </Sheet>
  );
}
