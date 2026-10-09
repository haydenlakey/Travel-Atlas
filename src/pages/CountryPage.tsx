import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { useData } from '../store';
import { loadWorld, type World } from '../lib/geo';
import { countryByIso3, countryName } from '../data/countries';
import { Plate } from '../plate/Plate';
import { EmptyNote, SectionTitle, Sheet } from '../components/Sheet';
import { countryStatus, firstVisit, placeScore, plateNumbers, STATUS_LABEL, tripsForPlace, visitsFor } from '../lib/derived';
import { fmtCompact, fmtNum, fmtRange, roman } from '../lib/format';
import { useTitle } from '../lib/hooks';
import { useAlmanacEntry, useAlmanacIndex } from '../almanac/data';
import { flagSvgUrl } from '../almanac/flagUrls';
import { BorderLinks, FactList, FxLine, HistoryEssay, measured, StatTile, Timeline, usd, VibePanel } from '../almanac/sections';
import { useMatches } from '../almanac/useMatch';
import { pct } from '../almanac/vibe';
import { globeBus } from '../globe/bus';
import { Pips } from '../components/Ratings';

const SECTIONS = [
  ['map', 'Map'],
  ['vibe', 'Vibe'],
  ['basics', 'Basics'],
  ['people', 'People'],
  ['government', 'Government'],
  ['economy', 'Economy'],
  ['geography', 'Geography'],
  ['curiosities', 'Curiosities'],
  ['history', 'History'],
] as const;

