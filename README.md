# Our Atlas

A travel atlas for Hayden and Suzelle: a 3D globe, country almanacs, trip journals, two-person reviews and ratings, favourite spots, photos, a wishlist, travel statistics and a passport. Works immediately in a local browser; Supabase is optional for sharing between devices.

## Run it locally

1. Install **Node.js 24 LTS**.
2. Open a terminal in the repository and run:

   ```sh
   npm ci
   npm run dev
   ```

3. Open the address Vite prints. No account, API key or database is needed for local mode.
4. Try the example trips and cities. **Settings → Clear example data…** removes the examples after confirmation. Anything attached to an example city/trip is removed with it; entries you created separately remain.

Records are stored in localStorage and uploaded photos in IndexedDB **in this browser, on this site address**. Another browser, device or port has different local data. Clearing browser storage removes it. Export a full backup regularly. Local mode is not an access-controlled shared website: each visitor gets their own browser copy.

## What is implemented

- Fonts are bundled with the site; no Google Fonts request is required.
- Lazy-loaded globe, country maps, country almanacs and live reference-data fallback.
- Add/edit/delete cities, trip routes and dates, day logs, reviews, ratings and spots.
- City search (Open-Meteo) and on-submit spot search (Nominatim, at most one request/second).
- Photo upload, orientation-aware resizing, captions, deletion and keyboard-operated lightbox. JPEG/PNG/WebP/GIF/AVIF inputs; convert HEIC to JPEG first. The full image is re-encoded to JPEG, at most 1600 px and 300 KB; a separate small thumbnail is stored. Keep original photos separately.
- Full JSON export/import including compressed photo files, validation, restore preview and a pre-import safety backup. **Imports replace records; they do not merge them.** The destination's public/private setting is preserved. Full JSON backups/restores are limited to 100 MB per file; exports stop before exceeding that limit. Records-only export is a recovery aid and does not contain local/cloud image files.
- Configurable atlas title, names, home base, vibe dimensions and weights.
- Statistics with documented distance estimates, timeline on the globe, generated passport stamps/achievements and A4 printing for entries.
- Optional email-link sign-in, two-editor allowlist, private/public viewing, private photo storage and versioned transactional Supabase saves.

## Connect Supabase for shared data

Do this only when you want a shared atlas. Export a **full backup** of any local data first. Connecting a project never silently copies local data into it.

### 1. Create a free project

