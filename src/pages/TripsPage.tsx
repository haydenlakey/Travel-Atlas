import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useCanEdit } from '../lib/permissions';
import { TripEditor } from '../editors/TripEditor';
import { useData } from '../store';
import { EmptyNote, Sheet } from '../components/Sheet';
import { RouteMap } from '../components/RouteMap';
import { tripRoute, tripsSorted } from '../lib/derived';
import { daysBetween, fmtRange, plural } from '../lib/format';
import { useTitle } from '../lib/hooks';

export function TripsPage() {
  const data = useData();
  useTitle('Trips');
  const trips = tripsSorted(data).reverse();
  const canEdit = useCanEdit();
  const [creating, setCreating] = useState(false);
  return (
    <Sheet head="Trips">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-5xl">Trips</h1>
          <p className="mt-1 text-muted">Undertaken, survived, and fondly misremembered.</p>
        </div>
        {canEdit && (
          <button type="button" className="btn btn-primary" onClick={() => setCreating(true)}>
            + New trip
          </button>
        )}
      </div>
      {creating && <TripEditor onClose={() => setCreating(false)} />}
      {trips.length === 0 && (
        <div className="mt-6">
          <EmptyNote>No trips yet. The suitcases are restless.</EmptyNote>
        </div>
      )}
      <ul className="mt-6 grid gap-6 sm:grid-cols-2">
        {trips.map((t) => {
          const route = tripRoute(data, t.id);
          const days = daysBetween(t.startDate, t.endDate) + 1;
          return (
            <li key={t.id}>
              <Link to={`/trip/${t.id}`} className="card group block overflow-hidden transition hover:-translate-y-0.5 hover:shadow-lg">
                {route.length ? <RouteMap route={route} width={600} height={340} detailed={false} framed={false} /> : <div className="aspect-[600/340] bg-line/50" />}
                <div className="px-5 py-4">
                  <h2 className="text-xl font-semibold group-hover:underline">{t.name}</h2>
                  <p className="mt-0.5 text-sm text-muted">
                    {fmtRange(t.startDate, t.endDate)} · {plural(days, 'day')}
                  </p>
                  <p className="mt-2 text-sm text-ink/80">{route.map((p) => p.city).join(' → ') || 'No stops yet'}</p>
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </Sheet>
  );
}
