# Our Atlas: plan & status

_Last updated: 13 November 2026_

Requirements: [original brief](docs/ORIGINAL_PROMPT.md) and [almanac addition](docs/ADDITION_ALMANAC_PROMPT.md). Operational setup and user instructions: [README.md](README.md). The user has authorized finishing the remaining planned application before importing real photos/data.

## Status

| Phase | Implementation | Verification |
| --- | --- | --- |
| 1 / 1b: globe, country plates, modern redesign, almanacs, vibe matching and history | Implemented | Build and browser checks |
| 2: local editing, search, trips, days, reviews, ratings and spots | Implemented | Local tests and live Open-Meteo/Nominatim browser flow |
| 3: shared accounts/data, photo handling, backups/import and deployment guide | Implemented | PostgreSQL migration/RLS/transaction tests, sync queue tests and browser tests using a local Auth/HTTP adapter; **hosted Supabase setup and verification pending** |
| 4: statistics, timeline, passport/achievements, A4 print and configurable home | Implemented | Desktop/phone browser checks and PDF output |

The existing checkout is already a Git repository. Do not initialize it again. No Supabase project credentials were supplied. Do not describe hosted email delivery, cross-device synchronization or hosted Storage as verified until connected and exercised.

## Architecture

Vite + React 19 + TypeScript + Tailwind v4 + Framer Motion + Zustand + React Router. Node 24.

- `src/store.ts`: local/cloud initialization, edit permissions, visible save state and recovery actions. All persisted edits go through the store.
- `src/data/types.ts`, `seed.ts`, `repo.ts`: data types, examples, schema migration and synchronous local record saves. Local records use `our-atlas:v1`; local photos use IndexedDB.
- `src/data/cloud.ts`, `cloudRepo.ts`: optional Supabase client, PKCE email-link sessions, debounced transactional snapshots and revision checking. Client library is in a separate chunk. Secrets/service-role keys must never reach Vite.
- `supabase/migrations/0001_init.sql`: normalized tables with references and constraints, private-by-default atlas, editor allowlist, revision lock, read/save functions, RLS and private Storage bucket policies. Browser roles cannot directly mutate data tables; writes go through the revision-checked function.
- `src/data/backup.ts`: strict import validation, portable photo export, photo materialization and browser downloads. Imports replace the dataset after a full safety backup; preserve the destination's sharing setting.
- `src/lib/photoStorage.ts`, `photos.ts`, `components/PhotoPanel.tsx`: browser compression, IndexedDB/Supabase files, object URL cleanup, captions and deletion. Full JPEGs are at most 1600 px and 300 KB, plus a thumbnail.
- `src/data/actions.ts`: edit invariants and cascades. City deletion unlinks day logs but keeps their text; trip deletion keeps places and visit dates.
- `src/globe`, `cartography`, `plate`, `map`: lazy globe and MapLibre with checked-in geography, country SVG plates and street maps.
- `src/almanac`, `public/almanac`, `data/almanac`: static country data and editorial notes plus optional live refresh. Flags use a prebuilt sprite. Hover cards do not fetch data.
- `src/lib/stats.ts`, `pages/StatsPage.tsx`, `PassportPage.tsx`, `components/Timeline.tsx`: travel metrics, derived achievements and globe history filtering.
- Settings includes account/sign-in, backup/import, referenced photo bytes, title/names, home selection/manual coordinates, sharing, vibe weights/dimensions and example clearing/restoring.
- Fonts are self-hosted npm assets. The app no longer depends on Google Fonts at runtime.
- `vercel.json` keeps reference/static assets out of the SPA rewrite.

## Decisions retained

- **Modern UI with light atlas touches**: dark globe, light sheets, Inter/Instrument Serif, teal visited, amber wishlist, violet home, blue/rose people. Do not restore the rejected parchment/cartouche design without a user request.
- Local mode remains fully usable without Supabase. Configuring Supabase does not automatically import a browser's demo records. Export before connecting, then restore deliberately after signing in.
- One shared atlas per Supabase project, two allowlisted people (`a` and `b`). Public read is optional; new hosted atlases are private and empty.
- Shared records save as an atomic snapshot with a 400 ms debounce and expected revision. This simpler two-person design avoids partially saved cascades/imports. A stale device is rejected rather than silently overwriting newer work.
- Changes from another device appear on page reload or Settings → Refresh from shared atlas. This is **not real-time collaborative editing**. Unsynced work is cached per project/account; conflicts require backup, reload and reapplication. Clean cached account data can be viewed read-only during a network failure.
- Private photo URLs expire after 120 seconds. Making the atlas private cannot revoke already downloaded records or images.
- Import validates types, dates, coordinates, linked IDs and duplicate compound records. No records change until the restore confirmation and safety export succeed. Export fails visibly if photo files are missing.
- JSON backups/restores currently support files up to 100 MB; larger photo libraries need a future streaming/archive backup workflow. Originals must be retained separately.
- Statistics explicitly label their assumptions: great-circle distance through visited trip stops, including current home; sovereign-map coverage rather than the UN denominator. Regions still count as passport stamps. Achievements are derived from recorded visited places and disappear when their qualifying records are removed.
- Timeline filters visited countries, city markers and trip paths using visit dates; undated visits appear in all-travels mode. Wishlist and home remain visible.
- Fonts, reference snapshots and flag assets are same-origin. Geo, globe and maps stay lazy; do not eagerly import globe/MapLibre into the initial bundle.
- Public/free data providers remain unchanged: Natural Earth, mledoze/countries, Factbook mirror, World Bank, Wikidata, Wikipedia, UNESCO, Frankfurter/currency-api, OpenFreeMap, Open-Meteo and Nominatim. Respect provider policies; Nominatim is submit-only and queued at ≤1 request/sec.