export function CountryPage() {
  const { iso3 = '' } = useParams();
  const navigate = useNavigate();
  const data = useData();
  const info = countryByIso3(iso3);
  const { entry, loading } = useAlmanacEntry(info ? iso3 : undefined);
  const { index } = useAlmanacIndex();
  const { matches } = useMatches();
  const [world, setWorld] = useState<World | null>(null);
  useTitle(entry?.name ?? info?.name ?? 'Unknown land');

  useEffect(() => {
    loadWorld().then(setWorld, () => undefined);
  }, []);

  if (!info) {
    return (
      <Sheet>
        <EmptyNote>No such country in our gazetteer. Perhaps it sank.</EmptyNote>
      </Sheet>
    );
  }

  const status = countryStatus(data, iso3);
  const plateNo = plateNumbers(data).get(iso3);
  const match = matches.get(iso3);
  const places = data.places
    .filter((p) => p.iso3 === iso3)
    .sort((a, b) => (firstVisit(data, a.id) ?? '9').localeCompare(firstVisit(data, b.id) ?? '9'));
  const name = entry?.name ?? info.name;
  const flag = flagSvgUrl(entry ? entry.iso2 : undefined);
  const e = entry;

  return (
    <Sheet wide head={plateNo ? `Plate ${roman(plateNo)}` : 'Almanac'}>
      {/* ---- Header ---- */}
      <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="flex items-start gap-4">
          {flag ? (
            <img src={flag} alt={`Flag of ${name}`} className="mt-1 h-12 w-16 shrink-0 rounded-md object-cover shadow-[0_0_0_1px_rgba(0,0,0,0.08)] md:h-16 md:w-[5.33rem]" />
          ) : (
            <span className="mt-1 h-12 w-16 shrink-0 rounded-md bg-line" aria-hidden />
          )}
          <div className="min-w-0">
            <p className="kicker">
              {info.continent}
              {e?.subregion && e.subregion !== info.continent ? ` · ${e.subregion}` : ''}
            </p>
            <h1 className="display text-5xl text-ink md:text-6xl">{name}</h1>
            {e && e.officialName !== name && <p className="mt-1 text-muted">{e.officialName}</p>}
            <div className="mt-3 flex flex-wrap gap-2">
              <span className={`chip ${STATUS_CHIP[status]}`}>{STATUS_LABEL[status]}</span>
              {plateNo && <span className="chip">Plate {roman(plateNo)}</span>}
              {e?.unMember && <span className="chip">UN member</span>}
              {e?.basics.landlocked && <span className="chip">Landlocked</span>}
              {match?.both != null && <span className="chip !bg-orange-100 !text-orange-900">Our vibe {pct(match.both)}</span>}
            </div>
          </div>
        </div>
        <div className="flex flex-wrap gap-2 print:hidden">
          <Link to={`/compare?a=${iso3}`} className="btn btn-ghost">
            Compare…
          </Link>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => {
              navigate('/');
              globeBus.emit({ type: 'fly', lat: info.label[1], lng: info.label[0], altitude: 1.5 });
            }}
          >
            Show on globe
          </button>
        </div>
      </header>

      {e?.status && <p className="mt-5 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">{e.status}</p>}

      {/* ---- Section nav ---- */}
      <nav aria-label="On this page" className="sticky top-[calc(3.6rem+env(safe-area-inset-top))] z-10 -mx-4 mt-6 overflow-x-auto bg-paper/90 px-4 py-2 backdrop-blur sm:-mx-8 sm:px-8 md:-mx-12 md:px-12 print:hidden">
        <ul className="flex gap-1.5 whitespace-nowrap">
          {SECTIONS.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`} className="chip hover:bg-ink hover:text-white" onClick={(ev) => jump(ev, id)}>
                {label}
              </a>
            </li>
          ))}
          {places.length > 0 && (
            <li>
              <a href="#ours" className="chip !bg-teal-50 !text-teal-800 hover:!bg-teal-600 hover:!text-white" onClick={(ev) => jump(ev, 'ours')}>
                Our places
              </a>
            </li>
          )}
        </ul>
      </nav>

      {/* ---- At a glance ---- */}
      <div className="mt-4 grid grid-cols-2 gap-3 md:grid-cols-4">
        <StatTile label="Capital" value={e?.basics.capital ?? '—'} />
        <StatTile label="Population" value={e?.basics.population ? fmtCompact(e.basics.population.value) : '—'} note={e?.basics.population ? `as of ${e.basics.population.year}` : undefined} />
        <StatTile label="Area" value={e?.basics.area ? `${fmtNum(e.basics.area)} km²` : '—'} note={e?.basics.density ? `${fmtNum(e.basics.density)} people per km²` : undefined} />
        <StatTile
          label="Money"
          value={e?.economy.currencies[0] ? `${e.economy.currencies[0].name}` : '—'}
          note={<FxLine code={e?.economy.currencies[0]?.code} index={index} />}
        />
      </div>

      {loading && !e && <p className="mt-6 animate-pulse text-sm text-muted">Opening the almanac…</p>}

      {/* ---- Map ---- */}
      <SectionTitle id="map" sub={places.length ? 'Our places, routes and home, on a map centred on the country.' : 'Drawn dashed until we visit.'}>
        Map
      </SectionTitle>
      <div className="card overflow-hidden p-2 sm:p-3">
        {world ? <Plate iso3={iso3} world={world} data={data} plateNo={plateNo} /> : <div className="aspect-[1000/760] animate-pulse rounded-xl bg-line/60" />}
      </div>
      <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted" aria-label="Map legend">
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full border-2 border-ink bg-white" /> City we’ve visited
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-3 rounded-full border-2 border-dashed border-amber-700 bg-white" /> Wishlist
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block w-5 border-t-2 border-dashed border-ink" /> Our route
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block w-5 border-t-2 border-dotted border-violet-600" /> To and from home
        </li>
        <li className="flex items-center gap-1.5">
          <span className="inline-block h-3 w-4 rounded-sm border border-teal-600 bg-teal-100" /> Visited country
        </li>
      </ul>

      {places.length > 0 && <OurPlaces iso3={iso3} />}

      {e && (
        <>
          <SectionTitle id="vibe" sub="Is this place for us? Baseline estimates, our own scores, and how well it matches what we care about.">
            Vibe
          </SectionTitle>
          <VibePanel entry={e} visited={status === 'visited'} />

          <div className="mt-2 grid gap-x-12 lg:grid-cols-2">
            <section>
              <SectionTitle id="basics">Basics</SectionTitle>
              <FactList
                facts={[
                  ['Official name', e.officialName],
                  ['Native name', e.nativeName && e.nativeName !== e.name ? e.nativeName : null],
                  ['Capital', e.basics.capital],
                  ['Largest cities', e.basics.largestCities.length ? e.basics.largestCities.join(', ') : null],
                  ['Population', measured(e.basics.population, (v) => fmtNum(v))],
                  ['Area', e.basics.area ? `${fmtNum(e.basics.area)} km²` : null],
                  ['Density', e.basics.density ? `${fmtNum(e.basics.density, 1)} people per km²` : null],
                  ['Region', [e.region, e.subregion].filter(Boolean).join(' · ')],
                  ['Borders', e.basics.borders.length ? <BorderLinks isos={e.basics.borders} /> : e.basics.landlocked === false ? 'None by land' : null],
                  ['Time zones', e.basics.timezones.length ? e.basics.timezones.join(', ') : null],
                  ['Calling code', e.basics.callingCode],
                  ['Drives on the', e.basics.drivingSide],
                ]}
              />
            </section>
            <section>
              <SectionTitle id="people">People</SectionTitle>
              <FactList
                facts={[
                  ['Demonym', e.people.demonym],
                  ['Languages', e.people.languages.length ? e.people.languages.join(', ') : null],
                  ['Language detail', e.people.languagesDetail],
                  ['Religions', e.people.religions],
                  ['Life expectancy', measured(e.people.lifeExpectancy, (v) => `${v.toFixed(1)} years`)],
                  ['Median age', e.people.medianAge],
                ]}
              />
              <SectionTitle id="government">Government</SectionTitle>
              <FactList
                facts={[
                  ['System', e.government.system],
                  ['Head of state', e.government.headOfState, e.government.headOfState ? `as of ${e.government.leadersAsOf}` : undefined],
                  ['Head of government', e.government.headOfGovernment, e.government.headOfGovernment ? `as of ${e.government.leadersAsOf}` : undefined],
                  ['Independence', e.government.independence],
                  ['National colours', e.government.nationalColours],
                ]}
              />
            </section>
            <section>
              <SectionTitle id="economy">Economy</SectionTitle>
              <FactList
                facts={[
                  ['Currency', e.economy.currencies.map((c) => `${c.name} (${c.code}${c.symbol ? `, ${c.symbol}` : ''})`).join('; ') || null],
                  ['To rand', <FxLine code={e.economy.currencies[0]?.code} index={index} />],
                  ['GDP', measured(e.economy.gdp, usd)],
                  ['GDP per person', measured(e.economy.gdpPerCapita, (v) => `US$${fmtNum(v)}`)],
                  ['Inflation', measured(e.economy.inflation, (v) => `${v.toFixed(1)}%`)],
                  ['Unemployment', measured(e.economy.unemployment, (v) => `${v.toFixed(1)}%`)],
                  ['Main industries', e.economy.industries],
                  ['Main exports', e.economy.exports],
                ]}
              />
            </section>
            <section>
              <SectionTitle id="geography">Geography</SectionTitle>
              <FactList
                facts={[
                  ['Highest point', e.geography.highestPoint],
                  ['Longest river', e.geography.longestRiver ? `${e.geography.longestRiver.name} (${fmtNum(e.geography.longestRiver.km)} km)` : null],
                  ['Climate', e.geography.climate],
                  ['Terrain', e.geography.terrain],
                  ['Coastline', e.geography.coastline],
                  ['Notable features', e.geography.features.length ? e.geography.features.join(' · ') : null],
                  ['Natural hazards', e.geography.naturalHazards],
                ]}
              />
            </section>
          </div>

          <SectionTitle id="curiosities">Curiosities</SectionTitle>
          <div className="grid gap-4 md:grid-cols-3">
            <StatTile label="National dish" value={<span className="text-base">{e.curiosities.dish ?? '—'}</span>} note="our pick" />
            <StatTile label="National symbols" value={<span className="text-base">{e.government.nationalSymbols ?? '—'}</span>} />
            <StatTile
              label="UNESCO World Heritage sites"
              value={e.curiosities.unescoSites}
              note={e.curiosities.unescoExamples.length ? e.curiosities.unescoExamples.slice(0, 3).join(' · ') : undefined}
            />
          </div>
          {e.curiosities.facts.length > 0 && (
            <ul className="mt-4 grid gap-3 md:grid-cols-2">
              {e.curiosities.facts.map((f, i) => (
                <li key={i} className="card flex gap-3 px-4 py-3 text-[15px]">
                  <span className="text-lg leading-none text-teal-600" aria-hidden>
                    ✦
                  </span>
                  {f}
                </li>
              ))}
            </ul>
          )}

          <SectionTitle id="history" sub="A brief history, and the dates that shaped it.">
            History
          </SectionTitle>
          {e.timeline.length > 0 && (
            <div className="card mb-6 px-5 py-5">
              <h3 className="kicker mb-4">Key dates</h3>
              <Timeline items={e.timeline} />
            </div>
          )}
          {e.history ? <HistoryEssay history={e.history} /> : <EmptyNote>No history text available.</EmptyNote>}

          <Sources entry={e} />
        </>
      )}
      {!loading && !e && <EmptyNote>The almanac has no entry for {countryName(iso3)} yet.</EmptyNote>}
    </Sheet>
  );
}

const STATUS_CHIP = {
  visited: '!bg-teal-100 !text-teal-900',
  wishlist: '!bg-amber-100 !text-amber-900',
  home: '!bg-violet-100 !text-violet-900',
  unexplored: '',
} as const;

function jump(ev: React.MouseEvent, id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  ev.preventDefault();
  el.scrollIntoView({ behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth', block: 'start' });
}

function OurPlaces({ iso3 }: { iso3: string }) {
  const data = useData();
  const places = data.places.filter((p) => p.iso3 === iso3);
  return (
    <section>
      <SectionTitle id="ours">Our places</SectionTitle>
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {places.map((p) => {
          const visits = visitsFor(data, p.id);
          const trip = tripsForPlace(data, p.id)[0];
          const score = placeScore(data, p.id);
          const wish = p.status === 'wishlist';
          return (
            <li key={p.id}>
              <Link to={`/city/${p.id}`} className={`card block px-4 py-3 transition hover:-translate-y-0.5 hover:shadow-md ${wish ? 'border-dashed border-amber-300' : ''}`}>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-lg font-semibold">{p.city}</span>
                  {score != null && <Pips value={score} size={12} />}
                </div>
                <div className="text-sm text-muted">
                  {wish
                    ? `Wishlist · ${p.wishReason ?? ''}`
                    : `${visits.length ? fmtRange(visits[0].startDate, visits[visits.length - 1].endDate) : 'undated'}${trip ? ` · ${trip.name}` : ''}`}
                </div>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

function Sources({ entry }: { entry: NonNullable<ReturnType<typeof useAlmanacEntry>['entry']> }) {
  return (
    <footer className="mt-12 border-t border-line pt-4 text-xs leading-relaxed text-muted">
      <p>
        <strong className="text-ink">Sources.</strong> Country facts:{' '}
        <a className="underline" href="https://github.com/mledoze/countries" target="_blank" rel="noreferrer">
          mledoze/countries
        </a>{' '}
        (ODbL) and the CIA World Factbook (public domain). Economy and population: World Bank. Leaders, time zones and driving side: Wikidata (CC0).
        Heritage sites: UNESCO World Heritage List. Exchange rates: Frankfurter (ECB) and fawazahmed0/currency-api. Dish, facts, key dates, notable
        features and baseline vibe scores are our own editorial notes.
      </p>
      <p className="mt-1">
        Snapshot built {entry.builtAt}
        {entry.live?.economy && ` · economy refreshed ${entry.live.economy}`}
        {entry.live?.leaders && ` · leaders refreshed ${entry.live.leaders}`}
        {entry.live?.history && ` · history refreshed ${entry.live.history}`}.
      </p>
    </footer>
  );
}
