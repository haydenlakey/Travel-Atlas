# Addition: country almanac, vibe ratings, and history

> Saved verbatim as given (2026-10-08). With it, the user also said: "this design is way too old school, I want it more modern, the our atlas label does not disappear and is blocking a piece of the globe." They then chose **"Modern, light atlas touches"**, which overrides the "Keep the antique atlas styling throughout" line below, and the order **redesign + almanac first, then Phase 2**.

Before coding, read the current codebase, then show me a short plan for how these fit the existing data model and design. Keep the antique atlas styling throughout and keep everything free: no paid APIs, and no keys that need a credit card.

## 1. Country almanac (I'm a geography nerd, so go deep)
- **Hover** on any country (globe or plate): a small cartouche-style tooltip with flag, name, capital, population, and our status (visited, wishlist, or unexplored).
- **Click "more"** or open the country plate: a full almanac page, laid out like the reference pages at the back of an atlas, with:
  - Basics: official name, capital, largest cities, population, area, density, region, bordering countries (clickable), time zones, calling code, driving side.
  - People: languages, religions, demonym, life expectancy, median age.
  - Government: system of government, head of state, head of government, independence date.
  - Economy: currency and live exchange rate to ZAR, GDP, GDP per capita, main industries, main exports, inflation, unemployment.
  - Geography: highest point, longest river, climate, coastline, notable natural features.
  - Curiosities: national dish, national animal, UNESCO sites count, and 3 to 5 surprising facts.
- **Sources:** REST Countries for the basics, the World Bank API for economic and demographic indicators, Wikidata (SPARQL) for leaders and anything else it covers well, and Frankfurter for exchange rates. For fields with no clean free API (main industries, curiosities), build a curated static JSON file.
- Bundle a static snapshot of all of this so the site works offline and loads instantly, then refresh from the live APIs in the background and cache the result. Show an "as of" date on anything that changes, especially leaders, and handle API failures quietly by falling back to the snapshot.
- Add a "compare" mode: pick two countries and see their almanac entries side by side.

## 2. Vibe ratings (is this place for us, at a glance)
- Every country gets a score out of 10 on: affordability, adventure and outdoors, food, nightlife, shopping, culture and history, beaches, nature and scenery, ease of travel, safety. Make this list editable in settings.
- Show the scores as a radar chart on the almanac page and as a compact strip of icons in the hover tooltip.
- **Baseline scores:** affordability must be data-driven, using World Bank price level data expressed relative to South Africa (so it reads as "cheaper or pricier than home"). For the other dimensions, generate a curated static dataset covering every country, clearly labelled in the UI as editorial estimates.
- **Our scores:** once we've visited, each of us can rate the same dimensions, and our ratings display alongside the baseline, in our two ink colours.
- **Match score:** a settings page where we each set how much we care about every dimension using sliders. From that, calculate an "our vibe" match percentage for every country, show it in the tooltip and almanac, and add a globe mode that shades unvisited countries by match so we can spot where to go next. The wishlist should be sortable by match.

## 3. A brief history
- Each almanac page gets a "brief history" section: a readable summary of about 300 to 500 words, plus a simple illustrated timeline of 6 to 10 key dates.
- Pull the text from the Wikipedia REST API ("History of [country]" and the main country article), cache it, and show a clear link to the full article with the attribution Wikipedia's licence requires.
- Style it like a printed atlas essay: drop cap, two columns on desktop, single column on phones.

## Quality bar
- Hover tooltips must feel instant: no network request on hover, only reads from bundled or cached data.
- On phones there's no hover, so a tap shows the tooltip and a second tap opens the almanac.
- Lazy-load the almanac data so the first load of the globe doesn't get slower.
- Finish by checking a handful of countries by hand, including small and unusual ones (Vatican City, Kosovo, Taiwan, Western Sahara), since those are where country datasets usually break.
