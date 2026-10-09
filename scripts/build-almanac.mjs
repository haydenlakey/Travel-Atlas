// Builds the bundled almanac snapshot (all free, keyless sources).
//   node scripts/build-almanac.mjs            (uses cached downloads where present)
//   node scripts/build-almanac.mjs --refresh  (re-downloads everything)
//   node scripts/build-almanac.mjs --cached-wiki-only  (quick: skip Wikipedia pages not yet downloaded)
//
// Sources
//   mledoze/countries (ODbL)        names, codes, capital, borders, languages, currencies, calling codes …
//                                   (the dataset REST Countries was built on; REST Countries v5 now needs an account)
//   CIA World Factbook (public domain, via factbook/factbook.json)
//                                   religions, median age, government type, independence, climate, coastline,
//                                   elevation, industries, exports, national symbols, major cities
//   World Bank API                  population, GDP, GDP/capita, inflation, unemployment, life expectancy, price levels
//   Wikidata SPARQL (CC0)           heads of state & government, driving side, time zones, UNESCO sites, longest river
//   Wikipedia (CC BY-SA 4.0)        "History of …" text, shortened
//   Frankfurter + fawazahmed0/currency-api   exchange rates to ZAR
//   data/almanac/*.json             our own curated notes (dishes, facts, timelines, editorial vibe scores)
//
// Outputs
//   public/almanac/index.json       tiny per-country summary for instant hover cards
//   public/almanac/c/<KEY>.json     the full almanac entry for one country
import { mkdir, readFile, writeFile, readdir } from 'node:fs/promises';
import { existsSync } from 'node:fs';

const REFRESH = process.argv.includes('--refresh');
const CACHED_WIKI_ONLY = process.argv.includes('--cached-wiki-only');
const CACHE = 'scripts/.cache/almanac';
const UA = 'OurAtlas/1.0 (private travel atlas build script; contact via GitHub)';
await mkdir(`${CACHE}/factbook`, { recursive: true });
await mkdir(`${CACHE}/wiki`, { recursive: true });
await mkdir('public/almanac/c', { recursive: true });

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function cached(file, url, { json = true, init = {} } = {}) {
  const path = `${CACHE}/${file}`;
  if (!REFRESH && existsSync(path)) {
    const raw = await readFile(path, 'utf8');
    return json ? JSON.parse(raw) : raw;
  }
  for (let attempt = 1; ; attempt++) {
    const res = await fetch(url, { ...init, headers: { 'User-Agent': UA, ...(init.headers ?? {}) } });
    if (res.ok) {
      const text = await res.text();
      await writeFile(path, text);
      return json ? JSON.parse(text) : text;
    }
    if (res.status === 429 && attempt < 6) {
      // Rate limited: wait as long as the server asks (capped), then try again.
      const wait = Math.min(90, Number(res.headers.get('retry-after')) || 10 * attempt);
      console.warn(`  … rate limited by ${new URL(url).host}, waiting ${wait}s`);
      await sleep(wait * 1000);
      continue;
    }
    if (attempt >= 3 || res.status === 429) throw new Error(`${res.status} for ${url}`);
    await sleep(1500 * attempt);
  }
}

/* ------------------------------------------------------------------ */
/* 1. The countries we draw (Natural Earth keys) and the mledoze data   */
/* ------------------------------------------------------------------ */
const ne = JSON.parse(await readFile('src/data/countries.json', 'utf8'));
const mledoze = await cached('mledoze.json', 'https://raw.githubusercontent.com/mledoze/countries/master/countries.json');
const byCca3 = new Map(mledoze.map((c) => [c.cca3, c]));

// Natural Earth key → mledoze cca3 where they differ.
const NE_TO_ISO = { KOS: 'UNK' };
// Places with no ISO record: we still give them a short, honest entry.
const STUBS = {
  CYN: { name: 'Northern Cyprus', status: 'Self-declared state recognised only by Türkiye; internationally considered part of Cyprus.', capital: 'North Nicosia', parent: 'CYP', population: { value: 382836, year: '2021 (local estimate)' }, area: 3355 },
  SOL: { name: 'Somaliland', status: 'Self-declared state since 1991, internationally considered part of Somalia.', capital: 'Hargeisa', parent: 'SOM', population: { value: 5700000, year: '2024 (local estimate)' }, area: 176120 },
  KAS: { name: 'Siachen Glacier', status: 'Disputed glacier region in the Karakoram, held by India and claimed by Pakistan. No permanent population.', parent: 'IND' },
  ATC: { name: 'Ashmore and Cartier Islands', status: 'Uninhabited Australian external territory in the Timor Sea.', parent: 'AUS' },
  IOA: { name: 'Indian Ocean Territories', status: 'Australia’s Christmas Island and Cocos (Keeling) Islands.', parent: 'AUS' },
};
// Where the World Bank has no price data: [comparable country, adjustment factor].
const AFFORD_PROXY = {
  TWN: ['KOR', 0.85], VAT: ['ITA', 1], MCO: ['FRA', 1.4], LIE: ['CHE', 1], GGY: ['GBR', 1.05], JEY: ['GBR', 1.05], IMN: ['GBR', 1],
  BLM: ['FRA', 1.5], MAF: ['FRA', 1.15], SPM: ['FRA', 1.1], WLF: ['PYF', 1], AIA: ['ATG', 1.1], MSR: ['ATG', 1], VGB: ['VIR', 1],
  FLK: ['GBR', 1.1], SHN: ['GBR', 1.1], PCN: ['NZL', 1.1], NIU: ['NZL', 1.1], COK: ['NZL', 1.05], NFK: ['AUS', 1.1], IOA: ['AUS', 1.2],
  CUB: ['DOM', 1], PRK: ['MNG', 1], CYN: ['CYP', 0.85], SOL: ['SOM', 1], ESH: ['MAR', 1], ALA: ['FIN', 1],
};

