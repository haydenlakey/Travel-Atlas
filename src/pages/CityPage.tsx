import { lazy, Suspense, useEffect, useRef, useState, type ReactNode } from 'react';
import { Link, useParams } from 'react-router-dom';
import { useData } from '../store';
import { EmptyNote, SectionTitle, Sheet } from '../components/Sheet';
import { Locator } from '../components/Locator';
import { RatingsLedger } from '../components/Ratings';
import { Gallery } from '../components/Gallery';
import { RatingInput, TextArea } from '../components/ui';
import { placeById, plateNumbers, ratingsFor, reviewFor, tripRoute, tripsForPlace, visitsFor } from '../lib/derived';
import { dms, fmtRange, roman, daysBetween, plural } from '../lib/format';
import { useTitle } from '../lib/hooks';
import { useCanEdit } from '../lib/permissions';
import { saveReview, setRating } from '../data/actions';
import { CATEGORY_LABELS, PEOPLE, RATING_CATEGORIES, type Person, type Place, type Spot } from '../data/types';
import { MarkVisitedDialog, PlaceEditor } from '../editors/PlaceEditor';
import { KIND_LABEL, SpotEditor } from '../editors/SpotEditor';

const CityMap = lazy(() => import('../map/CityMap'));

export function CityPage() {
  const { id } = useParams();
  const data = useData();
  const canEdit = useCanEdit();
  const place = placeById(data, id);
  useTitle(place?.city ?? 'Unknown place');
  const [selected, setSelected] = useState<string>();
  const [editing, setEditing] = useState<null | 'place' | 'visited' | 'ratings'>(null);
  const [spotEditor, setSpotEditor] = useState<{ spot?: Spot } | null>(null);

  if (!place) {
    return (
      <Sheet>
        <EmptyNote>This place has slipped off the edge of the map.</EmptyNote>
      </Sheet>
    );
  }

  const plateNo = plateNumbers(data).get(place.iso3);
  const visits = visitsFor(data, place.id);
  const trips = tripsForPlace(data, place.id);
  const spots = data.spots.filter((s) => s.placeId === place.id);
  const photos = data.photos.filter((p) => p.placeId === place.id);
  const people = data.settings.people;
  const wish = place.status === 'wishlist';
  const nights = visits.reduce((n, v) => n + Math.max(0, daysBetween(v.startDate, v.endDate)), 0);

  return (
    <Sheet wide head={plateNo ? `${place.country} · Plate ${roman(plateNo)}` : place.country} back={{ to: `/country/${place.iso3}`, label: place.country }}>
      <header className="flex flex-col-reverse gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div className="min-w-0">
          <p className="kicker">{wish ? 'On the wishlist' : 'City'}</p>
          <h1 className={`display mt-1 text-5xl md:text-6xl ${wish ? 'italic text-amber-800' : ''}`}>{place.city}</h1>
          <p className="mt-1 text-muted">
            <Link to={`/country/${place.iso3}`} className="font-medium text-ink hover:underline">
              {place.country}
            </Link>{' '}
            · {dms(place.lat, 'lat')} {dms(place.lng, 'lng')}
          </p>
          {!wish && (
            <ul className="mt-4 flex flex-wrap gap-2">
              {visits.map((v) => (
                <li key={v.id} className="chip">
                  {fmtRange(v.startDate, v.endDate)}
                </li>
              ))}
              {trips.map((t) => (
                <li key={t.id}>
                  <Link to={`/trip/${t.id}`} className="chip !bg-ink !text-white hover:!bg-teal-700">
                    {t.name}
                    <span className="opacity-70">
                      · stop {tripRoute(data, t.id).findIndex((p) => p.id === place.id) + 1} of {tripRoute(data, t.id).length}
                    </span>
                  </Link>
                </li>
              ))}
              {nights > 0 && <li className="chip !bg-transparent text-muted">{plural(nights, 'night')} in all</li>}
            </ul>
          )}
          {canEdit && (
            <div className="mt-4 flex flex-wrap gap-2 print:hidden">
              <button type="button" className="btn btn-ghost" onClick={() => setEditing('place')}>
                Edit place &amp; dates
              </button>
              {wish && (
                <button type="button" className="btn bg-teal-600 text-white hover:bg-teal-700" onClick={() => setEditing('visited')}>
                  We went!
                </button>
              )}
            </div>
          )}
        </div>
        <Locator lat={place.lat} lng={place.lng} iso3={place.iso3} wish={wish} />
      </header>

      {wish && (
        <div className="mt-6 max-w-2xl rounded-2xl border border-dashed border-amber-300 bg-amber-50 p-5">
          <p className="kicker !text-amber-800">Why we want to go</p>
          <p className="mt-1 text-lg">{place.wishReason || 'Reasons to be determined.'}</p>
          <p className="mt-2 text-sm text-amber-900">Priority: {place.wishPriority === 3 ? 'soon' : place.wishPriority === 2 ? 'someday' : 'one day, maybe'}</p>
        </div>
      )}

      {!wish && (
        <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_22rem]">
          <section aria-labelledby="reviews-h">
            <h2 id="reviews-h" className="sr-only">
              Our notes and reviews
            </h2>
            <div className="grid gap-4 md:grid-cols-2">
              {PEOPLE.map((k, i) => (
                <Hand key={k} place={place} person={people[i]} review={reviewFor(data, place.id, k)} canEdit={canEdit} />
              ))}
            </div>
          </section>
          <aside aria-labelledby="ratings-h" className="card p-4">
            <div className="mb-2 flex items-center justify-between">
              <h2 id="ratings-h" className="font-semibold">
                Ratings
              </h2>
              {canEdit && (
                <button type="button" className="btn btn-ghost !py-1 text-sm" aria-pressed={editing === 'ratings'} onClick={() => setEditing(editing === 'ratings' ? null : 'ratings')}>
                  {editing === 'ratings' ? 'Done' : 'Rate'}
                </button>
              )}
            </div>
            {editing === 'ratings' ? <RatingsEditor place={place} /> : <RatingsLedger rows={ratingsFor(data, place.id)} people={people} />}
          </aside>
        </div>
      )}

      <div className="flex items-end justify-between gap-4">
        <SectionTitle sub={spots.length ? 'Numbered as on the map. Tap a spot to find it.' : undefined}>Favourite spots</SectionTitle>
        {canEdit && (
          <button type="button" className="btn btn-ghost mb-4 shrink-0" onClick={() => setSpotEditor({})}>
            + Add a spot
          </button>
        )}
      </div>
      {spots.length === 0 ? (
        <EmptyNote>No spots pinned yet. Surely you ate somewhere?</EmptyNote>
      ) : (
        <div className="grid gap-5 md:grid-cols-[1.2fr_1fr]">
          <LazyWhenVisible className="h-72 overflow-hidden rounded-2xl border border-line md:h-[26rem]">
            <Suspense fallback={<MapPlaceholder />}>
              <CityMap center={place} spots={spots} selectedId={selected} onSelect={setSelected} />
            </Suspense>
          </LazyWhenVisible>
          <ol className="space-y-2">
            {spots.map((s, i) => (
              <li key={s.id} className="group flex items-start gap-1">
                <button
                  type="button"
                  onClick={() => setSelected(s.id)}
                  aria-pressed={selected === s.id}
                  className={`flex min-w-0 flex-1 gap-3 rounded-xl p-2.5 text-left transition-colors ${selected === s.id ? 'bg-teal-50' : 'hover:bg-ink/5'}`}
                >
                  <span
                    className="tabular grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 text-xs font-bold"
                    style={{ borderColor: s.person ? `var(--ink-${s.person})` : 'var(--color-ink)', color: s.person ? `var(--ink-${s.person})` : undefined }}
                  >
                    {i + 1}
                  </span>
                  <span className="min-w-0">
                    <span className="font-semibold">{s.name}</span>
                    <span className="ml-2 text-xs uppercase tracking-wide text-muted">{KIND_LABEL[s.kind]}</span>
                    {s.note && <span className={`block text-lg leading-snug ${s.person ? `hand-${s.person}` : 'text-[15px] text-ink/80'}`}>{s.note}</span>}
                  </span>
                </button>
                {canEdit && (
                  <button type="button" className="btn btn-ghost mt-1.5 !px-2.5 !py-1 text-xs opacity-70 group-hover:opacity-100" onClick={() => setSpotEditor({ spot: s })} aria-label={`Edit ${s.name}`}>
                    Edit
                  </button>
                )}
              </li>
            ))}
          </ol>
        </div>
      )}

      <SectionTitle>Photos</SectionTitle>
      {photos.length ? <Gallery photos={photos} /> : <EmptyNote>No photos yet. Photo uploads arrive with online sync.</EmptyNote>}

      {editing === 'place' && <PlaceEditor place={place} onClose={() => setEditing(null)} />}
      {editing === 'visited' && <MarkVisitedDialog place={place} onClose={() => setEditing(null)} />}
      {spotEditor && <SpotEditor place={place} spot={spotEditor.spot} onClose={() => setSpotEditor(null)} />}
    </Sheet>
  );
}

