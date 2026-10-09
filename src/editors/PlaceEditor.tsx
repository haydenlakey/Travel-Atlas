import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../store';
import { ConfirmButton, DateRange, Dialog, Field, Segmented, Select, TextArea, TextInput } from '../components/ui';
import { deletePlace, deleteVisit, newId, saveVisit, updatePlace } from '../data/actions';
import { tripsSorted, visitsFor } from '../lib/derived';
import type { Place, Visit } from '../data/types';

const today = () => new Date().toISOString().slice(0, 10);

/** Edit a place's details and visits, or delete it. Changes save as you go. */
export function PlaceEditor({ place, onClose }: { place: Place; onClose: () => void }) {
  const data = useData();
  const navigate = useNavigate();
  const visits = visitsFor(data, place.id);
  const counts = {
    reviews: data.reviews.filter((r) => r.placeId === place.id).length,
    spots: data.spots.filter((s) => s.placeId === place.id).length,
    photos: data.photos.filter((p) => p.placeId === place.id).length,
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={`Edit ${place.city}`}
      footer={
        <>
          <span className="mr-auto">
            <ConfirmButton
              onConfirm={() => {
                deletePlace(place.id);
                onClose();
                navigate(`/country/${place.iso3}`);
              }}
            >
              Delete place
            </ConfirmButton>
          </span>
          <button type="button" className="btn btn-primary" onClick={onClose}>
            Done
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <Field label="Name">
          <TextInput value={place.city} onChange={(e) => updatePlace(place.id, { city: e.target.value })} />
        </Field>
        <Segmented
          label="Status"
          value={place.status}
          onChange={(status) => updatePlace(place.id, { status })}
          options={[
            ['visited', 'Visited'],
            ['wishlist', 'Wishlist'],
          ]}
        />
        {place.status === 'wishlist' && (
          <>
            <Field label="Why do we want to go?">
              <TextArea rows={3} value={place.wishReason ?? ''} onChange={(e) => updatePlace(place.id, { wishReason: e.target.value })} />
            </Field>
            <Field label="How soon?">
              <Segmented
                label="Priority"
                value={place.wishPriority ?? 1}
                onChange={(wishPriority) => updatePlace(place.id, { wishPriority })}
                options={[
                  [3, 'Soon'],
                  [2, 'Someday'],
                  [1, 'One day, maybe'],
                ]}
              />
            </Field>
          </>
        )}

        <section>
          <div className="mb-2 flex items-center justify-between">
            <h3 className="text-sm font-semibold">Visits</h3>
            <button
              type="button"
              className="btn btn-ghost !py-1 text-sm"
              onClick={() => saveVisit({ id: newId(), placeId: place.id, startDate: today(), endDate: today() })}
            >
              + Add a visit
            </button>
          </div>
          {visits.length === 0 && <p className="text-sm text-muted">No dated visits yet.</p>}
          <ul className="space-y-3">
            {visits.map((v) => (
              <VisitRow key={v.id} visit={v} />
            ))}
          </ul>
        </section>

        <p className="text-xs text-muted">
          {place.country} · {place.lat.toFixed(3)}, {place.lng.toFixed(3)}. Deleting removes its {counts.reviews} review(s), {counts.spots} spot(s) and {counts.photos}{' '}
          photo(s) too.
        </p>
      </div>
    </Dialog>
  );
}

function VisitRow({ visit }: { visit: Visit }) {
  const data = useData();
  const [v, setV] = useState(visit);
  const update = (patch: Partial<Visit>) => {
    const next = { ...v, ...patch };
    setV(next);
    saveVisit(next);
  };
  return (
    <li className="rounded-2xl border border-line bg-white p-3">
      <DateRange start={v.startDate} end={v.endDate} onChange={(startDate, endDate) => update({ startDate, endDate })} />
      <div className="mt-3 flex items-end gap-2">
        <Field label="Trip" className="flex-1">
          <Select value={v.tripId ?? ''} onChange={(e) => update({ tripId: e.target.value || undefined })}>
            <option value="">Not part of a trip</option>
            {tripsSorted(data).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </Field>
        <button type="button" className="btn btn-ghost mb-0.5 text-rose-700" onClick={() => deleteVisit(v.id)} aria-label="Remove this visit">
          Remove
        </button>
      </div>
    </li>
  );
}

/** Wishlist → visited. */
export function MarkVisitedDialog({ place, onClose }: { place: Place; onClose: () => void }) {
  const data = useData();
  const [start, setStart] = useState(today());
  const [end, setEnd] = useState(today());
  const [trip, setTrip] = useState('');
  return (
    <Dialog
      open
      onClose={onClose}
      title={`We went to ${place.city}!`}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              updatePlace(place.id, { status: 'visited' });
              saveVisit({ id: newId(), placeId: place.id, startDate: start, endDate: end, tripId: trip || undefined });
              onClose();
            }}
          >
            Ink it in
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <p className="text-sm text-muted">It moves off the wishlist and onto the map. When were you there?</p>
        <DateRange
          start={start}
          end={end}
          onChange={(s, e) => {
            setStart(s);
            setEnd(e);
          }}
        />
        <Field label="Part of a trip?">
          <Select value={trip} onChange={(e) => setTrip(e.target.value)}>
            <option value="">No</option>
            {tripsSorted(data).map((t) => (
              <option key={t.id} value={t.id}>
                {t.name}
              </option>
            ))}
          </Select>
        </Field>
      </div>
    </Dialog>
  );
}