// Disputed territories where the dataset uses one claimant's name and flag: stay neutral.
const NEUTRAL = { ESH: 'Western Sahara (non-self-governing territory)' };

const DISPUTED = {
  ESH: 'Disputed territory: most of it is administered by Morocco, while the Sahrawi Arab Democratic Republic (recognised by some states) claims it. The UN lists it as a non-self-governing territory.',
  TWN: 'Governed as the Republic of China; its international status is contested. Not a UN member, so several UN-system datasets (including the World Bank) do not report it.',
  KOS: 'Declared independence from Serbia in 2008; recognised by about half of UN members. Not a UN member.',
  PSE: 'Recognised as a state by most UN members; a UN non-member observer state. Its territory is partly under Israeli occupation.',
};

/* ------------------------------------------------------------------ */
/* 2. CIA World Factbook                                               */
/* ------------------------------------------------------------------ */
const tree = await cached('factbook-tree.json', 'https://api.github.com/repos/factbook/factbook.json/git/trees/master?recursive=1');
const fbFiles = tree.tree.map((x) => x.path).filter((p) => /^[a-z-]+\/[a-z]{2}\.json$/.test(p) && !p.startsWith('oceans') && !p.startsWith('world'));
const factbook = new Map(); // gec → json
for (const p of fbFiles) {
  const gec = p.split('/')[1].replace('.json', '');
  const j = await cached(`factbook/${gec}.json`, `https://raw.githubusercontent.com/factbook/factbook.json/master/${p}`);
  factbook.set(gec, j);
}
const norm = (s) =>
  (s ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/\b(the|of|and|republic|islands?|saint|st)\b/g, '')
    .replace(/[^a-z]/g, '');
