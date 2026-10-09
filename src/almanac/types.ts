// Shapes of the bundled almanac snapshot (see scripts/build-almanac.mjs).

export interface Measured {
  value: number;
  year: string;
}

export interface AlmanacIndexRow {
  k: string; // Natural Earth key
  n: string; // name
  f: string; // ISO2 lower-case, for the flag
  c: string | null; // capital
  p: number | null; // population
  r: string; // sub-region
  s: 0 | 1; // has a status note (territory/disputed)
  v: (number | null)[]; // baseline vibe scores, in index.vibeKeys order
  cur: string | null; // main currency code
}

export interface AlmanacIndex {
  builtAt: string;
  fx: { date: string; rates: Record<string, number> }; // units per 1 ZAR
  vibeKeys: string[];
  countries: AlmanacIndexRow[];
}

export interface AlmanacEntry {
  key: string;
  iso: string;
  iso2: string;
  name: string;
  officialName: string;
  nativeName?: string;
  status: string | null;
  independent: boolean;
  unMember: boolean;
  region: string;
  subregion: string;
  continent: string;
  basics: {
    capital: string | null;
    largestCities: string[];
    population: Measured | null;
    area: number | null;
    density: number | null;
    borders: string[];
    timezones: string[];
    callingCode: string | null;
    drivingSide: 'left' | 'right' | null;
    landlocked: boolean | null;
  };
  people: {
    languages: string[];
    languagesDetail?: string;
    religions?: string;
    demonym: string | null;
    lifeExpectancy: Measured | null;
    medianAge?: string;
  };
  government: {
    system?: string;
    headOfState: string | null;
    headOfGovernment: string | null;
    leadersAsOf: string;
    executiveNote?: string;
    independence?: string;
    nationalSymbols?: string;
    nationalColours?: string;
  };
  economy: {
    currencies: { code: string; name: string; symbol?: string }[];
    gdp: Measured | null;
    gdpPerCapita: Measured | null;
    inflation: Measured | null;
    unemployment: Measured | null;
    industries?: string;
    exports?: string;
    priceLevel: Measured | null;
  };
  geography: {
    highestPoint?: string;
    longestRiver: { name: string; km: number } | null;
    climate?: string;
    terrain?: string;
    coastline?: string;
    naturalHazards?: string;
    note?: string;
    features: string[];
  };
  curiosities: {
    dish: string | null;
    unescoSites: number;
    unescoExamples: string[];
    facts: string[];
  };
  history: { title: string | null; url: string | null; paragraphs: string[]; background?: string } | null;
  timeline: [string, string][];
  vibe: { [dimension: string]: number | string | null; affordRatio: number | null; affordSource: string | null };
  sources: { factbook: boolean; worldBank: boolean; wikipedia: boolean; curated: boolean };
  builtAt: string;
  /** Set when a live refresh succeeded: ISO dates per refreshed section. */
  live?: Partial<Record<'fx' | 'economy' | 'leaders' | 'history', string>>;
}