## Validation commands

```sh
npm ci
npm test
npm run build
npm run lint
npm run test:e2e
npm run test:cloud
# Dev server on 5173 required for the live network-dependent flow:
node scripts/e2e-editing.mjs /tmp/atlas-editing
```

- Latest validation: 24 tests pass; production build and lint complete (14 existing lint warnings); local readiness and cloud-adapter browser suites pass; the live Open-Meteo/Nominatim editing flow passes without console errors; Vatican rendering was also checked without console errors.
- Unit/integration tests exercise validation, cascades, local quota errors, sync batching, durable failure recovery, offline-cache behavior and PostgreSQL grants/RLS/revision conflicts/rollback.
- `test:e2e` starts/stops its own local-mode dev server on 5174 and checks photos, captions, persistence, backup/restore, invalid imports, home settings, stats, stamps, timeline, phone layouts, print flow and photo deletion. Screenshots and an A4 PDF are written under `/tmp/atlas-readiness` (override with `ATLAS_TEST_OUTPUT`).
- `test:cloud` starts a local PostgreSQL-backed HTTP adapter and a dev server on 5175. Test Auth sessions allow checking private gating, email-link request UI, two-editor conflicts, recovery, public read-only mode and sign-out. **This adapter does not verify actual Supabase email delivery or hosted Storage.** Database tests use stand-ins for Supabase's Auth/Storage schema functions, while executing the real migration.
- Use `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH` to select a browser if necessary. In the cloud image system Chromium is discovered automatically; keep TLS verification enabled and trust the platform proxy CA through the supported browser trust database.

## Known limitations and data caveats

- A real Supabase project must be created/configured by the owner and the migration applied before shared accounts and uploads can run against it. See README for each step. Hosted email and Storage smoke tests are outstanding.
- Free-tier limits checked against official docs on 13 November 2026: Supabase 500 MB database, 1 GB files, 5 GB egress plus 5 GB cached egress, two active projects, 50,000 monthly active users; projects may pause after a week idle. Default email delivery is restricted to organization members and two emails/hour. Keep within current free-tier rules; no paid plan is provisioned.
- Browser storage is not an archive. Clearing browser storage deletes local records/photos. Full backups include optimized copies, not originals.
- Settings photo usage counts referenced metadata. Interrupted uploads/imports and deleting an entire city/example set may leave unreferenced blobs. Check actual Supabase Storage usage and clean unused objects carefully after backing up; direct photo deletion does remove its files after the metadata save succeeds.
- Full backups are currently bounded to 100 MB. Very large photo archives require an additional archive/streaming workflow; records-only JSON is not a complete photo backup.
- HEIC is not accepted; convert it to JPEG. Animated GIFs become a still image. Compression strips embedded location metadata; original files are untouched.
- "Clear example data" deletes user entries attached to example places/trips, as stated by the confirmation. Separately created entries remain.
- Remote almanac data can be stale or wrong at its source, particularly leaders. Existing timestamps, editorial labels and snapshot fallback remain. Wikipedia may throttle rebuilds; normal development uses checked-in data.
- Disputed regions (Western Sahara, Somaliland, Northern Cyprus and others) retain status notes and Natural Earth keys. Affordability proxies are labelled.
- Maps/search/live reference refresh require connectivity. Software WebGL is slower than a real GPU; use `/?tex=1024` for headless globe screenshots.

## Next actions before importing the real archive

1. Review this code and the running local model using examples. Test a small photo and download/restore a full backup in a separate browser profile.
2. If sharing across phones is required, connect a real Free Supabase project following README, apply the migration and enter only the public frontend configuration locally/in the deployment settings.
3. Verify real magic links for both allowlisted people, private/public reads, a small hosted photo upload/delete/backup, a second-device refresh and conflict recovery. These operations cannot be claimed verified without that project.
4. Review and deploy the code through the GitHub/Vercel workflow. Cloud-environment publication only snapshots the development environment; it does not push application code or deploy the website.
5. Keep originals and an external full backup before importing the travel archive. Plan a larger backup workflow first if the optimized archive will exceed the current 100 MB JSON limit.
