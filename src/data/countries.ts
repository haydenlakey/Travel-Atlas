import raw from './countries.json';

export interface CountryInfo {
  iso3: string;
  iso2: string;
  name: string;
  longName: string;
  continent: string;
  subregion: string;
  label: [number, number]; // lng, lat
  sovereign: boolean;
}

export const COUNTRIES = raw as CountryInfo[];
const byIso3 = new Map(COUNTRIES.map((c) => [c.iso3, c]));
const byIso2 = new Map(COUNTRIES.filter((c) => c.iso2).map((c) => [c.iso2.toUpperCase(), c]));

export const countryByIso3 = (iso3: string) => byIso3.get(iso3);
export const countryByIso2 = (iso2: string) => byIso2.get(iso2.toUpperCase());
export const countryName = (iso3: string) => byIso3.get(iso3)?.name ?? iso3;
export const continentOf = (iso3: string) => byIso3.get(iso3)?.continent ?? 'Unknown';

/** The denominator for “percent of the world”: 193 UN members + 2 observer states. */
export const WORLD_COUNTRY_COUNT = 195;

export const CONTINENTS = [
  'Africa',
  'Antarctica',
  'Asia',
  'Europe',
  'North America',
  'Oceania',
  'South America',
] as const;
