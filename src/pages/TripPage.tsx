import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useData } from '../store';
import { useUi } from '../ui';
import { EmptyNote, SectionTitle, Sheet } from '../components/Sheet';
import { RouteMap } from '../components/RouteMap';
import { placeById, placeScore, tripById, tripRoute } from '../lib/derived';
import { daysBetween, fmtDate, fmtKm, fmtRange, plural } from '../lib/format';
import { haversineKm } from '../lib/geo';
import { useTitle } from '../lib/hooks';
import { useCanEdit } from '../lib/permissions';
import { Pips } from '../components/Ratings';
import { StatTile } from '../almanac/sections';
import { Select } from '../components/ui';
import { addStop, moveStop, removeStop } from '../data/actions';
import { DayEditor, TripEditor } from '../editors/TripEditor';
import type { TripDay } from '../data/types';

export function TripPage() {
  const { id } = useParams();
  const data = useData();
  const canEdit = useCanEdit();
  const openAddPlace = useUi((s) => s.openAddPlace);
  const trip = tripById(data, id);
  useTitle(trip?.name ?? 'Unknown trip');
  const [editTrip, setEditTrip] = useState(false);
  const [editRoute, setEditRoute] = useState(false);
  const [day, setDay] = useState<{ day?: TripDay } | null>(null);

  if (!trip) {
    return (
      <Sheet back={{ to: '/trips', label: 'Trips' }}>
        <EmptyNote>No record of this trip. Perhaps it was a dream.</EmptyNote>
      </Sheet>
    );
  }

  const route = tripRoute(data, trip.id);
  const stops = data.tripStops.filter((s) => s.tripId === trip.id).sort((a, b) => a.position - b.position);
  const home = data.settings.home;
  const legs = route.slice(1).reduce((s, b, i) => s + haversineKm(route[i], b), 0);
  const total = route.length ? legs + haversineKm(home, route[0]) + haversineKm(route[route.length - 1], home) : 0;
  const days = trip.startDate && trip.endDate ? daysBetween(trip.startDate, trip.endDate) + 1 : 0;
  const countries = new Set(route.map((p) => p.iso3));
  const journal = data.tripDays.filter((d) => d.tripId === trip.id).sort((a, b) => a.date.localeCompare(b.date));
  const otherPlaces = data.places.filter((p) => !route.some((r) => r.id === p.id)).sort((a, b) => a.city.localeCompare(b.city));

  return (
    <Sheet wide head="Trip" back={{ to: '/trips', label: 'Trips' }}>
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="min-w-0">
          <p className="kicker">{fmtRange(trip.startDate, trip.endDate)}</p>
          <h1 className="display mt-1 text-5xl md:text-6xl">{trip.name}</h1>
        </div>
        {canEdit && (
          <button type="button" className="btn btn-ghost print:hidden" onClick={() => setEditTrip(true)}>
            Edit trip
          </button>
        )}
      </div>
      {trip.summary && <p className="mt-3 max-w-3xl text-lg text-ink/80">{trip.summary}</p>}

      <div className="mt-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Days" value={days} />
        <StatTile label="Cities" value={route.length} />
        <StatTile label="Countries" value={countries.size} />
        <StatTile label="Distance" value={fmtKm(total)} note="door to door, as the crow flies" />
      </div>

      <div className="card mt-6 overflow-hidden">
        {route.length ? <RouteMap route={route} framed={false} /> : <div className="p-6"><EmptyNote>No stops yet. Add the first city below.</EmptyNote></div>}
      </div>

      <div className="mt-2 grid gap-x-12 md:grid-cols-[1fr_1.4fr]">
        <section>
          <div className="flex items-end justify-between gap-3">
            <SectionTitle>Itinerary</SectionTitle>
            {canEdit && route.length > 0 && (
              <button type="button" className="btn btn-ghost mb-4 !py-1 text-sm" aria-pressed={editRoute} onClick={() => setEditRoute(!editRoute)}>
                {editRoute ? 'Done' : 'Edit route'}
              </button>
            )}
          </div>
          <ol className="space-y-2">
            {route.map((p, i) => {
              const v = data.visits.find((x) => x.placeId === p.id && x.tripId === trip.id);
              const score = placeScore(data, p.id);
              const stop = stops[i];
              return (
                <li key={p.id} className="flex items-center gap-3">
                  <span className="tabular grid h-7 w-7 shrink-0 place-items-center rounded-full bg-ink text-xs font-semibold text-white">{i + 1}</span>
                  <div className="min-w-0 flex-1">
                    <Link to={`/city/${p.id}`} className="font-semibold hover:text-teal-700 hover:underline">
                      {p.city}
                    </Link>
                    <div className="text-xs text-muted">{v ? fmtRange(v.startDate, v.endDate) : `${p.country} · no dates yet`}</div>
                  </div>
                  {editRoute && stop ? (
                    <span className="flex shrink-0 gap-1">
                      <button type="button" className="btn btn-ghost !px-2 !py-1" disabled={i === 0} onClick={() => moveStop(trip.id, stop.id, -1)} aria-label={`Move ${p.city} earlier`}>
                        ↑
                      </button>
                      <button type="button" className="btn btn-ghost !px-2 !py-1" disabled={i === route.length - 1} onClick={() => moveStop(trip.id, stop.id, 1)} aria-label={`Move ${p.city} later`}>
                        ↓
                      </button>
                      <button type="button" className="btn btn-ghost !px-2 !py-1 text-rose-700" onClick={() => removeStop(trip.id, stop.id)} aria-label={`Remove ${p.city} from the route`}>
                        ✕
                      </button>
                    </span>
                  ) : (
                    score != null && <Pips value={score} size={8} />
                  )}
                </li>
              );
            })}
          </ol>
          {canEdit && (
            <div className="mt-4 space-y-2 print:hidden">
              <button type="button" className="btn btn-primary" onClick={() => openAddPlace({ tripId: trip.id })}>
                + Add a city to this trip
              </button>
              {otherPlaces.length > 0 && (
                <Select
                  value=""
                  aria-label="Add one of our places to this trip"
                  onChange={(e) => e.target.value && addStop(trip.id, e.target.value)}
                  className="!py-2 text-sm"
                >
                  <option value="">…or add a place already in the atlas</option>
                  {otherPlaces.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.city}, {p.country}
                    </option>
                  ))}
                </Select>
              )}
            </div>
          )}

          {trip.highlights.length > 0 && (
            <>
              <SectionTitle>Highlights</SectionTitle>
              <ul className="space-y-2">
                {trip.highlights.map((h, i) => (
                  <li key={i} className="flex gap-2.5">
                    <span className="text-teal-600" aria-hidden>
                      ✦
                    </span>
                    {h}
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>

        <section>
          <div className="flex items-end justify-between gap-3">
            <SectionTitle>Day by day</SectionTitle>
            {canEdit && (
              <button type="button" className="btn btn-ghost mb-4 !py-1 text-sm" onClick={() => setDay({})}>
                + Add a day
              </button>
            )}
          </div>
          {journal.length === 0 ? (
            <EmptyNote>The log is blank. Evidently too much fun was had.</EmptyNote>
          ) : (
            <ol className="space-y-4">
              {journal.map((d) => {
                const p = placeById(data, d.placeId);
                const n = daysBetween(trip.startDate, d.date) + 1;
                return (
                  <li key={d.id} className="group grid grid-cols-[4rem_1fr] gap-3">
                    <div>
                      <div className="kicker">Day</div>
                      <div className="tabular text-2xl font-semibold leading-none">{n}</div>
                      <div className="mt-0.5 text-[11px] text-muted">{fmtDate(d.date, { weekday: 'short', day: 'numeric', month: 'short' })}</div>
                    </div>
                    <div className="border-l border-line pl-4">
                      <div className="flex items-start justify-between gap-2">
                        {p ? <div className="text-xs font-semibold uppercase tracking-wide text-teal-700">{p.city}</div> : <span />}
                        {canEdit && (
                          <button type="button" className="btn btn-ghost !px-2 !py-0.5 text-xs opacity-60 group-hover:opacity-100" onClick={() => setDay({ day: d })} aria-label={`Edit day ${n}`}>
                            Edit
                          </button>
                        )}
                      </div>
                      <p className="text-[15px] leading-relaxed">{d.summary}</p>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </div>
      <p className="sr-only">{plural(route.length, 'stop')}</p>

      {editTrip && <TripEditor trip={trip} onClose={() => setEditTrip(false)} />}
      {day && <DayEditor trip={trip} day={day.day} onClose={() => setDay(null)} />}
    </Sheet>
  );
}
