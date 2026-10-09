import { useId, type ReactNode } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { useData } from '../store';
import { Sheet } from '../components/Sheet';
import { useTitle } from '../lib/hooks';
import { useAlmanacEntries, useAlmanacIndex } from '../almanac/data';
import { Flag } from '../almanac/Flag';
import { Radar } from '../almanac/Radar';
import { baselineScores, pct } from '../almanac/vibe';
import { useMatches } from '../almanac/useMatch';
import { FxLine, usd } from '../almanac/sections';
import type { AlmanacEntry } from '../almanac/types';
import { fmtCompact, fmtNum } from '../lib/format';
import { countryStatus, STATUS_LABEL } from '../lib/derived';

const COLOURS = ['#0d9488', '#ea580c'] as const; // validated pair: distinct under colour-blindness, ≥3:1 on white

export function ComparePage() {
  const [params, setParams] = useSearchParams();
  const a = params.get('a') ?? undefined;
  const b = params.get('b') ?? undefined;
  const { index, byKey } = useAlmanacIndex();
  const data = useData();
  const { matches } = useMatches();
  const [ea, eb] = useAlmanacEntries(a, b);
  const A = ea.entry;
  const B = eb.entry;
  useTitle(A && B ? `${A.name} vs ${B.name}` : 'Compare');

  const set = (slot: 'a' | 'b', key: string) => {
    const next = new URLSearchParams(params);
    if (key) next.set(slot, key);
    else next.delete(slot);
    setParams(next, { replace: true });
  };

  const dims = data.settings.vibeDimensions;
  const baseA = baselineScores(a ? byKey.get(a) : undefined, index);
  const baseB = baselineScores(b ? byKey.get(b) : undefined, index);

  const rows: [string, (e: AlmanacEntry) => ReactNode][] = [
    ['Our vibe match', (e) => pct(matches.get(e.key)?.both)],
    ['Status', (e) => STATUS_LABEL[countryStatus(data, e.key)]],
    ['Capital', (e) => e.basics.capital],
    ['Population', (e) => (e.basics.population ? fmtCompact(e.basics.population.value) : null)],
    ['Area', (e) => (e.basics.area ? `${fmtNum(e.basics.area)} km²` : null)],
    ['Density', (e) => (e.basics.density ? `${fmtNum(e.basics.density)} /km²` : null)],
    ['Languages', (e) => e.people.languages.join(', ')],
    ['Life expectancy', (e) => (e.people.lifeExpectancy ? `${e.people.lifeExpectancy.value.toFixed(1)} yrs` : null)],
    ['Median age', (e) => e.people.medianAge],
    ['Government', (e) => e.government.system],
    ['Head of state', (e) => e.government.headOfState],
    ['GDP', (e) => (e.economy.gdp ? usd(e.economy.gdp.value) : null)],
    ['GDP per person', (e) => (e.economy.gdpPerCapita ? `US$${fmtNum(e.economy.gdpPerCapita.value)}` : null)],
    ['Inflation', (e) => (e.economy.inflation ? `${e.economy.inflation.value.toFixed(1)}%` : null)],
    ['Unemployment', (e) => (e.economy.unemployment ? `${e.economy.unemployment.value.toFixed(1)}%` : null)],
    ['Currency', (e) => <FxLine code={e.economy.currencies[0]?.code} index={index} />],
    ['Drives on the', (e) => e.basics.drivingSide],
    ['Highest point', (e) => e.geography.highestPoint],
    ['UNESCO sites', (e) => e.curiosities.unescoSites],
    ['National dish', (e) => e.curiosities.dish],
  ];

  return (
    <Sheet wide head="Compare">
      <h1 className="display text-5xl">Compare</h1>
      <p className="mt-1 text-muted">Two countries, side by side.</p>

      <div className="mt-6 grid gap-3 sm:grid-cols-2">
        <Picker label="First country" value={a} onChange={(k) => set('a', k)} colour={COLOURS[0]} />
        <Picker label="Second country" value={b} onChange={(k) => set('b', k)} colour={COLOURS[1]} />
      </div>

      {A && B ? (
        <>
          <div className="mt-8 grid items-start gap-8 lg:grid-cols-[minmax(0,24rem)_1fr]">
            <div>
              <h2 className="mb-2 text-lg font-semibold">Vibe at a glance</h2>
              <Radar
                axes={dims.map((d) => ({ id: d.id, label: d.label }))}
                series={[
                  { key: 'a', label: A.name, colour: COLOURS[0], values: dims.map((d) => baseA[d.id] ?? null) },
                  { key: 'b', label: B.name, colour: COLOURS[1], values: dims.map((d) => baseB[d.id] ?? null) },
                ]}
              />
              <p className="mt-2 text-xs text-muted">Baseline scores (editorial; affordability from World Bank price levels).</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[30rem] text-sm">
                <thead>
                  <tr className="border-b border-line text-left">
                    <th className="w-36 py-2 text-xs font-medium text-muted" />
                    {[A, B].map((e, i) => (
                      <th key={e.key} className="py-2 pr-3">
                        <Link to={`/country/${e.key}`} className="flex items-center gap-2 font-semibold hover:underline">
                          <span className="inline-block h-2.5 w-2.5 rounded-full" style={{ background: COLOURS[i] }} aria-hidden />
                          <Flag code={e.iso2} width={20} />
                          {e.name}
                        </Link>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map(([label, get]) => (
                    <tr key={label} className="border-b border-line/70 align-top">
                      <th scope="row" className="py-2 pr-3 text-left text-xs font-medium text-muted">
                        {label}
                      </th>
                      <td className="py-2 pr-3">{get(A) ?? '—'}</td>
                      <td className="py-2 pr-3">{get(B) ?? '—'}</td>
                    </tr>
                  ))}
                  <tr className="align-top">
                    <th scope="row" className="py-2 pr-3 text-left text-xs font-medium text-muted">
                      Vibe scores
                    </th>
                    {[baseA, baseB].map((s, i) => (
                      <td key={i} className="py-2 pr-3">
                        <ul className="space-y-0.5 text-xs">
                          {dims.map((d) => (
                            <li key={d.id} className="flex justify-between gap-3">
                              <span className="text-muted">{d.label}</span>
                              <span className="tabular font-medium">{s[d.id] == null ? '—' : s[d.id]!.toFixed(1)}</span>
                            </li>
                          ))}
                        </ul>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        <p className="mt-8 rounded-xl border border-dashed border-line px-4 py-8 text-center text-muted">
          {(a && ea.loading) || (b && eb.loading) ? 'Opening the almanacs…' : 'Pick two countries to compare them.'}
        </p>
      )}
    </Sheet>
  );
}

function Picker({ label, value, onChange, colour }: { label: string; value?: string; onChange: (k: string) => void; colour: string }) {
  const { index, byKey } = useAlmanacIndex();
  const id = useId();
  const current = value ? byKey.get(value) : undefined;
  return (
    <label className="card flex items-center gap-3 px-4 py-3">
      <span className="h-3 w-3 shrink-0 rounded-full" style={{ background: colour }} aria-hidden />
      <span className="sr-only">{label}</span>
      <Flag code={current?.f} width={24} />
      <input
        list={id}
        defaultValue={current?.n ?? ''}
        key={current?.k ?? 'none'}
        placeholder={label}
        className="min-w-0 flex-1 bg-transparent text-lg font-semibold outline-none placeholder:font-normal placeholder:text-faint"
        onChange={(e) => {
          const hit = index?.countries.find((c) => c.n.toLowerCase() === e.target.value.trim().toLowerCase());
          if (hit) onChange(hit.k);
        }}
      />
      <datalist id={id}>
        {index?.countries
          .slice()
          .sort((x, y) => x.n.localeCompare(y.n))
          .map((c) => <option key={c.k} value={c.n} />)}
      </datalist>
    </label>
  );
}
