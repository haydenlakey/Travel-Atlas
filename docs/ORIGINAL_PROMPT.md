# Project: "Our Atlas" — a living travel atlas for two

Build an interactive website where my girlfriend and I record everywhere we've travelled. It should feel like a beautiful antique atlas that we are annotating by hand, not a generic pin map. I love atlases, so craft and cartographic detail matter more than feature count. Be creative: where I haven't specified something, make the choice a cartographer with a sense of humour would make.

## How to work
- Start by writing a short plan (architecture, data model, build phases) and show it to me before coding.
- Build in phases, each one runnable: (1) globe + atlas plates with seed data, (2) adding and editing places, trips, reviews, (3) Supabase sync, auth, photos, (4) extras: stats, timeline, stamps, print.
- The app must work fully in a local demo mode (seed data, localStorage) when no Supabase keys are set, so I can see it before any setup.
- Write a README with exact step-by-step setup for Supabase and deployment. Assume I've used neither.
- Hard constraint: zero cost. No paid APIs, no API keys that need a credit card. Check that current free-tier limits fit, and tell me if anything doesn't.

## Stack (substitute only with a good reason, and tell me)
- React + TypeScript + Vite, Tailwind for styling, Framer Motion for transitions.
- Globe: globe.gl / react-globe.gl with Natural Earth country polygons, custom-textured to look like an antique globe.
- Atlas plates: D3-geo rendered to SVG, so the linework, hatching and labels are fully stylable.
- Street-level maps inside a city: MapLibre GL with OpenFreeMap tiles (no key), restyled to match the atlas palette.
- Place search: Open-Meteo geocoding API for cities, Nominatim for spots within a city (debounced, respecting its usage policy).
- Backend: Supabase free tier (Postgres, Auth, Storage). Hosting: Vercel free tier.

## The experience
**The globe (home view).** A slowly rotating antique-style globe on a dark study-desk background. Visited countries are inked in; unvisited ones are faint outline only. Trips appear as hand-drawn dashed route arcs. Wishlist places show as pencil sketches rather than ink. Unexplored oceans and regions get small "here be dragons" illustrations (sea monsters, ships) that disappear as we visit nearby places. Include a compass rose and a cartouche with the atlas title and our names.

**Atlas plates.** Clicking a country makes the globe open like a book into that country's "plate": a parchment page with engraved-style borders, a plate number, scale bar, legend, and our cities marked. The page-turn transition should feel physical. Clicking a city opens its city page.

**City pages.** Laid out like an atlas entry with handwritten marginalia:
- Notes and a written review from each of us, in two distinct ink colours and handwriting-style fonts.
- Ratings from each of us, side by side, overall and per category: food, sights, vibe, value, would-return. Show where we disagree most.
- Favourite spots (restaurants, viewpoints, bars, etc.) pinned on a street-level map, each with a note.
- Photo gallery styled as taped-in prints or polaroids.
- Dates visited and which trip(s) it belonged to.

**Trips.** Cities group into trips with a name, dates, and an ordered route drawn on the map. Each trip has its own page with the route, a day-by-day summary, and highlights.

**Wishlist.** Places we want to go, with a reason and a priority. Include a "throw a dart" button that spins the globe and picks one at random.

## Extras
- **Stats page** styled as an almanac: countries, continents, cities, total distance travelled, percent of the world's countries visited, furthest point from home, most-visited place, our highest and lowest rated cities, biggest rating disagreement.
- **Timeline scrubber:** drag through time and watch the globe ink itself in, trip by trip.
- **Passport stamps:** a passport page that collects a unique generated stamp per country, plus achievements (first time on a continent, crossed the equator, 10 countries, and so on).
- **Printable pages:** print stylesheet that turns any trip or city into a clean A4 atlas page.
- **Home base:** configurable home location (default Cape Town, South Africa), marked on the globe and used for distance stats.

## Data, accounts and sharing
- Tables for profiles, places (country, city, coordinates, status: visited or wishlist), visits, trips, trip stops, reviews (per person), ratings (per person, per category), spots, photos, achievements. Provide this as a SQL migration file.
- Auth by email magic link. Only emails on an allowlist table can edit; I manage that list. Enforce this with row-level security, not just in the UI.
- Public read-only view by link, with a setting to make the whole atlas private.
- Photos: compress and resize in the browser before upload (max about 1600px, about 300KB) to stay inside free storage. Show storage used in settings.
- Export and import of all data as a JSON file, so we're never locked in.

## Quality bar
- Works well on phones: we'll add entries while travelling.
- Fast first load: lazy-load the globe and map libraries.
- Sensible empty states and seed data (5 or 6 example cities across 2 trips) that I can clear with one button.
- Accessible: keyboard navigation, readable contrast on parchment, reduced-motion support.
- Finish each phase by running the app, checking it in the browser, and fixing what's broken before moving on.
