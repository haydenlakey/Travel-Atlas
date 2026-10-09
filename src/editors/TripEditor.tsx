import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../store';
import { ConfirmButton, DateRange, Dialog, Field, Select, TextArea, TextInput } from '../components/ui';
import { deleteTrip, deleteTripDay, newId, saveTrip, saveTripDay } from '../data/actions';
import { tripRoute } from '../lib/derived';
import type { Trip, TripDay } from '../data/types';

const today = () => new Date().toISOString().slice(0, 10);

/** Create a trip (no `trip`) or edit one. */
export function TripEditor({ trip, onClose }: { trip?: Trip; onClose: () => void }) {
  const navigate = useNavigate();
  const [name, setName] = useState(trip?.name ?? '');
  const [start, setStart] = useState(trip?.startDate ?? today());
  const [end, setEnd] = useState(trip?.endDate ?? today());
  const [summary, setSummary] = useState(trip?.summary ?? '');
  const [highlights, setHighlights] = useState((trip?.highlights ?? []).join('\n'));

  const save = () => {
    if (!name.trim()) return;
    const t: Trip = {
      id: trip?.id ?? newId(),
      name: name.trim(),
      startDate: start,
      endDate: end,
      summary: summary.trim(),
      highlights: highlights
        .split('\n')
        .map((h) => h.trim())
        .filter(Boolean),
    };
    saveTrip(t);
    onClose();
    if (!trip) navigate(`/trip/${t.id}`);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={trip ? `Edit ${trip.name}` : 'New trip'}
      footer={
        <>
          {trip && (
            <span className="mr-auto">
              <ConfirmButton
                onConfirm={() => {
                  deleteTrip(trip.id);
                  onClose();
                  navigate('/trips');
                }}
              >
                Delete trip
              </ConfirmButton>
            </span>
          )}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" disabled={!name.trim()} onClick={save}>
            {trip ? 'Save' : 'Create trip'}
          </button>
        </>
      }
    >
      <form
        className="space-y-4"
        onSubmit={(e) => {
          e.preventDefault();
          save();
        }}
      >
        <Field label="Name">
          <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Japan, Mostly Noodles" data-autofocus />
        </Field>
        <DateRange
          start={start}
          end={end}
          onChange={(s, e) => {
            setStart(s);
            setEnd(e);
          }}
        />
        <Field label="Summary">
          <TextArea rows={3} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="The trip in a sentence or two." />
        </Field>
        <Field label="Highlights" hint="One per line.">
          <TextArea rows={4} value={highlights} onChange={(e) => setHighlights(e.target.value)} placeholder={'Sunset from the castle\nThat tiny ramen bar'} />
        </Field>
        {trip && <p className="text-xs text-muted">Deleting the trip keeps its places and visit dates; they just stop belonging to it.</p>}
        <button type="submit" hidden />
      </form>
    </Dialog>
  );
}

/** Add or edit one entry in a trip's day-by-day log. */
export function DayEditor({ trip, day, onClose }: { trip: Trip; day?: TripDay; onClose: () => void }) {
  const data = useData();
  const route = tripRoute(data, trip.id);
  const [date, setDate] = useState(day?.date ?? trip.startDate);
  const [placeId, setPlaceId] = useState(day?.placeId ?? route[0]?.id ?? '');
  const [summary, setSummary] = useState(day?.summary ?? '');
  const save = () => {
    if (!summary.trim()) return;
    saveTripDay({ id: day?.id ?? newId(), tripId: trip.id, date, placeId: placeId || undefined, summary: summary.trim() });
    onClose();
  };
  return (
    <Dialog
      open
      onClose={onClose}
      title={day ? 'Edit day' : 'Add a day'}
      footer={
        <>
          {day && (
            <span className="mr-auto">
              <ConfirmButton
                onConfirm={() => {
                  deleteTripDay(day.id);
                  onClose();
                }}
              >
                Delete
              </ConfirmButton>
            </span>
          )}
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" disabled={!summary.trim()} onClick={save}>
            Save
          </button>
        </>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label="Date">
            <TextInput type="date" value={date} onChange={(e) => setDate(e.target.value)} />
          </Field>
          <Field label="Where">
            <Select value={placeId} onChange={(e) => setPlaceId(e.target.value)}>
              <option value="">In transit / elsewhere</option>
              {route.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.city}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="What happened">
          <TextArea rows={5} value={summary} onChange={(e) => setSummary(e.target.value)} placeholder="Climbed the hill, ate the thing, got lost (on purpose)." data-autofocus />
        </Field>
      </div>
    </Dialog>
  );
}
