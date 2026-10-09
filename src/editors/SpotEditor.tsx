import { lazy, Suspense, useState } from 'react';
import { useSettings } from '../store';
import { ConfirmButton, Dialog, Field, Segmented, Select, TextArea, TextInput } from '../components/ui';
import { deleteSpot, newId, saveSpot } from '../data/actions';
import { kindFromOsm, NOMINATIM_ATTRIBUTION, searchSpots, type SpotHit } from '../lib/search';
import { SPOT_KINDS, type Place, type Spot } from '../data/types';

const PickMap = lazy(() => import('../map/CityMap').then((m) => ({ default: m.PickMap })));

export const KIND_LABEL: Record<Spot['kind'], string> = {
  food: 'Eats',
  drink: 'Drinks',
  view: 'Viewpoint',
  sight: 'Sight',
  stay: 'Stay',
  shop: 'Shop',
  other: 'Curiosity',
};

export function SpotEditor({ place, spot, onClose }: { place: Place; spot?: Spot; onClose: () => void }) {
  const settings = useSettings();
  const [name, setName] = useState(spot?.name ?? '');
  const [kind, setKind] = useState<Spot['kind']>(spot?.kind ?? 'food');
  const [note, setNote] = useState(spot?.note ?? '');
  const [person, setPerson] = useState<'a' | 'b' | 'both'>(spot?.person ?? 'both');
  const [pos, setPos] = useState<{ lat: number; lng: number } | null>(spot ? { lat: spot.lat, lng: spot.lng } : null);

  const [q, setQ] = useState('');
  const [hits, setHits] = useState<SpotHit[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const search = async () => {
    if (q.trim().length < 2) return;
    setBusy(true);
    setError(null);
    try {
      setHits(await searchSpots(q, place));
    } catch (e) {
      setError(navigator.onLine ? (e as Error).message : 'You’re offline. Tap the map to place it instead.');
    } finally {
      setBusy(false);
    }
  };

  const chooseHit = (h: SpotHit) => {
    setName(h.name);
    setKind(kindFromOsm(h.category));
    setPos({ lat: h.lat, lng: h.lng });
    setHits(null);
  };

  const here = () =>
    navigator.geolocation?.getCurrentPosition(
      (p) => setPos({ lat: p.coords.latitude, lng: p.coords.longitude }),
      () => setError('Couldn’t get your location (permission denied or unavailable).'),
      { enableHighAccuracy: true, timeout: 10000 },
    );

  const canSave = name.trim() && pos;
  const save = () => {
    if (!canSave) return;
    saveSpot({ id: spot?.id ?? newId(), placeId: place.id, name: name.trim(), kind, note: note.trim(), lat: pos.lat, lng: pos.lng, person: person === 'both' ? undefined : person });
    onClose();
  };

  return (
    <Dialog
      open
      wide
      onClose={onClose}
      title={spot ? `Edit ${spot.name}` : `Add a spot in ${place.city}`}
      footer={
        <>
          {spot && (
            <span className="mr-auto">
              <ConfirmButton
                onConfirm={() => {
                  deleteSpot(spot.id);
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
          <button type="button" className="btn btn-primary" disabled={!canSave} onClick={save}>
            Save spot
          </button>
        </>
      }
    >
      <div className="space-y-5">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            search();
          }}
          className="space-y-2"
        >
          <span className="block text-sm font-medium">Find it</span>
          <div className="flex gap-2">
            <TextInput type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Restaurant, bar, viewpoint…" aria-label="Search for a spot" data-autofocus />
            <button type="submit" className="btn btn-primary shrink-0" disabled={busy || q.trim().length < 2}>
              {busy ? 'Searching…' : 'Search'}
            </button>
          </div>
          {error && <p className="text-sm text-rose-700">{error}</p>}
          {hits && (
            <ul className="max-h-56 overflow-y-auto rounded-xl border border-line bg-white p-1">
              {hits.length === 0 && <li className="px-3 py-2 text-sm text-muted">Nothing found near {place.city}. Try another name, or tap the map.</li>}
              {hits.map((h) => (
                <li key={h.id}>
                  <button type="button" onClick={() => chooseHit(h)} className="w-full rounded-lg px-3 py-2 text-left hover:bg-teal-50">
                    <span className="block font-medium">{h.name}</span>
                    <span className="block truncate text-xs text-muted">{h.address}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
          <p className="text-[11px] text-faint">{NOMINATIM_ATTRIBUTION}. Searches run when you press Search, at most one a second.</p>
        </form>

        <div>
          <div className="mb-1 flex items-center justify-between">
            <span className="text-sm font-medium">Where exactly</span>
            <button type="button" className="btn btn-ghost !py-1 text-sm" onClick={here}>
              Use my location
            </button>
          </div>
          <div className="h-56 overflow-hidden rounded-2xl border border-line">
            <Suspense fallback={<div className="h-full animate-pulse bg-line/60" />}>
              <PickMap center={place} value={pos} onChange={setPos} />
            </Suspense>
          </div>
          <p className="mt-1 text-xs text-muted">{pos ? 'Drag the pin to adjust.' : 'Tap the map to drop a pin.'}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-[1fr_11rem]">
          <Field label="Name">
            <TextInput value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Café Santiago" />
          </Field>
          <Field label="Kind">
            <Select value={kind} onChange={(e) => setKind(e.target.value as Spot['kind'])}>
              {SPOT_KINDS.map((k) => (
                <option key={k} value={k}>
                  {KIND_LABEL[k]}
                </option>
              ))}
            </Select>
          </Field>
        </div>
        <Field label="Note">
          <TextArea rows={2} value={note} onChange={(e) => setNote(e.target.value)} placeholder="Order the francesinha. Share it." />
        </Field>
        <Field label="Whose pick?">
          <Segmented
            label="Whose pick"
            value={person}
            onChange={setPerson}
            options={[
              ['a', settings.people[0].name],
              ['b', settings.people[1].name],
              ['both', 'Both of us'],
            ]}
          />
        </Field>
      </div>
    </Dialog>
  );
}
