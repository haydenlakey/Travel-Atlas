# Our Atlas

A private travel atlas for two people (Hayden & Suzelle): a 3D globe of everywhere they've been, country pages that double as a deep almanac, city/trip pages with both people's reviews and ratings, a wishlist with a "vibe match" score, and optional Supabase sync so both can edit from their phones.

**Before doing any work, read [PLAN.md](PLAN.md) (status, decisions, known issues, exact next step) and [docs/ORIGINAL_PROMPT.md](docs/ORIGINAL_PROMPT.md) (the original brief; see also [docs/ADDITION_ALMANAC_PROMPT.md](docs/ADDITION_ALMANAC_PROMPT.md)).** Update PLAN.md whenever a phase finishes, a decision is made, or the plan changes.

## Hard constraints

- **Zero cost.** No paid APIs, no API keys that need a credit card, everything within free tiers (Supabase, Vercel Hobby, OpenFreeMap, Open-Meteo, Nominatim, World Bank, Wikidata, Wikipedia, Frankfurter). Check free-tier limits before adding a service and tell the user if anything doesn't fit.
- **Works with no backend.** Local demo mode (seed data + localStorage) must always work when no Supabase keys are set.
- **Fast first load.** Globe, MapLibre and almanac data are lazy; never import them from the initial bundle.
- **Hover cards make no network requests.** Only bundled or in-memory data.
- **Accessible.** Keyboard reachable, visible focus, reduced-motion respected, colour never the only signal.
- **Design: modern with light atlas touches** (the antique/parchment look was rejected). See PLAN.md §4.
- Respect API etiquette: Nominatim ≤ 1 req/s and no autocomplete; Wikipedia/Wikidata gently (build script throttles and caches).

## Run & test

Use Node.js 24 LTS. On Windows Git Bash, ensure Node is on PATH and use `MSYS_NO_PATHCONV=1` when passing URL paths such as `/country/PRT` to scripts. In the cloud, use the existing checkout and installed Node toolchain.

```bash
npm ci
npm test                    # unit + PostgreSQL permission/transaction checks
npm run test:e2e            # local readiness browser checks
npm run test:cloud          # local Auth/HTTP test adapter + real PostgreSQL rules
npm run dev                 # http://localhost:5173
npm run build               # tsc -b && vite build (must pass before a phase is "done")
npx tsc -b                  # type-check only
npx oxlint src              # lint
node scripts/screenshot.mjs "/?tex=1024" out.png 1280 800 9000   # headless check; ?tex=1024 keeps software WebGL bearable
```

Data builds (outputs are committed; caches live in `scripts/.cache/`, git-ignored):

```bash
node scripts/build-geo.mjs                          # Natural Earth → public/geo + src/data/countries.json
node scripts/build-flags.mjs                        # flag sprite (needs Playwright's Chromium)
node scripts/build-almanac.mjs --cached-wiki-only   # quick almanac rebuild from cached downloads
node scripts/build-almanac.mjs                      # fetch anything missing (Wikipedia is slow: ~40 s/request when throttled)
node scripts/build-almanac.mjs --refresh            # re-download everything
```

Testing = `npm test`, `npm run test:e2e`, `npm run test:cloud`, type-check + build + `node scripts/e2e-editing.mjs <prefix>` (editing flows; dev server must be running) + screenshots of the affected pages at desktop (1280) and phone (390) widths, reading console errors from the screenshot script. Check unusual countries (VAT, KOS, TWN, ESH, SOL, CYN) when touching almanac code.

## Conventions

- TypeScript strict; React function components; state in zustand (`src/store.ts` for persisted data via `upsert/remove/updateSettings`, `src/ui.ts` for ephemeral UI).
- All persisted changes go through the store so the Repo layer (local or revision-checked Supabase) sees them. New tables: add to `AtlasData` in `src/data/types.ts`, to `seed.ts` (`buildSeed`, `emptyData`) and to `migrate()` in `src/data/repo.ts`.
- Country identity = Natural Earth key (`iso3` field on places, `key` in almanac), unique since the build-geo fix.
- Styling: Tailwind v4 utilities + the small token/class set in `src/index.css` (`sheet`, `card`, `chip`, `btn`, `kicker`, `display`, `glass`, `hand-a/b`). Colours: teal = visited, amber = wishlist, violet = home, person colours from settings (`--ink-a`, `--ink-b`).
- Charts follow the dataviz rules (validated colours, legends, hover, table alongside). Run the palette validator for any new categorical colours.
- Curated almanac content lives in `data/almanac/*.json` (one country per line, see its README); it is editorial and must stay labelled as such in the UI.
- Comments explain *why*, briefly. Keep the light humour in user-facing copy.
- Don't put template literals through shell one-liners (backticks get eaten); use the Edit tool.
