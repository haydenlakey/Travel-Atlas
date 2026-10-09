import { Fragment, type ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { useAtlas, useData } from '../store';
import type { PersonKey } from '../data/types';
import { countryName, countryByIso3 } from '../data/countries';
import { fmtCompact, fmtNum } from '../lib/format';
import type { AlmanacEntry, AlmanacIndex, Measured } from './types';
import { Radar } from './Radar';
import { VibeIcon } from './VibeIcon';
import { baselineScores, effectiveScores, matchScore, pct, personScores, type Scores } from './vibe';
import { useAlmanacIndex } from './data';

/* ------------------------------ small pieces ------------------------------ */

export function StatTile({ label, value, note }: { label: string; value: ReactNode; note?: ReactNode }) {
  return (
    <div className="card px-4 py-3">
      <div className="kicker">{label}</div>
      <div className="tabular mt-1 text-xl font-semibold leading-tight text-ink">{value}</div>
      {note && <div className="mt-0.5 text-xs text-muted">{note}</div>}
    </div>
  );
}

export type Fact = [label: string, value: ReactNode, note?: ReactNode];

export function FactList({ facts }: { facts: Fact[] }) {
  const shown = facts.filter(([, v]) => v != null && v !== '' && !(Array.isArray(v) && !v.length));
  if (!shown.length) return <p className="text-sm text-muted">Nothing recorded.</p>;
  return (
    <dl className="grid grid-cols-1 gap-x-8 sm:grid-cols-[minmax(9rem,auto)_1fr]">
      {shown.map(([label, value, note]) => (
        <Fragment key={label}>
          <dt className="border-t border-line pt-2.5 text-sm text-muted sm:pb-2.5">{label}</dt>
          <dd className="pb-2.5 text-[15px] text-ink sm:border-t sm:border-line sm:pt-2.5">
            {value}
            {note && <span className="ml-2 text-xs text-faint">{note}</span>}
          </dd>
        </Fragment>
      ))}
    </dl>
  );
}

export const measured = (m: Measured | null | undefined, fmt: (v: number) => string) =>
  m ? (
    <>
      {fmt(m.value)} <span className="text-xs text-faint">({m.year})</span>
    </>
  ) : null;

export const usd = (v: number) => `US$${fmtCompact(v)}`;

export function BorderLinks({ isos }: { isos: string[] }) {
  if (!isos.length) return null;
  return (
    <span className="flex flex-wrap gap-1.5">
      {isos.map((k) =>
        countryByIso3(k) ? (
          <Link key={k} to={`/country/${k}`} className="chip hover:bg-teal-50 hover:text-teal-800">
            {countryName(k)}
          </Link>
        ) : (
          <span key={k} className="chip">
            {k}
          </span>
        ),
      )}
    </span>
  );
}

/** Exchange rate to South African rand, from the cached daily rates. */
export function FxLine({ code, index }: { code?: string; index: AlmanacIndex | null }) {
  if (!code || !index) return null;
  if (code === 'ZAR') return <span>That’s home money.</span>;
  const perZar = index.fx.rates[code];
  if (!perZar) return <span className="text-muted">No free rate available for {code}.</span>;
  const zarPerUnit = 1 / perZar;
  return (
    <span>
      1 {code} = <strong className="tabular">R{zarPerUnit >= 100 ? fmtNum(zarPerUnit) : zarPerUnit.toFixed(zarPerUnit < 0.1 ? 4 : 2)}</strong>
      <span className="ml-2 text-xs text-faint">
        R100 = {fmtNum(100 * perZar, perZar * 100 < 10 ? 2 : 0)} {code} · as of {index.fx.date}
      </span>
    </span>
  );
}

/* ------------------------------ vibe ------------------------------ */

export function VibePanel({ entry, visited }: { entry: AlmanacEntry; visited: boolean }) {
  const data = useData();
  const { index, byKey } = useAlmanacIndex();
  const dims = data.settings.vibeDimensions;
  const people = data.settings.people;
  const base: Scores = baselineScores(byKey.get(entry.key), index);
  const a = personScores(data, entry.key, 'a');
  const b = personScores(data, entry.key, 'b');
  const eff = effectiveScores(base, a, b, dims);
  const matchA = matchScore(eff, data.settings.vibeWeights.a, dims);
  const matchB = matchScore(eff, data.settings.vibeWeights.b, dims);
  const hasA = Object.keys(a).length > 0;
  const hasB = Object.keys(b).length > 0;
  const ratio = entry.vibe.affordRatio;
  const ratioSource = entry.vibe.affordSource;

  const series = [
    { key: 'base', label: 'Baseline (editorial)', colour: '#667085', dashed: true, values: dims.map((d) => base[d.id] ?? null) },
    ...(hasA ? [{ key: 'a', label: people[0].name, colour: people[0].ink, values: dims.map((d) => a[d.id] ?? null) }] : []),
    ...(hasB ? [{ key: 'b', label: people[1].name, colour: people[1].ink, values: dims.map((d) => b[d.id] ?? null) }] : []),
  ];

  return (
    <div className="grid items-start gap-8 lg:grid-cols-[minmax(0,26rem)_1fr]">
      <div>
        <div className="mb-3 flex flex-wrap gap-2">
          <span className="chip !bg-orange-100 !text-orange-900">
            Our vibe: <strong>{pct(matchA != null && matchB != null ? (matchA + matchB) / 2 : (matchA ?? matchB))}</strong>
          </span>
          <span className="chip" style={{ color: people[0].ink }}>
            {people[0].name}: {pct(matchA)}
          </span>
          <span className="chip" style={{ color: people[1].ink }}>
            {people[1].name}: {pct(matchB)}
          </span>
        </div>
        <Radar axes={dims.map((d) => ({ id: d.id, label: d.label }))} series={series} />
        <p className="mt-3 text-xs text-muted">
          Baseline scores are <strong>editorial estimates</strong> written for this atlas, except affordability, which comes from World Bank price
          levels relative to South Africa
          {ratio != null && (
            <>
              {' '}
              (here: <strong>{describeRatio(ratio)}</strong>{ratioSource?.startsWith('estimated') ? `, ${ratioSource}` : ''})
            </>
          )}
          . Match percentages weight each dimension by how much each of you cares (<Link to="/settings" className="underline">settings</Link>).
        </p>
      </div>

      <VibeTable entryKey={entry.key} base={base} a={a} b={b} visited={visited} />
    </div>
  );
}

function describeRatio(r: number) {
  const d = Math.round((r - 1) * 100);
  if (Math.abs(d) < 5) return 'about the same as home';
  return d > 0 ? `about ${d}% pricier than home` : `about ${-d}% cheaper than home`;
}

/** The numbers behind the radar, and where each of us records our own scores. */
function VibeTable({ entryKey, base, a, b, visited }: { entryKey: string; base: Scores; a: Scores; b: Scores; visited: boolean }) {
  const data = useData();
  const upsert = useAtlas((s) => s.upsert);
  const remove = useAtlas((s) => s.remove);
  const people = data.settings.people;

  const setScore = (person: PersonKey, dimension: string, raw: string) => {
    const existing = data.vibeRatings.find((r) => r.iso3 === entryKey && r.person === person && r.dimension === dimension);
    if (raw === '') {
      if (existing) remove('vibeRatings', existing.id);
      return;
    }
    const score = Math.max(0, Math.min(10, Number(raw)));
    upsert('vibeRatings', { id: existing?.id ?? crypto.randomUUID(), iso3: entryKey, person, dimension, score });
  };

  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[22rem] text-sm">
        <caption className="mb-2 text-left text-xs text-muted">
          Scores out of 10.{' '}
          {visited ? 'You’ve been here, so you can each add your own.' : 'Once you’ve been, you can each add your own scores here.'}
        </caption>
        <thead>
          <tr className="border-b border-line text-left text-xs text-muted">
            <th className="py-2 font-medium">Dimension</th>
            <th className="py-2 text-right font-medium">Baseline</th>
            <th className="py-2 text-right font-medium" style={{ color: people[0].ink }}>
              {people[0].name}
            </th>
            <th className="py-2 text-right font-medium" style={{ color: people[1].ink }}>
              {people[1].name}
            </th>
          </tr>
        </thead>
        <tbody>
          {data.settings.vibeDimensions.map((d) => (
            <tr key={d.id} className="border-b border-line/70">
              <th scope="row" className="py-2 text-left font-normal">
                <span className="flex items-center gap-2">
                  <VibeIcon id={d.id} className="text-muted" />
                  {d.label}
                </span>
              </th>
              <td className="tabular py-2 text-right text-muted">{base[d.id] == null ? '—' : base[d.id]!.toFixed(1)}</td>
              {(['a', 'b'] as const).map((p) => {
                const val = (p === 'a' ? a : b)[d.id];
                return (
                  <td key={p} className="py-1.5 text-right">
                    {visited ? (
                      <input
                        type="number"
                        min={0}
                        max={10}
                        step={1}
                        inputMode="numeric"
                        aria-label={`${people[p === 'a' ? 0 : 1].name}'s score for ${d.label}`}
                        value={val ?? ''}
                        onChange={(e) => setScore(p, d.id, e.target.value)}
                        className="tabular w-14 rounded-md border border-line bg-white px-2 py-1 text-right font-semibold focus:border-teal-500"
                        style={{ color: people[p === 'a' ? 0 : 1].ink }}
                        placeholder="—"
                      />
                    ) : (
                      <span className="tabular text-faint">{val ?? '—'}</span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/* ------------------------------ history & timeline ------------------------------ */

export function HistoryEssay({ history }: { history: NonNullable<AlmanacEntry['history']> }) {
  const paragraphs = history.paragraphs.length ? history.paragraphs : history.background ? [history.background] : [];
  if (!paragraphs.length) return <p className="text-sm text-muted">No history text available.</p>;
  const fromWiki = history.paragraphs.length > 0;
  return (
    <div>
      <div className="essay text-[16.5px] leading-[1.7] text-ink/90 md:columns-2 md:gap-10">
        {paragraphs.map((p, i) => (
          <p key={i} className={`mb-4 ${i === 0 ? 'drop-cap' : ''}`}>
            {p}
          </p>
        ))}
      </div>
      <p className="mt-2 border-t border-line pt-3 text-xs text-muted">
        {fromWiki ? (
          <>
            Adapted (shortened) from the Wikipedia article{' '}
            <a href={history.url ?? '#'} target="_blank" rel="noreferrer" className="font-medium text-teal-700 underline">
              “{history.title}”
            </a>
            , by its contributors, licensed under{' '}
            <a href="https://creativecommons.org/licenses/by-sa/4.0/" target="_blank" rel="noreferrer" className="underline">
              CC BY-SA 4.0
            </a>
            . Read the full article for the whole story.
          </>
        ) : (
          <>From the CIA World Factbook (public domain).</>
        )}
      </p>
    </div>
  );
}

export function Timeline({ items }: { items: [string, string][] }) {
  if (!items.length) return null;
  return (
    <ol className="relative grid gap-0 md:grid-flow-col md:auto-cols-fr md:gap-3">
      {/* the line */}
      <span aria-hidden className="absolute bottom-2 left-[7px] top-2 w-px bg-line md:bottom-auto md:left-2 md:right-2 md:top-[7px] md:h-px md:w-auto" />
      {items.map(([year, event], i) => (
        <li key={i} className="relative pb-5 pl-7 md:pb-0 md:pl-0 md:pt-7">
          <span
            aria-hidden
            className={`absolute left-0 top-1 h-[15px] w-[15px] rounded-full border-2 bg-white md:top-0 ${i === items.length - 1 ? 'border-teal-600 bg-teal-50' : 'border-ink/70'}`}
          />
          <div className="tabular text-sm font-semibold text-ink">{year}</div>
          <div className="text-sm leading-snug text-muted">{event}</div>
        </li>
      ))}
    </ol>
  );
}
