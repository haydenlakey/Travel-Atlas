# Our Atlas: plan & status

Living document. Update it whenever a phase finishes, a decision is made, or the plan changes.
Specs: [docs/ORIGINAL_PROMPT.md](docs/ORIGINAL_PROMPT.md) (the original brief) and
[docs/ADDITION_ALMANAC_PROMPT.md](docs/ADDITION_ALMANAC_PROMPT.md) (almanac, vibe and history addition).

_Last updated: 2026-10-08 (phase 2 finished)_

---

## 1. Phases

| # | Phase | Status |
|---|---|---|
| 1 | Globe + country plates + city/trip/wishlist/index pages, seed data, local demo mode | **Done**, then redesigned (see 1b) |
| 1b | **Redesign to modern** + **almanac, vibe ratings, history** (the addition spec) | **Done** 2026-10-08 |
| 2 | Adding and editing places, trips, stops, days, reviews, ratings, spots; city search (Open-Meteo), spot search (Nominatim) | **Done** 2026-10-08 (e2e test passes; awaiting user review) |
| 3 | Supabase: SQL migration, magic-link auth, allowlist + RLS, sync, public/private, photo upload with in-browser compression, storage-used display, JSON export/import, README (Supabase + Vercel setup) | Not started |
| 4 | Extras: stats page (almanac-style), timeline scrubber, passport stamps + achievements, A4 print stylesheet, configurable home base UI | Not started |

Agreed order (2026-10-08): finish 1b, then 2, 3, 4. Each phase ends with `npm run build`, browser screenshots, and fixing what's broken.

---

## 2. Architecture

```
Vite + React 19 + TypeScript + Tailwind v4 + Framer Motion + zustand + react-router 7
src/
  App.tsx               routes; persistent lazy globe behind pages; PagePanel transitions
  store.ts              zustand store (AtlasData) + Repo (LocalRepo now; SupabaseRepo in phase 3)
  ui.ts                 ephemeral UI state (dart result, globe mode 'atlas' | 'match')
  data/                 types.ts (data model), seed.ts, repo.ts (localStorage + migrate()), countries.ts/json (Natural Earth index)
  globe/                GlobeView.tsx (react-globe.gl, lazy chunk), bus.ts (fly/spin commands)
  cartography/          texture.ts (globe texture painted on canvas), creatures.ts (sea-monster path art + sites)
  plate/                model.ts (projection/framing/ticks/label placement), Plate.tsx (country map SVG)
  map/CityMap.tsx       MapLibre + OpenFreeMap, restyled; lazy chunk, bundled worker (?worker&url)
  almanac/              data.ts (index/entry loading + live refresh + caches), types.ts, vibe.ts (scores/match/ramp),
                        useMatch.ts, Radar.tsx, sections.tsx, Flag.tsx (sprite), flagUrls.ts (full SVGs), VibeIcon.tsx
  components/           NavBar (+ Add place), HomeOverlay, PagePanel, Sheet, CountryCard (hover card), RouteMap, Locator, Gallery, Ratings,
                        ui.tsx (Dialog/bottom sheet, Field, Segmented, ConfirmButton, RatingInput)
  editors/              AddPlaceDialog, CitySearch (Open-Meteo combobox), PlaceEditor (+ MarkVisitedDialog), SpotEditor (Nominatim + PickMap),
                        TripEditor, DayEditor
  data/actions.ts       every edit + cascades (addPlace dedupe, deletePlace, deleteTrip, stops, visits, reviews, ratings, spots, days)
  lib/search.ts         Open-Meteo city search, Nominatim spot search (queued ≤1 req/s, cached), OSM kind guess
  lib/permissions.ts    useCanEdit() (true locally; phase 3 = signed-in allowlisted editor)
  map/style.ts          shared MapLibre setup + restyled OpenFreeMap style; CityMap.tsx also exports PickMap
  pages/                Country (almanac + plate), City, Trip, Trips, Wishlist, Index, Compare, Settings, NotFound
scripts/
  build-geo.mjs         Natural Earth 50m → public/geo/countries-50m.json + src/data/countries.json
  build-almanac.mjs     all almanac sources → public/almanac/index.json + public/almanac/c/<KEY>.json
  build-flags.mjs       flag-icons → public/almanac/flags.webp sprite + src/almanac/flags.json
  screenshot.mjs        headless screenshot helper (dev tool); .fullshot/.clipshot/.globeshot are scratch helpers
  e2e-editing.mjs       end-to-end test of the editing flows (create trip, add stop via search, day, review, ratings, Nominatim spot, clear examples)
data/almanac/*.json     hand-written curated notes for all 242 map regions (see data/almanac/README.md)
```

Lazy chunks: globe (~545 KB gz), MapLibre (~286 KB gz). First load ~201 KB gz (177 phase 1 → 191 almanac → 201 editing). Flag SVGs are never inlined (vite.config.ts) — inlining them pushed the main bundle to 236 KB gz. Almanac index (13 KB gz) + flag sprite (81 KB) load at idle after the globe.