const fbByName = new Map();
const ambiguous = new Set();
for (const [gec, j] of factbook) {
  const cn = j.Government?.['Country name'] ?? {};
  for (const key of ['conventional short form', 'conventional long form', 'local short form', 'former']) {
    const t = cn[key]?.text;
    if (!t || t === 'none') continue;
    for (const part of t.split(/;|,|\//)) {
      const n = norm(part);
      if (!n) continue;
      // A name shared by two entries (both Congos were once just "Congo") can't be trusted.
      if (fbByName.has(n) && fbByName.get(n) !== gec) ambiguous.add(n);
      else fbByName.set(n, gec);
    }
  }
}
for (const n of ambiguous) fbByName.delete(n);
// Hand-made matches where names don't line up.
const FB_OVERRIDE = {
  USA: 'us', GBR: 'uk', KOR: 'ks', PRK: 'kn', COD: 'cg', COG: 'cf', CIV: 'iv', CZE: 'ez', MKD: 'mk', SWZ: 'wz', TLS: 'tt',
  MMR: 'bm', CPV: 'cv', VAT: 'vt', FSM: 'fm', BHS: 'bf', GMB: 'ga', PSE: 'we', VNM: 'vm', LAO: 'la', RUS: 'rs', SYR: 'sy',
  IRN: 'ir', TZA: 'tz', BOL: 'bl', VEN: 've', MDA: 'md', BRN: 'bx', CYN: null, SOL: null, KAS: null, ATC: null, IOA: null,
  KOS: 'kv', TWN: 'tw', ESH: 'wi', MAF: 'rn', BLM: 'tb', SGS: 'sx', HMD: 'hm', ATF: 'fs', PCN: 'pc', SHN: 'sh', FLK: 'fk',
  VGB: 'vi', VIR: 'vq', TCA: 'tk', SPM: 'sb', WLF: 'wf', MNP: 'cq', CUW: 'uc', SXM: 'nn', ABW: 'aa', NIU: 'ne', COK: 'cw',
  NFK: 'nf', IOT: 'io', ALA: null, GGY: 'gk', JEY: 'je', IMN: 'im', MAC: 'mc', HKG: 'hk', KNA: 'sc', LCA: 'st', VCT: 'vc',
  STP: 'tp', ARE: 'ae', CAF: 'ct', DOM: 'dr', GNQ: 'ek', PNG: 'pp', SLB: 'bp', NCL: 'nc', PYF: 'fp', ASM: 'aq', GUM: 'gq',
  PRI: 'rq', BMU: 'bd', CYM: 'cj', AIA: 'av', MSR: 'mh', FRO: 'fo', GRL: 'gl', ATA: 'ay', SSD: 'od', SDN: 'su', NER: 'ng',
  NGA: 'ni', AUT: 'au', AUS: 'as', SVK: 'lo', SVN: 'si', MNE: 'mj', SRB: 'ri', BIH: 'bk', HRV: 'hr', DEU: 'gm', DNK: 'da',
  ESP: 'sp', PRT: 'po', CHE: 'sz', SWE: 'sw', IRL: 'ei', ISL: 'ic', JPN: 'ja', CHN: 'ch', CHL: 'ci', TCD: 'cd', LBN: 'le',
  LBR: 'li', LIE: 'ls', LTU: 'lh', GEO: 'gg', GRD: 'gj', HTI: 'ha', HND: 'ho', NIC: 'nu', PRY: 'pa', PAN: 'pm', PHL: 'rp',
  KHM: 'cb', MDG: 'ma', MAR: 'mo', MNG: 'mg', MCO: 'mn', OMN: 'mu', BHR: 'ba', BLR: 'bo', BGR: 'bu', BDI: 'by', BWA: 'bc',
  BEN: 'bn', BGD: 'bg', BLZ: 'bh', TGO: 'to', TON: 'tn', TKM: 'tx', TUN: 'ts', TUR: 'tu', UKR: 'up', URY: 'uy', ZMB: 'za',
  ZAF: 'sf', ZWE: 'zi', YEM: 'ym', KWT: 'ku', KGZ: 'kg', KAZ: 'kz', LVA: 'lg', LSO: 'lt', IRQ: 'iz', ISR: 'is', DZA: 'ag',
  AGO: 'ao', AND: 'an', ATG: 'ac', AZE: 'aj', ARM: 'am', HUN: 'hu', EST: 'en', SLV: 'es', GAB: 'gb', GTM: 'gt', GIN: 'gv',
  GNB: 'pu', DJI: 'dj', DMA: 'do', HKG2: null, KIR: 'kr', MHL: 'rm', NRU: 'nr', PLW: 'ps', TUV: 'tv', WSM: 'ws', VUT: 'nh',
  SGP: 'sn', LKA: 'ce', NPL: 'np', BTN: 'bt', MDV: 'mv', MUS: 'mp', SYC: 'se', COM: 'cn', SEN: 'sg', SLE: 'sl', SOM: 'so',
  ERI: 'er', ETH: 'et', RWA: 'rw', UGA: 'ug', MWI: 'mi', MOZ: 'mz', NAM: 'wa', CMR: 'cm', MLI: 'ml', MRT: 'mr', BFA: 'uv',
  GHA: 'gh', LBY: 'ly', EGY: 'eg', SAU: 'sa', QAT: 'qa', JOR: 'jo', AFG: 'af', PAK: 'pk', IND: 'in', IDN: 'id', MYS: 'my',
  THA: 'th', TJK: 'ti', UZB: 'uz', CUB: 'cu', JAM: 'jm', TTO: 'td', BRB: 'bb', GUY: 'gy', SUR: 'ns', PER: 'pe', ECU: 'ec',
  COL: 'co', BRA: 'br', ARG: 'ar', MEX: 'mx', CAN: 'ca', CRI: 'cs', FRA: 'fr', ITA: 'it', GRC: 'gr', CYP: 'cy', MLT: 'mt',
  NLD: 'nl', BEL: 'be', LUX: 'lu', POL: 'pl', ROU: 'ro', ALB: 'al', NOR: 'no', FIN: 'fi', NZL: 'nz', FJI: 'fj', KEN: 'ke',
  SMR: 'sm', SAU2: null, CHN2: null,
};
function factbookFor(key, iso) {
  if (FB_OVERRIDE[key] === null) return undefined; // deliberately none
  const m = byCca3.get(iso);
  for (const n of [m?.name.common, m?.name.official]) {
    const g = fbByName.get(norm(n));
    if (g) return factbook.get(g);
  }
  return FB_OVERRIDE[key] ? factbook.get(FB_OVERRIDE[key]) : undefined;
}
const fbText = (node) => (typeof node?.text === 'string' ? clean(node.text) : undefined);
const clean = (t) =>
  t
    .replace(/<[^>]+>/g, '')
    .replace(/&nbsp;/g, ' ')
    .replace(/&([a-z])(acute|grave|circ|uml|tilde|cedil|ring);/gi, (_, c, m) => (c + { acute: '́', grave: '̀', circ: '̂', uml: '̈', tilde: '̃', cedil: '̧', ring: '̊' }[m.toLowerCase()]).normalize('NFC'))
    .replace(/&#(d+);/g, (_, n) => String.fromCharCode(Number(n)))
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, '&')
    .replace(/\s+/g, ' ')
    .trim();

/* ------------------------------------------------------------------ */
/* 3. World Bank indicators (latest available value per country)       */
/* ------------------------------------------------------------------ */
const WB = {
  population: 'SP.POP.TOTL',
  gdp: 'NY.GDP.MKTP.CD',
  gdpPerCapita: 'NY.GDP.PCAP.CD',
  inflation: 'FP.CPI.TOTL.ZG',
  unemployment: 'SL.UEM.TOTL.ZS',
  lifeExpectancy: 'SP.DYN.LE00.IN',
  priceLevel: 'PA.NUS.PRVT.PLI', // household consumption price level, USA = 100
};
const wb = {};
for (const [name, id] of Object.entries(WB)) {
  const res = await cached(`wb-${id}.json`, `https://api.worldbank.org/v2/country/all/indicator/${id}?format=json&mrnev=1&per_page=500`);
  wb[name] = new Map((res[1] ?? []).filter((r) => r.value != null && r.countryiso3code).map((r) => [r.countryiso3code === 'XKX' ? 'UNK' : r.countryiso3code, { value: r.value, year: r.date }]));
}

/* ------------------------------------------------------------------ */
/* 4. Wikidata                                                          */
/* ------------------------------------------------------------------ */
async function sparql(file, query) {
  try {
    return await cached(file, `https://query.wikidata.org/sparql?format=json&query=${encodeURIComponent(query)}`, {
      init: { headers: { Accept: 'application/sparql-results+json' } },
    });
  } catch (e) {
    // Wikidata's public endpoint times out and rate-limits; the almanac still builds without it.
    console.warn(`⚠ Wikidata query ${file} failed (${e.message.slice(0, 40)}…); continuing without it.`);
    return { results: { bindings: [] } };
  }
}
// Countries by ISO alpha-3, plus a few places that lack one.
const WD_EXTRA = `VALUES (?c ?iso) { (wd:Q1246 "UNK") (wd:Q34754 "SOL") (wd:Q23681 "CYN") }`;
const COUNTRY = `{ ?c wdt:P298 ?iso . } UNION { ${WD_EXTRA} }`;
const leaders = await sparql(
  'wd-leaders-ranked.json',
  `SELECT ?iso ?hosLabel ?hogLabel ?hosStart ?hogStart ?hosRank ?hogRank WHERE {
    ${COUNTRY}
    OPTIONAL { ?c p:P35 ?s1 . ?s1 ps:P35 ?hos ; wikibase:rank ?hosRank . FILTER NOT EXISTS { ?s1 pq:P582 ?e1 } OPTIONAL { ?s1 pq:P580 ?hosStart } }
    OPTIONAL { ?c p:P6 ?s2 . ?s2 ps:P6 ?hog ; wikibase:rank ?hogRank . FILTER NOT EXISTS { ?s2 pq:P582 ?e2 } OPTIONAL { ?s2 pq:P580 ?hogStart } }
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
  }`,
);
const misc = await sparql(
  'wd-misc.json',
  `SELECT ?iso (GROUP_CONCAT(DISTINCT ?tzLabel; separator="|") AS ?tz) (SAMPLE(?driveLabel) AS ?drive) WHERE {
    ${COUNTRY}
    OPTIONAL { ?c wdt:P421 ?tz_ . ?tz_ rdfs:label ?tzLabel . FILTER(LANG(?tzLabel) = "en" && STRSTARTS(?tzLabel, "UTC")) }
    OPTIONAL { ?c wdt:P1622 ?drive_ . ?drive_ rdfs:label ?driveLabel . FILTER(LANG(?driveLabel) = "en") }
  } GROUP BY ?iso`,
);
// UNESCO World Heritage: straight from UNESCO's own list export (the Wikidata query times out).
const whcXml = await cached('unesco-whc.xml', 'https://whc.unesco.org/en/list/xml/', { json: false });
const unescoByIso2 = new Map(); // ISO2 → { ids:Set, sites:string[] }
for (const row of whcXml.split('<row>').slice(1)) {
  const tag = (t) => row.match(new RegExp(`<${t}>([\\s\\S]*?)</${t}>`))?.[1] ?? '';
  const id = tag('id_number');
  const name = clean(tag('site').replace(/<!\[CDATA\[|\]\]>/g, ''));
  for (const iso2 of tag('iso_code').split(',').map((s) => s.trim().toUpperCase()).filter(Boolean)) {
    const cur = unescoByIso2.get(iso2) ?? { ids: new Set(), sites: [] };
    if (!cur.ids.has(id)) {
      cur.ids.add(id);
      cur.sites.push(name);
    }
    unescoByIso2.set(iso2, cur);
  }
}
const rivers = await sparql(
  'wd-rivers.json',
  `SELECT ?iso ?riverLabel ?km WHERE {
    ?river wdt:P31 wd:Q4022 ; p:P2043/psn:P2043/wikibase:quantityAmount ?m ; wdt:P17 ?c .
    ?c wdt:P298 ?iso .
    FILTER(?m > 80000) BIND(ROUND(?m / 1000) AS ?km)
    SERVICE wikibase:label { bd:serviceParam wikibase:language "en". }
  }`,
);
const wdVal = (b, k) => b[k]?.value;
// Wikidata often keeps old office-holders without an end date: prefer preferred-rank statements, then the latest start date.
const wdLeaders = new Map();
for (const b of leaders.results.bindings) {
  const iso = wdVal(b, 'iso');
  const cur = wdLeaders.get(iso) ?? { hos: new Map(), hog: new Map() };
  for (const [role, label, start, rank] of [
    ['hos', 'hosLabel', 'hosStart', 'hosRank'],
    ['hog', 'hogLabel', 'hogStart', 'hogRank'],
  ]) {
    const name = wdVal(b, label);
    if (!name || /^Q\d+$/.test(name)) continue;
    // Preferred rank is how Wikidata marks the current holder; it wins, then the latest start date.
    const t = (wdVal(b, rank)?.endsWith('PreferredRank') ? '1' : '0') + (wdVal(b, start) ?? '');
    if (!cur[role].has(name) || cur[role].get(name) < t) cur[role].set(name, t);
  }
  wdLeaders.set(iso, cur);
}
const latest = (m) => {
  if (!m?.size) return null;
  const best = [...m.values()].sort().at(-1);
  return [...m.entries()]
    .filter(([, t]) => t === best)
    .map(([n]) => n)
    .join(', ');
};
/** "President Emmanuel MACRON (since 14 May 2017)" → "Emmanuel Macron" */
function factbookLeader(text) {
  if (!text) return null;
  const first = text.split(/;|\bnote\b/)[0].replace(/\(.*$/, '').trim();
  const name = first
    .replace(
      /^(President|Prime Minister|King|Queen|Emperor|Emir|Sultan|Grand Duke|Prince|Princess|Supreme Leader|Chairman|Chairwoman|Governor-General|Governor|Premier|Chancellor|Federal Chancellor|General|Captain|Pope|Co-Prince|Chief Minister|First Minister|State Counsellor|Interim President|Acting President|Transitional President)\s+/i,
      '',
    )
    .replace(/\b([A-Z])([A-ZÀ-ſ'-]+)\b/g, (_, a, b) => a + b.toLowerCase())
    .trim();
  return name && name.length < 60 && !/^(none|vacant|see )/i.test(name) ? name : null;
}
const wdMisc = new Map(misc.results.bindings.map((b) => [wdVal(b, 'iso'), { tz: wdVal(b, 'tz')?.split('|').filter(Boolean) ?? [], drive: wdVal(b, 'drive') }]));
const wdRiver = new Map();
for (const b of rivers.results.bindings) {
  const iso = wdVal(b, 'iso');
  const km = Number(wdVal(b, 'km'));
  if (!wdRiver.has(iso) || wdRiver.get(iso).km < km) wdRiver.set(iso, { name: wdVal(b, 'riverLabel'), km });
}

/* ------------------------------------------------------------------ */
/* 5. Exchange rates (snapshot; refreshed live in the browser)         */
/* ------------------------------------------------------------------ */
const frank = await cached('fx-frankfurter.json', 'https://api.frankfurter.dev/v1/latest?from=ZAR');
const fawaz = await cached('fx-fawaz.json', 'https://cdn.jsdelivr.net/npm/@fawazahmed0/currency-api@latest/v1/currencies/zar.json');
const fx = { date: frank.date, rates: {} }; // units of currency per 1 ZAR
for (const [k, v] of Object.entries(fawaz.zar ?? {})) fx.rates[k.toUpperCase()] = v;
for (const [k, v] of Object.entries(frank.rates)) fx.rates[k] = v; // prefer ECB data where it exists
fx.rates.ZAR = 1;

/* ------------------------------------------------------------------ */
/* 6. Wikipedia history                                                 */
/* ------------------------------------------------------------------ */
const WIKI_TITLE = {
  USA: 'History of the United States', GBR: 'History of the United Kingdom', NLD: 'History of the Netherlands',
  PHL: 'History of the Philippines', CZE: 'History of the Czech lands', BHS: 'History of the Bahamas', GMB: 'History of the Gambia',
  ARE: 'History of the United Arab Emirates', COD: 'History of the Democratic Republic of the Congo', COG: 'History of the Republic of the Congo',
  CAF: 'History of the Central African Republic', DOM: 'History of the Dominican Republic', MDV: 'History of the Maldives',
  SLB: 'History of the Solomon Islands', MHL: 'History of the Marshall Islands', COM: 'History of the Comoros', SYC: 'History of Seychelles',
  UNK: 'History of Kosovo', TWN: 'History of Taiwan', ESH: 'History of Western Sahara', PSE: 'History of Palestine',
  CYN: 'Northern Cyprus', SOL: 'History of Somaliland', KAS: 'Siachen conflict', VAT: 'History of Vatican City',
  CIV: 'History of Ivory Coast', MKD: 'History of North Macedonia', SWZ: 'History of Eswatini', TLS: 'History of East Timor',
  MMR: 'History of Myanmar', CPV: 'History of Cape Verde', FSM: 'History of the Federated States of Micronesia', KOR: 'History of South Korea',
  PRK: 'History of North Korea', TUR: 'History of Turkey', CHN: 'History of China', IRL: 'History of Ireland', GEO: 'History of Georgia (country)',
  JOR: 'History of Jordan', ATA: 'History of Antarctica',
};
async function wikiHistory(key, name) {
  const titles = WIKI_TITLE[key] ? [WIKI_TITLE[key]] : [`History of ${name}`, `History of the ${name}`, name];
  for (const title of titles) {
    const url = `https://en.wikipedia.org/w/api.php?action=query&format=json&formatversion=2&prop=extracts|info&inprop=url&explaintext=1&exsectionformat=plain&redirects=1&titles=${encodeURIComponent(title)}`;
    const file = `wiki/${key}-${title.replace(/[^a-z0-9]+/gi, '_').slice(0, 60)}.json`;
    const fresh = REFRESH || !existsSync(`${CACHE}/${file}`);
    if (fresh && CACHED_WIKI_ONLY) continue; // quick build: use only what's already downloaded
    const j = await cached(file, url);
    if (fresh) await sleep(1100); // be gentle with Wikipedia: about one request a second
    const page = j.query?.pages?.[0];
    if (!page || page.missing || !page.extract) continue;
    return { title: page.title, url: page.fullurl, text: shorten(page.extract, 450) };
  }
  return null;
}
/** First ~N words of an article, whole paragraphs and sentences only, headings dropped. */
function shorten(text, words) {
  const paras = text
    .split(/\n+/)
    .map((p) => p.trim())
    .filter((p) => p.split(' ').length > 12); // drop headings and stubs
  const out = [];
  let count = 0;
  for (const p of paras) {
    const w = p.split(/\s+/).length;
    if (count + w <= words) {
      out.push(p);
      count += w;
      continue;
    }
    // finish on a sentence boundary inside this paragraph
    const sentences = p.match(/[^.!?]+[.!?]+(\s|$)/g) ?? [];
    let partial = '';
    for (const s of sentences) {
      if (count + (partial + s).split(/\s+/).length > words) break;
      partial += s;
    }
    if (partial.split(/\s+/).length > 15) out.push(partial.trim());
    break;
  }
  return out;
}

/* ------------------------------------------------------------------ */
/* 7. Our curated notes                                                 */
/* ------------------------------------------------------------------ */
const curated = {};
if (existsSync('data/almanac')) {
  for (const f of (await readdir('data/almanac')).filter((f) => f.endsWith('.json'))) {
    Object.assign(curated, JSON.parse(await readFile(`data/almanac/${f}`, 'utf8')));
  }
}
const VIBE_KEYS = ['adventure', 'food', 'nightlife', 'shopping', 'culture', 'beaches', 'nature', 'ease', 'safety'];
// Curated files store vibe scores as compact arrays in VIBE_KEYS order.
for (const c of Object.values(curated)) {
  if (Array.isArray(c.vibe)) c.vibe = Object.fromEntries(VIBE_KEYS.map((k, i) => [k, c.vibe[i]]));
}

/* ------------------------------------------------------------------ */
/* 8. Assemble                                                          */
/* ------------------------------------------------------------------ */
const zaPrice = wb.priceLevel.get('ZAF')?.value;
const index = [];
const problems = [];
const builtAt = new Date().toISOString().slice(0, 10);

for (const n of ne) {
  const key = n.iso3;
  const stub = STUBS[key];
  const iso = NE_TO_ISO[key] ?? key;
  const m = byCca3.get(iso);
  const fb = factbookFor(key, iso);
  const g = fb?.Government ?? {};
  const geo = fb?.Geography ?? {};
  const ppl = fb?.['People and Society'] ?? {};
  const eco = fb?.Economy ?? {};
  const wbv = (k) => wb[k].get(iso);
  const cur = curated[key] ?? {};
  const name = stub?.name ?? m?.name.common ?? n.name;

  const price = wbv('priceLevel');
  const proxy = AFFORD_PROXY[key];
  const proxyPrice = proxy ? wb.priceLevel.get(proxy[0]) : null;
  const affordRatio = price && zaPrice ? price.value / zaPrice : proxyPrice && zaPrice ? (proxyPrice.value * proxy[1]) / zaPrice : null;
  const affordSource = price
    ? `World Bank price level (${price.year})`
    : proxyPrice
      ? `estimated from ${byCca3.get(proxy[0])?.name.common ?? proxy[0]}'s price level`
      : null;
  const affordability = affordRatio != null ? clamp(Math.round((5 - 3 * Math.log2(affordRatio)) * 10) / 10, 0, 10) : null;

  const lead = wdLeaders.get(iso) ?? wdLeaders.get(key);
  const fbExec = fb?.Government?.['Executive branch'] ?? {};
  const pop = wbv('population') ?? parsePopulation(fbText(ppl.Population?.total) ?? fbText(ppl.Population)) ?? stub?.population ?? null;
  const area = m?.area ?? stub?.area ?? null;
  const history = await wikiHistory(key, name);

  const entry = {
    key,
    iso,
    iso2: NEUTRAL[key] ? '' : (m?.cca2 ?? n.iso2 ?? ''),
    name,
    officialName: NEUTRAL[key] ?? m?.name.official ?? fbText(g['Country name']?.['conventional long form']) ?? name,
    nativeName: m ? Object.values(m.name.native ?? {})[0]?.common : undefined,
    status: stub?.status ?? DISPUTED[key] ?? (m && !m.independent ? `Territory${sovereignOf(m)}` : null),
    independent: m?.independent ?? false,
    unMember: m?.unMember ?? false,
    region: m?.region ?? n.continent,
    subregion: m?.subregion ?? n.subregion,
    continent: n.continent,
    basics: {
      capital: stub?.capital ?? m?.capital?.join(', ') ?? null,
      largestCities: majorCities(fbText(ppl['Major urban areas - population'])),
      population: pop ? { value: pop.value, year: pop.year } : null,
      area,
      density: pop && area ? Math.round((pop.value / area) * 10) / 10 : null,
      borders: (m?.borders ?? []).map((b) => (b === 'UNK' ? 'KOS' : b)),
      timezones: (wdMisc.get(iso)?.tz ?? []).sort(),
      callingCode: m?.idd?.root ? m.idd.root + (m.idd.suffixes?.length === 1 ? m.idd.suffixes[0] : '') : null,
      drivingSide: normaliseDrive(wdMisc.get(iso)?.drive),
      landlocked: m?.landlocked ?? null,
    },
    people: {
      languages: m ? Object.values(m.languages ?? {}) : [],
      languagesDetail: fbText(ppl.Languages?.Languages ?? ppl.Languages),
      religions: fbText(ppl.Religions),
      demonym: m?.demonyms?.eng?.m ?? fbText(ppl.Nationality?.adjective) ?? null,
      lifeExpectancy: wbv('lifeExpectancy') ?? null,
      medianAge: fbText(ppl['Median age']?.total),
    },
    government: {
      system: fbText(g['Government type']),
      headOfState: latest(lead?.hos) ?? factbookLeader(fbText(fbExec['chief of state'])),
      headOfGovernment: latest(lead?.hog) ?? factbookLeader(fbText(fbExec['head of government'])),
      leadersAsOf: builtAt,
      executiveNote: fbText(fbExec['chief of state']),
      independence: fbText(g.Independence),
      nationalSymbols: fbText(g['National symbol(s)']),
      nationalColours: fbText(g['National color(s)']),
    },
    economy: {
      currencies: m ? Object.entries(m.currencies ?? {}).map(([code, c]) => ({ code, name: c.name, symbol: c.symbol })) : [],
      gdp: wbv('gdp') ?? null,
      gdpPerCapita: wbv('gdpPerCapita') ?? null,
      inflation: wbv('inflation') ?? null,
      unemployment: wbv('unemployment') ?? null,
      industries: fbText(eco.Industries),
      exports: fbText(eco['Exports - commodities']),
      priceLevel: price ?? null,
    },
    geography: {
      highestPoint: fbText(geo.Elevation?.['highest point']),
      longestRiver: wdRiver.get(iso) ?? factbookRiver(fbText(geo['Major rivers (by length in km)'])),
      climate: fbText(geo.Climate),
      terrain: fbText(geo.Terrain),
      coastline: fbText(geo.Coastline),
      naturalHazards: fbText(geo['Natural hazards']),
      note: fbText(geo['Geography - note']),
      features: cur.features ?? [],
    },
    curiosities: {
      dish: cur.dish ?? null,
      unescoSites: unescoByIso2.get(m?.cca2)?.ids.size ?? 0,
      unescoExamples: (unescoByIso2.get(m?.cca2)?.sites ?? []).slice(0, 5),
      facts: cur.facts ?? [],
    },
    history: history
      ? { title: history.title, url: history.url, paragraphs: history.text, background: fbText(fb?.Introduction?.Background) }
      : fb?.Introduction?.Background
        ? { title: null, url: null, paragraphs: [], background: fbText(fb.Introduction.Background) }
        : null,
    timeline: cur.timeline ?? [],
    vibe: {
      affordability,
      affordRatio,
      affordSource,
      ...Object.fromEntries(VIBE_KEYS.map((k) => [k, cur.vibe?.[k] ?? null])),
    },
    sources: { factbook: !!fb, worldBank: !!pop || !!price, wikipedia: !!history, curated: !!curated[key] },
    builtAt,
  };

  if (!fb && !stub && key !== 'ATA') problems.push(`${key} ${name}: no Factbook match`);
  if (process.argv.includes('--check-factbook')) console.log(key.padEnd(4), name.padEnd(28), '→', fb?.Government?.['Country name']?.['conventional short form']?.text ?? '—');
  if (!curated[key]) problems.push(`${key} ${name}: no curated notes`);

  await writeFile(`public/almanac/c/${key}.json`, JSON.stringify(entry));
  index.push({
    k: key,
    n: name,
    f: entry.iso2.toLowerCase(),
    c: entry.basics.capital,
    p: pop?.value ?? null,
    r: entry.subregion || entry.region,
    s: entry.status ? 1 : 0,
    v: [affordability, ...VIBE_KEYS.map((k) => cur.vibe?.[k] ?? null)],
    cur: entry.economy.currencies[0]?.code ?? null,
  });
}

await writeFile('public/almanac/index.json', JSON.stringify({ builtAt, fx, vibeKeys: ['affordability', ...VIBE_KEYS], countries: index }));
console.log(`Wrote ${index.length} almanac entries.`);
if (problems.length) console.log(`\n${problems.length} notes:\n  ` + problems.join('\n  '));

/* ------------------------------------------------------------------ */
function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v));
}
function sovereignOf(m) {
  const by = { USA: 'United States', GBR: 'United Kingdom', FRA: 'France', NLD: 'Netherlands', DNK: 'Denmark', NZL: 'New Zealand', AUS: 'Australia', NOR: 'Norway', CHN: 'China', FIN: 'Finland' };
  const hint = (m.altSpellings ?? []).join(' ');
  for (const [, label] of Object.entries(by)) if (hint.includes(label)) return ` of ${label}`;
  return '';
}
function normaliseDrive(s) {
  if (!s) return null;
  if (/left/i.test(s)) return 'left';
  if (/right/i.test(s)) return 'right';
  return null;
}
/** "River Murray - 2,508 km; Darling River - …" → { name: 'River Murray', km: 2508 } (the Factbook lists the longest first). */
function factbookRiver(t) {
  if (!t) return null;
  const first = t.split(';')[0];
  const m = first.match(/^(.*?)\s+-\s+([\d,]+)\s*km/);
  if (!m) return null;
  const name = m[1]
    .replace(/\s*\((shared|note)[^)]*\)/gi, '')
    .replace(/\s+river (source|mouth)\b/i, '')
    .trim();
  return { name, km: Number(m[2].replace(/,/g, '')) };
}

function parsePopulation(t) {
  if (!t) return null;
  // "652,271 (July 2020 est.)" or "1,000 (2024 est.)"
  const m = t.match(/([\d,]+)\s*\((?:[A-Za-z]+\s)?(\d{4})/);
  return m ? { value: Number(m[1].replace(/,/g, '')), year: m[2] } : null;
}
function majorCities(t) {
  if (!t) return [];
  return t
    .replace(/\(\d{4}\)/g, '')
    .split(/;|,(?![^(]*\))/)
    .map((s) => s.replace(/^[\d.\s]+(million|thousand)?\s*/i, '').replace(/\(capital\)/i, '').trim())
    .filter((s) => s && !/^\d/.test(s))
    .map((s) => s.replace(/\b([A-Z])([A-Z]+)\b/g, (_, a, b) => a + b.toLowerCase()))
    .slice(0, 4);
}