/** One person's review card, editable in place. */
function Hand({ place, person, review, canEdit }: { place: Place; person: Person; review?: { notes: string; review: string }; canEdit: boolean }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(review?.review ?? '');
  const [notes, setNotes] = useState(review?.notes ?? '');
  const cls = `hand-${person.key}`;
  const big = person.hand === 'kalam' ? 'text-[18px]' : 'text-[23px]';

  const start = () => {
    setText(review?.review ?? '');
    setNotes(review?.notes ?? '');
    setEditing(true);
  };
  const save = () => {
    saveReview(place.id, person.key, { review: text.trim(), notes: notes.trim() });
    setEditing(false);
  };

  return (
    <article className="card relative overflow-hidden p-5 pl-6">
      <span aria-hidden className="absolute inset-y-0 left-0 w-1.5" style={{ background: person.ink }} />
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold" style={{ color: person.ink }}>
          {person.name}
        </h3>
        {canEdit && !editing && (
          <button type="button" className="btn btn-ghost !px-2.5 !py-1 text-xs" onClick={start} aria-label={`Edit ${person.name}'s review`}>
            {review ? 'Edit' : 'Write'}
          </button>
        )}
      </div>
      {editing ? (
        <form
          className="mt-2 space-y-2"
          onSubmit={(e) => {
            e.preventDefault();
            save();
          }}
        >
          <TextArea rows={6} value={text} onChange={(e) => setText(e.target.value)} placeholder={`${person.name}'s review…`} aria-label={`${person.name}'s review`} autoFocus className={`${cls} ${big} !leading-snug`} />
          <TextArea rows={2} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="P.S. a short note (optional)" aria-label={`${person.name}'s note`} className={cls} />
          <div className="flex justify-end gap-2">
            <button type="button" className="btn btn-ghost" onClick={() => setEditing(false)}>
              Cancel
            </button>
            <button type="submit" className="btn btn-primary">
              Save
            </button>
          </div>
        </form>
      ) : (
        <>
          {review?.review ? (
            <p className={`${cls} ${big} mt-1 whitespace-pre-line leading-snug`}>{review.review}</p>
          ) : (
            <p className="mt-1 text-sm text-muted">Nothing written yet.</p>
          )}
          {review?.notes && <p className={`${cls} mt-3 text-base opacity-80`}>P.S. {review.notes}</p>}
        </>
      )}
    </article>
  );
}