---

## 3. Data model

**User data** (`AtlasData`, persisted to localStorage now, to Supabase in phase 3; mirrors the future SQL):
- `settings` (single row): title, motto, `people` [a, b] (name, ink colour, hand font), `home` (default Cape Town), `isPublic`, `hasSeed`, `vibeDimensions` [{id, label, builtIn}], `vibeWeights` {a: {dim: 0–5}, b: {...}}
- `places` (iso3, country, city, lat/lng, status visited|wishlist, wishReason, wishPriority 1–3)
- `trips`, `tripStops` (ordered route), `tripDays` (day-by-day log), `visits` (dates, optional trip)
- `reviews` (per person: notes + review), `ratings` (per person, per category 1–5: overall, food, sights, vibe, value, return)
- `spots` (name, kind, lat/lng, note, person), `photos` (path, thumb, caption, bytes), `achievements`
- `vibeRatings` (iso3, person, dimension, score 0–10): our own country-level vibe scores
- Country keys everywhere = Natural Earth key (`iso3` field), unique after the build-geo fix.

**Reference data** (static, bundled, not user data): `public/almanac/index.json` (per-country summary for hover cards + baseline vibe array + fx snapshot) and `public/almanac/c/<KEY>.json` (full entry). Live refresh results are cached in localStorage (`atlas:live:<KEY>`, `atlas:fx`).

---

## 4. Decisions (and why)

