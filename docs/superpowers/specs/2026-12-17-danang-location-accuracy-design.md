# Da Nang listing location accuracy — Design

Status: approach approved by Blake 2026-12-17 ("A plus the building list"). Design awaiting approval.

## Why
Blake sees Da Nang listings in the right district but the wrong ward, and pins in places the post contradicts. Example: `/listing/modern-penthouse-with-large-balcony-near-my-khe-beach-1sjatf` says "on My Khe 1 Street ... 500 meters from My Khe Beach". The enrichment AI set the district to Ngu Hanh Son; the map only looks up a street inside the stated district, so "My Khe 1" (Son Tra, Phuoc My) was discarded and the pin was scattered in Ngu Hanh Son, ~6.5 km away.

Root cause, generally: the weakest clue overrules the strongest. The ward is the FIRST ward name anywhere in the text (`detectNeighborhood`, often a "near My An" mention), the district is the AI's unchecked guess, and a correct street or building that falls outside either is thrown away (`pointAllowed` in `lib/geo/placement.ts`).

Measured 2026-12-17 (`scripts/geo-coverage.ts`): rent 6,878 listings, 45% of mapped pins district-only scatter, 624 unmapped; sale 7,230, 52% district-only, 556 unmapped. Only 6 buildings have verified coordinates (Photon geocoding is unreliable here).

