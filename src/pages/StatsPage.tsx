import { Link } from 'react-router-dom';
import { useData } from '../store';
import { atlasStats } from '../lib/stats';
import { fmtKm, plural } from '../lib/format';
import { CATEGORY_LABELS } from '../data/types';
import { Sheet, SectionTitle } from '../components/Sheet';
import { useTitle } from '../lib/hooks';
export function StatsPage() {
  useTitle('Travel almanac');
  const data = useData(),
    s = atlasStats(data);
  const metrics = [
    ['Countries & regions', s.countries.length],
    ['Continents', s.continents.size],
    ['Cities', s.places.length],
    ['Trips', data.trips.length],
  ];
  return (
    <Sheet head="Travel almanac">
      <h1 className="display text-5xl">Our travels, in numbers</h1>
      <p className="mt-2 text-muted">A small almanac of a growing adventure.</p>
      <div className="mt-7 grid grid-cols-2 gap-3 sm:grid-cols-4">
        {metrics.map(([label, n]) => (
          <div key={label} className="card p-4">
            <p className="display text-4xl">{n}</p>
            <p className="text-sm text-muted">{label}</p>
          </div>
        ))}
      </div>
      <SectionTitle>Across the map</SectionTitle>
      <dl className="grid gap-4 sm:grid-cols-2">
        <div className="card p-4">
          <dt className="font-semibold">Estimated route distance</dt>
          <dd className="display mt-2 text-3xl">{fmtKm(s.distance)}</dd>
          <dd className="mt-2 text-xs text-muted">
            Great-circle legs through visited trip stops, including travel from and back to your current home. An estimate, not flight or
            road mileage.
          </dd>
        </div>
        <div className="card p-4">
          <dt className="font-semibold">Sovereign map coverage</dt>
          <dd className="display mt-2 text-3xl">{s.coverage.toFixed(1)}%</dd>
          <dd className="mt-2 text-xs text-muted">
            {s.sovereignCount} of {s.sovereignTotal} sovereign entries in the map dataset. Territories and disputed regions still appear in
            your passport; this denominator differs from the UN list.
          </dd>
        </div>
      </dl>
      <SectionTitle>Travel superlatives</SectionTitle>
      <dl className="space-y-4">
        <Entry label="Furthest from home" place={s.furthest?.place}>
          {s.furthest ? fmtKm(s.furthest.km) : 'Add a visited place to begin.'}
        </Entry>
        <Entry label="Most visited" place={s.mostVisited?.place}>
          {s.mostVisited ? plural(s.mostVisited.count, 'recorded stay') : 'Add visit dates to see this.'}
        </Entry>
        <Entry label="Highest rated" place={s.highest?.place}>
          {s.highest ? `${s.highest.score.toFixed(1)} / 5` : 'Rate a city to see this.'}
        </Entry>
        <Entry label="Lowest rated" place={s.lowest?.place}>
          {s.lowest ? `${s.lowest.score.toFixed(1)} / 5` : 'No ratings yet.'}
        </Entry>
        <Entry label="Biggest disagreement" place={s.disagreement?.place}>
          {s.disagreement
            ? `${CATEGORY_LABELS[s.disagreement.rating!.category]} · ${s.disagreement.rating!.gap} point gap`
            : 'A remarkable lack of arguments so far.'}
        </Entry>
      </dl>
      <Link className="btn btn-primary mt-6" to="/passport">
        Open our passport
      </Link>
    </Sheet>
  );
}
function Entry({ label, place, children }: { label: string; place?: { id: string; city: string }; children: React.ReactNode }) {
  return (
    <div className="card flex flex-wrap items-center justify-between gap-3 p-4">
      <dt className="font-semibold">{label}</dt>
      <dd className="text-sm">
        {place && (
          <Link className="mr-2 text-teal-700 underline" to={'/city/' + place.id}>
            {place.city}
          </Link>
        )}
        {children}
      </dd>
    </div>
  );
}