- **Design: modern UI with light atlas touches** (2026-10-08, user's choice). The first build was antique/parchment; the user found it "way too old school" and the cartouche blocked the globe. Now: dark night-sky globe, Inter + Instrument Serif, white sheets, teal = visited, amber = wishlist, violet = home, Hayden blue `#2563eb`, Suzelle rose `#e11d48`. Kept nods: graticule ticks, dotted leaders in the index, faint sea creatures + "here be dragons", plate numbers, handwriting fonts for reviews only, humorous scale ("≈ N arguments about directions").
- **Page-turn → sheet slide-up transition** (part of the redesign). Reduced motion: fade.
- **Globe texture painted on a canvas at runtime** (not an image) so it updates with our data; preview at 1024px first, full size (4096 desktop / 2048 phones, `?tex=` override) on idle. Painting 4096px took ~3 s in headless.
- **Country key collisions fixed**: Natural Earth gives Ashmore & Cartier and Indian Ocean Territories ISO `AUS`; build-geo now keeps unique keys (ATC, IOA).
- **Plate framing** ignores remote specks (Azores, Canaries, Hawaii); tiny states (Vatican, Monaco) get a fixed ~420 km view and a ring marker.
- **REST Countries replaced by mledoze/countries** (its original dataset, ODbL): REST Countries v3.1 is retired and v5 needs an account + key (free, 1,000 req/month). Basics don't change, so build-time only.
- **CIA World Factbook (public domain, factbook/factbook.json mirror)** supplies religions, median age, government type, independence, climate, coastline, terrain, elevation, industries, exports, national symbols (covers "national animal"), major cities, rivers (fallback). Less hand-curation needed.
- **World Bank** for population, GDP, GDP/capita, inflation, unemployment, life expectancy, and affordability = `PA.NUS.PRVT.PLI` (household price level) ÷ South Africa's. Score = clamp(5 − 3·log2(ratio), 0, 10). Where WB lacks data (Taiwan, Vatican, Cuba, territories…) a **labelled proxy** from a comparable country (`AFFORD_PROXY` in build script).
- **Wikidata** for leaders (preferred-rank statement wins, then latest start date; Factbook fallback), time zones, driving side. UNESCO and river queries time out on Wikidata → **UNESCO from UNESCO's own XML list**; rivers from Factbook fallback.
- **Exchange rates**: Frankfurter (ECB, ~30 currencies) + fawazahmed0/currency-api via jsDelivr (all others), both keyless, refreshed daily in the browser.
- **Wikipedia history**: action API full extract (REST summary only gives the intro), shortened to ~450 words on paragraph/sentence boundaries; labelled "Adapted (shortened) from Wikipedia … CC BY-SA 4.0" with link.
- **Curated notes written by Claude** for all 242 regions (dish, features, 3–5 facts, 6–10 dates, 9 vibe scores), labelled editorial in the UI; facts were self-reviewed and several corrected.
- **Neutrality for disputed places**: Western Sahara shows "Western Sahara (non-self-governing territory)" with no flag (dataset used the SADR's name/flag); stub entries for Somaliland, Northern Cyprus, Siachen with status notes.
- **Hover cards never hit the network**: flags come from one pre-rendered 81 KB WebP sprite loaded at idle; card reads the in-memory index.
- **Phones**: first tap pins the card, second tap (or "Open almanac") opens it.
- **Match**: per person = Σ(weight × score) / Σ(weight × 10) over scored dims; "our vibe" = mean of both. Visited countries use our own ratings where present. Globe match mode = single-hue orange ramp (dark = low on the dark globe), domain = 5th–95th percentile, with legend.
- **Radar**: requested explicitly; follows dataviz rules (recessive grid, 2px lines, dashed grey baseline, legend, hover per spoke, table beside it). Series with gaps draw dots only (no fake zeros). Compare mode uses teal/orange (validated for colour-blindness).
- **Vibe weights/dimensions live in settings** (simpler sync); `vibeRatings` is its own table.
- **restoreSeed merges** example rows back instead of replacing (would otherwise wipe user data).
- **Phase 2 editing design** (2026-10-08): edits happen in dialogs (bottom sheets on phones) and inline cards rather than separate edit pages, so you never lose your place; everything goes through `data/actions.ts` for cascades. Adding a city that already exists (same name, within 25 km) reuses it, and adding a visit to a wishlist city marks it visited. A place's country is decided by our own outlines first (so Kyrenia → Northern Cyprus, Hargeisa → Somaliland), then the geocoder's country code. Deleting a trip keeps its places and visit dates (unlinked); deleting a place cascades to its visits, stops, reviews, ratings, spots and photos. Destructive actions use an inline two-step confirm (no `confirm()` dialogs). Spots can be found by Nominatim search, a tap on the map, or the device's location (useful while travelling).
- **Local saves are written at the end of the current task (microtask), not on a timer**: a 150 ms debounce lost writes when the page navigated or closed (found by the e2e test).
- **Free-tier flags already given to the user**: Nominatim forbids autocomplete (search on submit, ≤1 req/s); Supabase's built-in email only reaches org members and is rate-limited (invite partner to org, or free Brevo SMTP); Supabase pauses free projects after ~1 week idle (optional free GitHub Action ping); Vercel Hobby is non-commercial only (fine).

---

## 5. Known bugs, data issues and open questions

- Phase 2 gaps (by design, later phases): no photo upload yet (phase 3); home base is still only the default Cape Town (phase 4 UI); editing is open to anyone using the browser until phase 3 auth.
- "Clear example data" also deletes anything of ours attached to an example place or trip (e.g. a review added to seeded Lisbon); the confirm text says so.
- Text fields in PlaceEditor save on every keystroke (fine locally; phase 3's Supabase repo should debounce or batch upserts).

- **Wikidata leader errors we can't fix on our side**: Thailand's head of government shows Paetongtarn Shinawatra (Wikidata marks her preferred rank, outdated). UK shows "Andy Burnham" (Wikidata, from 2026-07-20; unverified). Kosovo head of state "Albulena Haxhiu" (unverified). All shown with "as of" date.
- **Wikipedia throttles the build** (~40 s per request after a burst). Use `--cached-wiki-only` for quick rebuilds. All but IOA have history text.
- **Longest river**: Wikidata query always times out; Factbook fallback covers 80 countries (e.g. Portugal has none). Rows without data are hidden.
- Headless WebGL (SwiftShader) is very slow: globe screenshots need `/?tex=1024` and long waits. Real GPUs are fine.
- Lint warnings remaining are benign (fast-refresh export warnings, a couple of false-positive jsx-key, set-state-in-effect in data hooks).
- Original-brief items changed by the redesign: parchment/antique look, cartouche, page-turn, polaroids, pencil fonts → modern equivalents. Re-confirm with the user only if they ask for antique elements back.
- **Not a git repository yet**: ask the user whether to `git init` (needed later for Vercel deploys).
- README with Supabase/Vercel steps not written yet (phase 3).
- Nothing yet lets the user add their own data (phase 2).

---

## 6. Running

See CLAUDE.md. Short version: `npm run dev` → http://localhost:5173. Data rebuilds: `node scripts/build-geo.mjs`, `node scripts/build-flags.mjs`, `node scripts/build-almanac.mjs [--cached-wiki-only|--refresh]`.

---

## 7. Exact next step

1. Wait for the user's review of Phase 2 (reported 2026-10-08). Apply any feedback first.
2. Ask again whether to `git init` (still not a repo; Vercel needs one in phase 3). The user didn't answer the first time.
3. Start **Phase 3**: re-verify current Supabase free-tier limits and Auth email limits; write `supabase/migrations/0001_init.sql` (tables mirroring `AtlasData` incl. `vibe_ratings`, `editors` allowlist, `is_editor()`, RLS: public read when `is_public`, editors write; storage bucket `photos` with matching policies); `SupabaseRepo` (load all, upsert/remove per change, debounce text edits, offline cache); magic-link sign-in UI + `useCanEdit()` → allowlist; public/private toggle; photo upload with in-browser resize (≤1600 px, ~300 KB) + thumbnails, IndexedDB photos in demo mode; storage-used in settings; JSON export/import; README (Supabase + Vercel step by step); optional GitHub Action keep-alive ping.