## Goals
1. A listing's district and ward (used for search filters, facet pages and the map) come from the strongest verifiable clue in the post, not the first mention or the AI's guess.
2. When the ward is known, the pin is scattered inside that ward (Blake's ask); exact for known apartment complexes.
3. Distance clues ("500 m from My Khe Beach", "5 minutes walk to the beach") keep the pin near the coast.
4. A confirmed list of the big apartment complexes with exact coordinates, grown by Blake/team confirming candidates.

## Non-goals
- No AI calls, no changes to the n8n enrichment workflows or the Google Sheet (approach B was deferred).
- Not other cities. Saigon/Hanoi untouched.
- No new address collection from agents.

## Anti-goals (failure even if it "works")
- A listing that was correct gets moved to a wrong district/ward. Overrides need a strong, unambiguous clue.
- Pins in the sea, in rivers, or on Son Tra mountain.
- Pins or text that reveal an agent's exact street address beyond what the post itself says (the existing building/street spread radii stay).
- Facet page URLs or listing slugs changing.

## Approaches considered
- **A. Strongest clue wins, map data decides (chosen, with B's building list part).** Deterministic, free per listing, reversible (site-side only). Misses clues the regex can't read.
- B. AI extracts clues, map data decides. Better recall on messy Vietnamese text; costs pennies/listing and edits live n8n workflows. Deferred; can layer on A later.
- C. Ask the AI for the ward. Rejected: 30–50% wrong in the 2026-10-29 Lotus test.

## Design

### Clue ladder (per listing, site-side, in `placeListing` / `lib/sheets.ts`)
Strongest first; the first clue that resolves decides district + ward + pin:
0. Poster's Map Coords column or a Home MLS Details address pin (unchanged, already wins).
1. **Confirmed building** (new list, below) or existing `MAP_LANDMARKS` → its ward/district via `wardAt`, pin within 30 m (near-building wording keeps the 300 m spread).
2. **Street the property is ON** that lies ≥85% in ONE ward across all of Da Nang + Hoi An (street→ward gazetteer, same method as `~/projects/lotusmls-geo/scripts/gazetteer.mjs`, built from OSM roads + the GADM ward polygons already in `lib/geo/areas.json`). Overrides the AI district and any ward mention. A street preceded by "near / close to / X min to / gần" does not count as ON.
   - A long street that crosses wards but lies ≥85% in one DISTRICT fixes the district only; the ward then comes from step 3 if it agrees, else stays blank.
3. **Ward named in the post** — but skip mentions preceded by near-words ("near My An", "close to Hoa Hai", "gần"), and only accept a ward inside the district decided so far.
4. AI district (sheet) → district-only scatter, as today.

District/ward changes are audited on demand with `scripts/geo-ladder-report.ts` (counts, clue table, top streets, 30 samples); nothing is logged at build time.

### Pin scatter
- Ward known (any step) → pin inside that ward's polygon, around known street/ward anchors in it (existing 350 m spread), never on water.
- Distance clue: "<N> m|km (from|to) (the) beach / My Khe / Non Nuoc / An Bang / sea", "N minutes walk to the beach" (walk ≈ 80 m/min) → the scatter is also limited to within N (cap 2 km) of the coastline (coast = sea-facing edges of the ward polygons, or OSM coastline). If no allowed point satisfies both ward and distance, drop the distance rule.

### Building list
- A script ranks building-like names from all Da Nang listing text by mention count (names with tower/residence/apartment/building/complex/căn hộ/chung cư, plus existing `POPULAR_BUILDINGS` and `MAP_LANDMARKS` names), proposes a coordinate per name (OSM building/POI match + Photon, with the existing name-match and ≤300 m agreement rules), and records the proposal's source.
- Blake (or the team) confirms on a review page: top ~60 candidates, each with a small map at the proposed spot, mention count, sample listing links, and buttons Confirm / Wrong / Paste Plus Code or Google Maps link. Unconfirmed candidates are NEVER used.
- Confirmed entries live in the repo (`lib/geo/buildings-confirmed.json`: name, aliases regex, lat/lng, source, confirmedAt). Confirmations are pulled into the repo and deployed by Coda.
- A confirmed building's point is trusted over the AI district (like Newtown Diamond's `trustOverDistrict`).

### LotusMLS mirror
Standing rule: Da Nang updates mirror to lotusmls.com's Da Nang content. lotusmls-web has its own copy (`lib/geo/placement.ts`, `lib/neighborhoods.ts`, `areas-danang.json`); port the same ladder, gazetteer and confirmed buildings there after danangmls is live and checked. The app reads districts from lotusmls's API, so it follows.

### Verification
- Before/after report: per precision (building/street/ward/district/none), number of listings whose district changed and whose ward changed, and 30 random changed listings with old→new and the clue used, for Blake to eyeball.
- Accuracy check: listings that name their ward explicitly (non-near) and also have an ON street — the gazetteer's answer agrees with the named ward ≥80%, else thresholds are revisited before shipping.
- The 1sjatf listing ends up Son Tra / Phuoc My at street precision; when a street pin and a distance clue disagree, the street wins (ruling 2026-12-17). Build-time change logging was replaced by the on-demand `scripts/geo-ladder-report.ts`.

## Settled details (Coda's calls, 2026-12-17)
- **Corrected district/ward replace `listing.district` / `listing.neighborhood`** in the site's data (not just the pin). A listing then shows under its corrected facet pages (e.g. `/for-rent/son-tra`). No URL changes: listing slugs don't contain the district, facet URLs are fixed per district. Nothing is written back to the sheet; the Supabase listings sync stores what the site computes, so corrected values reach Supabase (and lotusmls reads them).
- **Wards = the pre-2025 GADM wards** already used by the site (`lib/neighborhoods.ts`, `areas.json`). Post-2025 ward names are ignored in v1. Area covered = the existing areas.json (old Da Nang districts incl. Hoa Vang + Hoi An as its own district).
- **Rollout:** behind an env switch. Turning it off needs `GEO_LADDER=off` on Vercel plus a redeploy of the same build; listing pages follow after their caches expire. The 10-minute Supabase sync (`app/api/cron/sync-listings`) writes the corrected district/ward/pin to Supabase while the ladder is on, and writes the old values back after it is turned off. Ships when the accuracy check passes (≥80%); Blake gets the 30-sample before/after page right after, and can turn it off.
- **Phasing:** phase 1 = clue ladder + gazetteer + ward scatter + distance rule (works with an empty confirmed-building list). Phase 2 = building candidates + review page + confirmed buildings. Phase 3 = LotusMLS mirror.
- **Review page:** a private claude.ai Artifact with a shared database; Blake shares the link with whoever he wants to help. Coda reads confirmations from it and commits them to `lib/geo/buildings-confirmed.json`. No Supabase migration.
- **Coastline:** derived offline from the ward polygons' sea-facing edges (edges not shared with another ward and not inland), committed as a generated file. No build-time network.
- **Audit report:** an on-demand script (`scripts/geo-ladder-report.ts`) writes the before/after report; not run on Vercel builds.

## Left to the builder
Exact near-word list, regex details, gazetteer file format, review page tech, how often the building candidate list is regenerated, file layout.