function RatingsEditor({ place }: { place: Place }) {
  const data = useData();
  const people = data.settings.people;
  const rows = ratingsFor(data, place.id);
  return (
    <table className="w-full text-sm">
      <caption className="mb-2 text-left text-xs text-muted">Tap a dot to rate 1–5; tap it again to clear.</caption>
      <thead>
        <tr className="text-left text-xs">
          <th className="py-1 font-medium text-muted">Category</th>
          {people.map((p) => (
            <th key={p.key} className="py-1 text-center font-semibold" style={{ color: p.ink }}>
              {p.name}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {RATING_CATEGORIES.map((c) => {
          const r = rows.find((x) => x.category === c)!;
          return (
            <tr key={c} className="border-t border-line/70">
              <th scope="row" className="py-1.5 text-left font-normal">
                {CATEGORY_LABELS[c]}
              </th>
              {people.map((p) => (
                <td key={p.key} className="text-center">
                  <RatingInput value={p.key === 'a' ? r.a : r.b} onChange={(v) => setRating(place.id, p.key, c, v)} color={p.ink} label={`${p.name}: ${CATEGORY_LABELS[c]}`} />
                </td>
              ))}
            </tr>
          );
        })}
      </tbody>
    </table>
  );
}

function MapPlaceholder() {
  return <div className="h-full animate-pulse bg-line/60" aria-label="Loading map" />;
}

/** Mount children only once scrolled near, so MapLibre isn't loaded until needed. */
function LazyWhenVisible({ children, className }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  const [show, setShow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver((e) => e.some((x) => x.isIntersecting) && setShow(true), { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  return (
    <div ref={ref} className={className}>
      {show ? children : <MapPlaceholder />}
    </div>
  );
}