1. Create an account at [Supabase](https://supabase.com/) and a **Free** project. Save the database password securely; it never goes in this app.
2. Wait for the project to finish starting.
3. Open **SQL Editor**, create a new query and paste the contents of [supabase/migrations/0001_init.sql](supabase/migrations/0001_init.sql). Run it once in a new project. It creates the tables, atomic save/read functions, allowlist and private `photos` bucket.
4. Add your two editing emails with a separate SQL query, substituting your actual addresses:

   ```sql
   insert into public.editors (email, person) values
     ('your-email@example.com', 'a'),
     ('partner-email@example.com', 'b');
   ```

   Use lowercase emails. `a` and `b` are the two people throughout the app. Manage this allowlist in Supabase's Table Editor or SQL Editor, never from browser code. Removing an email prevents future edits; it cannot erase data previously downloaded by that person.

A new project starts **private and empty**. You can load the example data after signing in, or import a full backup.

### 2. Set up email sign-in

1. Under **Authentication → URL Configuration**, set **Site URL** to your final site address. During local development use the Vite address.
2. Add redirect URLs for `http://localhost:5173/settings` and your deployed `https://your-site.vercel.app/settings` (use the exact host and port you run).
3. Leave the Email provider enabled. Open **Settings → Account & sync** in the app, enter an allowlisted email and request a sign-in link. Open it in the **same browser** that requested it; the app uses PKCE.
4. Supabase's built-in mail sender currently only sends to members of the **Supabase project organization**, and is limited to **2 emails/hour**. Invite both people to the organization for testing, or configure your own SMTP sender under Authentication to send to other addresses. An atlas allowlist entry alone does not change Supabase's mail restrictions. Verify a sender's current free plan before choosing one; no paid mail service is required by this app.

### 3. Configure the frontend

1. Find your **Project URL** and **publishable key** under the project's API settings/connect dialog. Legacy `anon` keys also work.
2. Copy `.env.example` to `.env.local` and fill in:

   ```dotenv
   VITE_SUPABASE_URL=https://your-project.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=your-publishable-key
   ```

3. Restart Vite. Both values must be present. Remove both to return to local mode. Local browser records are preserved separately.
4. **Never use a service-role key, `sb_secret_` key or database password in Vite.** Vite variables are public in the built website. The frontend rejects known secret-key formats; database permissions enforce who can write.
5. Sign in with one of the allowlisted emails. In Settings, load examples to test, or restore your exported full backup.
6. Verify a second device can sign in and see the same records after refreshing. Test one small photo before a large upload.

### How shared saving works

Edits are saved after a short 400 ms debounce, as an atomic snapshot across normalized tables. All writes require an allowlisted authenticated email. A revision check prevents an older device from silently replacing newer edits. Direct table writes from browser roles are revoked, including for editors, so the save function cannot be bypassed to defeat revisions.

Use **Settings → Refresh from shared atlas** to load changes made on another device; a page reload also loads the latest saved data. This is not simultaneous real-time collaboration. If two people edit an old copy, the second save is rejected. Export a backup of their unsynced work, reload the shared atlas and reapply those edits. **Retry saving** helps with transient failures; it deliberately does not force an overwrite of conflicting changes.

Unsynced records are retained in a project/account-specific browser cache across reloads. The app warns about leaving with unsaved changes. After a network failure, a previously cached account snapshot can be viewed read-only; reconnect and refresh before editing. First-time sign-in and hosted photo downloads need connectivity. Signing out removes editing access and hides private records from the screen. Cached/downloaded copies cannot be remotely revoked.

### Sharing and privacy

**Settings → Allow public viewing** makes the atlas records and photos readable to anyone with the site link. Leave it off for a private atlas; sign-in is then required for readers too. It never gives visitors editing access. The `photos` bucket stays private; image access uses short-lived signed URLs. A previously issued photo URL can remain usable for up to 120 seconds after making the atlas private. Previously downloaded copies remain with their recipients.

### Free-tier capacity

Checked 13 November 2026 against [Supabase pricing](https://supabase.com/pricing), [Auth SMTP documentation](https://supabase.com/docs/guides/auth/auth-smtp) and [Vercel Hobby documentation](https://vercel.com/docs/plans/hobby):

- Supabase Free: **500 MB database**, **1 GB file storage**, **5 GB egress + 5 GB cached egress**, **50,000 monthly active users**, two active projects. Free projects can pause after a week of inactivity; resume them in the dashboard.
- Roughly 2,500–3,000 typical compressed photos plus thumbnails fit in 1 GB, depending on size. Keep a buffer and check Supabase's Storage/usage dashboard. Settings shows bytes referenced by the atlas, not orphan files or total account usage. Interrupted imports/uploads and deleting a whole city can leave unreferenced files; remove those cautiously in the Storage dashboard after making a backup.
- Vercel Hobby is intended for personal/non-commercial projects. Staying within a free tier requires monitoring actual usage; this app does not provision a paid plan or configure billing.
- OpenFreeMap, Open-Meteo, Nominatim and the reference-data sources need no paid keys for this use. Respect provider usage policies.

## Deploy to Vercel

1. Push your reviewed changes to GitHub.
2. In [Vercel](https://vercel.com/), create a project and import the repository. Choose the Vite preset, build command `npm run build`, output directory `dist` and Node.js 24.
3. For a shared atlas, add the two `VITE_SUPABASE_*` values to the Production environment **before building**. Without them the deployed site runs local mode for each visitor.
4. Deploy. The committed `vercel.json` preserves static `/geo`, `/almanac` and `/assets` files while routing application deep links to the SPA.
5. Put the final production URL and `/settings` redirect in Supabase Auth's URL configuration.
6. Check a direct city/trip URL, sign-in, private/public access, a small photo and backup download on a phone. Rebuild/redeploy whenever Vite environment values change.

## Verify before importing real memories

```sh
npm ci
npm test                 # validation, data actions, sync queue, PostgreSQL permissions/transactions
npm run build            # TypeScript and production bundle
npm run lint
npm run test:e2e          # isolated local-mode browser; starts/stops its own server on port 5174
npm run test:cloud        # browser + PostgreSQL with a local test Auth/HTTP transport, port 5175/5440
```

Install Chromium if Playwright has no browser (`npx playwright install chromium`). In the managed cloud image, system Chromium is selected automatically. On another machine you can set `PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH`. Tests keep TLS verification enabled: if a managed proxy supplies a custom CA, Chromium's trust database must trust it. Readiness screenshots, a PDF and test backup files go to `/tmp/atlas-readiness` by default; set `ATLAS_TEST_OUTPUT` elsewhere if needed. These files contain test data only.

The existing live-search editing check is separate because it calls real public services:

```sh
npm run dev
# in a second terminal
node scripts/e2e-editing.mjs /tmp/atlas-editing
```

Local PostgreSQL tests exercise the actual migration, RLS, grants, revision conflicts and rollback, with test stand-ins for Supabase's `auth` and `storage` schemas. The cloud browser test uses test sessions and a local HTTP adapter; **it does not send actual magic links or upload to hosted Supabase Storage**. Complete the hosted checks above after connecting a real project. No live account credentials were supplied during implementation.

## Backups and safe importing

- Use **Export full backup** before changes or moving devices. Verify the file exists and keep a second copy elsewhere. It contains private travel records and photos, so store it privately.
- A restore validates types, dates, coordinates, references and duplicate linked records before changing data. It previews counts and requires a confirmation.
- The app generates a full safety backup and starts its download before replacement. Verify that the file actually saved; browser download settings can block downloads. Existing originals in your photo library are never touched. For local mode, do not clear browser storage until you have verified a restored copy.
- A broken or missing photo blocks a full export rather than silently producing an incomplete backup. Records-only export can recover text/metadata while you locate the missing image; it is not a portable photo backup.
- Photos are optimized copies. Do not delete your original files or treat Supabase Free as your sole photo archive.
- If browser records are corrupt, the error screen offers a raw local recovery download instead of silently resetting them.

## Project notes

[PLAN.md](PLAN.md) tracks implementation status, limitations and the next checks. [CLAUDE.md](CLAUDE.md) describes conventions; original requirements are in [docs/ORIGINAL_PROMPT.md](docs/ORIGINAL_PROMPT.md) and [docs/ADDITION_ALMANAC_PROMPT.md](docs/ADDITION_ALMANAC_PROMPT.md).

Reference snapshots and country editorial data are checked in. Rebuilding them is optional for normal development. Statistics label their assumptions: route distance uses great-circle segments and current home, coverage uses sovereign entries in the map dataset, and stamps/achievements follow recorded visited places. Live almanac data can be outdated at its upstream source; timestamps and snapshot fallbacks remain visible.
