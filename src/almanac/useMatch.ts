import { useMemo } from 'react';
import { useData } from '../store';
import { useAlmanacIndex } from './data';
import { matchDomain, matchFor, rampColour, type Match } from './vibe';
import { visitedCountries } from '../lib/derived';

/** Our-vibe match for every country in the index. */
export function useMatches(): { matches: Map<string, Match>; ready: boolean } {
  const data = useData();
  const { index } = useAlmanacIndex();
  const matches = useMemo(() => {
    const out = new Map<string, Match>();
    if (!index) return out;
    for (const row of index.countries) out.set(row.k, matchFor(data, row, index));
    return out;
  }, [data, index]);
  return { matches, ready: !!index };
}

/** Fill colours for the globe's match mode (unvisited countries only), plus the domain shown in the legend. */
export function useMatchShades(enabled: boolean): Map<string, string> | null {
  const { matches, ready } = useMatches();
  const data = useData();
  return useMemo(() => {
    if (!enabled || !ready) return null;
    const visited = visitedCountries(data);
    const vals = [...matches.entries()].filter(([k, m]) => !visited.has(k) && m.both != null).map(([, m]) => m.both!);
    const [lo, hi] = matchDomain(vals);
    const out = new Map<string, string>();
    for (const [k, m] of matches) if (!visited.has(k) && m.both != null) out.set(k, rampColour((m.both - lo) / (hi - lo)));
    return out;
  }, [enabled, ready, matches, data]);
}

export function useMatchDomain(): [number, number] | null {
  const { matches, ready } = useMatches();
  const data = useData();
  return useMemo(() => {
    if (!ready) return null;
    const visited = visitedCountries(data);
    return matchDomain([...matches.entries()].filter(([k, m]) => !visited.has(k) && m.both != null).map(([, m]) => m.both!));
  }, [matches, ready, data]);
}
