import { useCanEdit } from '../lib/permissions';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useData } from '../store';
import { useUi } from '../ui';
import { Dialog, DateRange, Field, Segmented, Select, TextArea, TextInput } from '../components/ui';
import { CitySearch } from './CitySearch';
import { addPlace, newId, newTrip, saveVisit, updatePlace } from '../data/actions';
import { haversineKm } from '../lib/geo';
import { tripsSorted } from '../lib/derived';
import { Flag } from '../almanac/Flag';
import { useAlmanacIndex } from '../almanac/data';
import type { CityHit } from '../lib/search';
import type { Place, PlaceStatus } from '../data/types';

const today = () => new Date().toISOString().slice(0, 10);

/** Rendered once at the app root; opened from anywhere via useUi().openAddPlace(). */
export function AddPlaceDialog() {
  const canEdit = useCanEdit();
  const req = useUi((s) => s.addPlace);
  const close = useUi((s) => s.closeAddPlace);
  return req && canEdit ? <AddPlaceForm key={JSON.stringify(req)} tripId={req.tripId} initialStatus={req.status} onClose={close} /> : null;
}

function AddPlaceForm({ tripId, initialStatus, onClose }: { tripId?: string; initialStatus?: PlaceStatus; onClose: () => void }) {
  const data = useData();
  const navigate = useNavigate();
  const { byKey } = useAlmanacIndex();
  const presetTrip = tripId ? data.trips.find((t) => t.id === tripId) : undefined;

  const [city, setCity] = useState<CityHit | null>(null);
  const [status, setStatus] = useState<PlaceStatus>(presetTrip ? 'visited' : (initialStatus ?? 'visited'));
  const [start, setStart] = useState(presetTrip?.startDate ?? today());
  const [end, setEnd] = useState(presetTrip?.startDate ?? today());
  const [trip, setTrip] = useState<string>(presetTrip?.id ?? '');
  const [newTripName, setNewTripName] = useState('');
  const [reason, setReason] = useState('');
  const [priority, setPriority] = useState<1 | 2 | 3>(2);

  const already = city ? data.places.find((p) => p.city.toLowerCase() === city.name.toLowerCase() && haversineKm(p, city) < 25) : undefined;
  const canSave = !!city && (status === 'wishlist' || (start && end && (trip !== 'new' || newTripName.trim())));

  const save = () => {
    if (!city || !canSave) return;
    const place: Place = addPlace({
      city: city.name,
      country: city.country,
      iso3: city.iso3,
      region: city.region,
      lat: city.lat,
      lng: city.lng,
      status,
      wishReason: status === 'wishlist' ? reason.trim() : undefined,
      wishPriority: status === 'wishlist' ? priority : undefined,
    });
    if (status === 'wishlist' && already && !already.wishReason && reason.trim())
      updatePlace(place.id, { wishReason: reason.trim(), wishPriority: priority });
    if (status === 'visited') {
      let tid = trip || undefined;
      if (trip === 'new') tid = newTrip({ name: newTripName.trim(), startDate: start, endDate: end }).id;
      saveVisit({ id: newId(), placeId: place.id, tripId: tid, startDate: start, endDate: end });
    }
    onClose();
    if (!presetTrip) navigate(`/city/${place.id}`);
  };

  return (
    <Dialog
      open
      onClose={onClose}
      title={presetTrip ? `Add a stop to ${presetTrip.name}` : status === 'wishlist' ? 'Add to the wishlist' : 'Add a place'}
      footer={
        <>
          <button type="button" className="btn btn-ghost" onClick={onClose}>
            Cancel
          </button>
          <button type="button" className="btn btn-primary" disabled={!canSave} onClick={save}>
            {presetTrip ? 'Add stop' : status === 'wishlist' ? 'Add to wishlist' : 'Add place'}
          </button>
        </>
      }
    >
      {!city ? (
        <CitySearch onPick={setCity} />
      ) : (
        <form
          className="space-y-5"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <div className="flex items-center gap-3 rounded-2xl border border-line bg-white p-3">
            <Flag code={byKey.get(city.iso3)?.f} width={28} />
            <div className="min-w-0 flex-1">
              <div className="font-semibold">{city.name}</div>
              <div className="truncate text-sm text-muted">{[city.region, city.country].filter(Boolean).join(', ')}</div>
            </div>
            <button type="button" className="btn btn-ghost !py-1 text-sm" onClick={() => setCity(null)}>
              Change
            </button>
          </div>
          {already && (
            <p className="rounded-xl bg-teal-50 px-3 py-2 text-sm text-teal-900">
              {city.name} is already in the atlas
              {already.status === 'wishlist' && status === 'visited'
                ? ' on the wishlist; this will mark it as visited.'
                : '; this adds to it.'}
            </p>
          )}

          {!presetTrip && (
            <Segmented
              label="Visited or wishlist"
              value={status}
              onChange={setStatus}
              options={[
                ['visited', 'We’ve been'],
                ['wishlist', 'We want to go'],
              ]}
            />
          )}

          {status === 'visited' ? (
            <>
              <DateRange
                start={start}
                end={end}
                onChange={(s, e) => {
                  setStart(s);
                  setEnd(e);
                }}
              />
              {!presetTrip && (
                <Field label="Part of a trip?" hint="Trips group cities into a route.">
                  <Select value={trip} onChange={(e) => setTrip(e.target.value)}>
                    <option value="">No, just this place</option>
                    {tripsSorted(data)
                      .reverse()
                      .map((t) => (
                        <option key={t.id} value={t.id}>
                          {t.name}
                        </option>
                      ))}
                    <option value="new">+ A new trip…</option>
                  </Select>
                </Field>
              )}
              {trip === 'new' && (
                <Field label="Trip name">
                  <TextInput
                    value={newTripName}
                    onChange={(e) => setNewTripName(e.target.value)}
                    placeholder="e.g. Balkans by train"
                    autoFocus
                  />
                </Field>
              )}
            </>
          ) : (
            <>
              <Field label="Why do we want to go?">
                <TextArea
                  rows={3}
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  placeholder="Northern lights, a friend's wedding, the food…"
                />
              </Field>
              <Field label="How soon?">
                <Segmented
                  label="Priority"
                  value={priority}
                  onChange={setPriority}
                  options={[
                    [3, 'Soon'],
                    [2, 'Someday'],
                    [1, 'One day, maybe'],
                  ]}
                />
              </Field>
            </>
          )}
          <button type="submit" hidden />
        </form>
      )}
    </Dialog>
  );
}
