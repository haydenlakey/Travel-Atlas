# Curated almanac notes

Hand-written notes merged into the almanac by `scripts/build-almanac.mjs`. These are
**editorial**: written for this atlas, checked for plausibility but not sourced line by line.
The app labels them as such. Fix anything you know better: edit the JSON, then run
`node scripts/build-almanac.mjs`.

Each entry, keyed by the Natural Earth country key (usually ISO 3166-1 alpha-3):

```jsonc
"PRT": {
  "dish": "Bacalhau à Brás",
  "features": ["Douro Valley", "Algarve sea cliffs"],          // notable natural features
  "facts": ["…", "…", "…"],                                   // 3–5 surprising facts
  "timeline": [["1143", "Kingdom of Portugal recognised"], …], // 6–10 key dates
  "vibe": [6, 9, 7, 6, 8, 8, 7, 8, 9]                          // 0–10, see below
}
```

`vibe` order: adventure & outdoors, food, nightlife, shopping, culture & history, beaches,
nature & scenery, ease of travel, safety. Affordability is not here: it is computed from
World Bank price levels relative to South Africa.

Rough scale: 5 is "fine, nothing special", 8 is "a reason to go", 10 is world-class.
Safety reflects typical conditions for tourists, not headline events; check your
government's travel advisories before booking.
