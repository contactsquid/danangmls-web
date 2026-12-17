# Da Nang location accuracy, phase 1 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A Da Nang listing's district, ward and map pin come from the strongest verifiable clue in its post (pin > building > street it is ON > ward it names > AI district), pins scatter inside the decided ward, and "N m from the beach" keeps the pin near the coast.

**Architecture:** Two generated data files (street→ward gazetteer, coastline points) built offline from the local OSM extract + the ward polygons already in `lib/geo/areas.json`. A new pure module `lib/geo/resolveLocation.ts` decides district + ward per listing; `lib/sheets.ts` applies it before the existing `placeListing`, which gains the coast-distance rule. Everything is site-side; the Supabase sync stores what the site computes, so corrected districts flow to Supabase automatically. `GEO_LADDER=off` restores today's behavior.

**Tech Stack:** Next.js (see AGENTS.md: read `node_modules/next/dist/docs/` before touching Next APIs — this plan doesn't), TypeScript, `node:test` via `npm test` (`tsx --conditions=react-server --test "lib/**/*.test.ts"`), `shapefile` (new devDependency, scripts only).

**Spec:** `docs/superpowers/specs/2026-12-17-danang-location-accuracy-design.md`

## Global Constraints
- No AI calls, no n8n changes, no writes to the Google Sheet or Supabase from these tasks. No network at site build/run time. The generator script reads the local OSM extract; it may download the GADM file from the same URL `scripts/build-geo-areas.ts` uses (cache it under `/tmp`).
- Wards are the pre-2025 GADM wards in `lib/geo/areas.json`; ward keys are `"<District>|<normalizeName(ward)>"` (`wardKey`, `wardAt` in `lib/geo/areas.ts`).
- Street usable for ward: ≥ **0.85** of its samples in ONE ward. Usable for district only: ≥ **0.85** in one district. Sample spacing ~**60 m**, minimum **2** samples.
- Walking: **80 m per minute**. Distance clue cap **2 km**.
- `GEO_LADDER=off` (env) = today's behavior exactly (no resolveLocation, no coast rule).
- No listing slug or facet URL changes.
- Existing spread radii stay (`SPREAD_M` in `lib/geo/placement.ts`).
- Stage explicit paths only (never `git add -A` / `git add .`). Other sessions' uncommitted files (`app/(en)/about/page.tsx`, `scripts/health-check.js`) are not yours. Commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. American English.
- `npx tsc --noEmit` (ignore errors under `.next/`) and `npm test` pass at the end of every task.

## Review Focus
1. A street name used by two separate roads in different districts must NOT override anything (its samples split, share < 0.85) — Task 1 test on `summarizeSamples`.
2. Numbered streets: "My Khe 1" must not resolve as "My Khe 10" and vice versa — Task 2 test.
3. Vietnamese-only clue ("đường Mỹ Khê 1") resolves the same as English — Task 3 test.
4. District "Not Provided" + a ward-level street → the listing gets that district/ward (it reaches the map) — Task 3 test.
5. Distance clue that can't be met inside the ward is dropped, the pin still lands in the ward — Task 4 test.

---

### Task 1: Street→ward gazetteer and coastline data

**Files:**
- Create: `scripts/build-geo-gazetteer.ts`, `lib/geo/gazetteer.ts`, `lib/geo/gazetteer.json` (generated, committed), `lib/geo/coast.json` (generated, committed), `lib/geo/gazetteer.test.ts`
- Modify: `package.json` (devDependency `shapefile`, plus `@types/shapefile` if it exists)

**Interfaces:**
- Produces (`lib/geo/gazetteer.ts`):
  - `export interface StreetArea { district: string; ward: string | null }` — `ward` is a ward key or null when only the district is certain.
  - `export function streetArea(streetKey: string): StreetArea | null` — `streetKey` is `normalizeName(name)` (as `extractStreet().key`). Null = unknown or ambiguous.
  - `export function summarizeSamples(samples: (string | null)[], share = 0.85, min = 2): StreetArea | null` — samples are ward keys (null = outside every ward, ignored). Pure; the generator uses it.
  - `export function coastDistanceM(p: LatLng): number` — metres to the nearest coast point.
- `gazetteer.json`: `{ built, source, streets: { [streetKey]: [district, wardKey | null] } }` (only usable streets). `coast.json`: `{ built, points: [lat, lng][] }` (5-decimal).

- [ ] **Step 1: Write failing tests** in `lib/geo/gazetteer.test.ts`:
  - `summarizeSamples(['Son Tra|phuoc my' ×9, 'Son Tra|an hai bac' ×1])` → `{ district: 'Son Tra', ward: 'Son Tra|phuoc my' }`.
  - `summarizeSamples(['Son Tra|phuoc my' ×5, 'Son Tra|an hai bac' ×5])` → `{ district: 'Son Tra', ward: null }`.
  - `summarizeSamples(['Son Tra|phuoc my' ×5, 'Hai Chau|thach thang' ×5])` → `null` (two roads with one name in two districts).
  - `summarizeSamples(['Son Tra|phuoc my'])` → `null` (below min). Nulls in the list are ignored.
  - `streetArea('my khe 1')` → `{ district: 'Son Tra', ward: 'Son Tra|phuoc my' }` (if OSM puts it in a neighboring Son Tra ward, assert the actual ward and note it in the report — district must be Son Tra).
  - `streetArea('no such street')` → `null`.
  - `coastDistanceM([16.0636, 108.2470])` (My Khe beach) `< 300`; `coastDistanceM([16.0678, 108.2208])` (Hai Chau center) `> 1500`.
- [ ] **Step 2:** `npm test` → the new tests FAIL (module missing).
- [ ] **Step 3: Generator `scripts/build-geo-gazetteer.ts`** (`npx tsx scripts/build-geo-gazetteer.ts [osmShpDir]`, default `~/projects/lotusmls-geo/raw/geofabrik/shp`, unzip `gis_osm_roads_free_1.*` from `../vietnam-*-free.shp.zip` there if missing):
  - Roads: every named road feature whose bbox touches the `areas.json` extent. Name key = `normalizeName(name)` with a leading `duong ` / `pho ` stripped. Sample each line every ~60 m (include vertices), map samples with `wardAt`, collect per key across ALL features with that name, then `summarizeSamples`. Write usable keys only.
  - Coast: load GADM Vietnam level 3 (same URL as `scripts/build-geo-areas.ts`; cache the unzipped JSON at `/tmp/gadm41_VNM_3.json` and reuse it). An outer-boundary edge of the Da Nang/Hoi An wards is coast when the point 150 m outward (perpendicular, away from the ward) lies in NO GADM Vietnam ward polygon and not in `inWater`. Sample coast edges every ~50 m into `coast.json`.
  - Implement `lib/geo/gazetteer.ts` reading both JSONs; `coastDistanceM` uses `distanceM` from `./geometry` with a coarse grid index (cells ~0.01°) so a lookup doesn't scan every point.
- [ ] **Step 4:** Run the generator; print counts (usable streets ward-level / district-only, coast points). `npm test` → PASS. Check the JSON sizes (expect < 500 KB each; if larger, round/thin).
- [ ] **Step 5: Commit** `scripts/build-geo-gazetteer.ts lib/geo/gazetteer.ts lib/geo/gazetteer.json lib/geo/coast.json lib/geo/gazetteer.test.ts package.json package-lock.json` — "Street→ward gazetteer and coastline from OSM + GADM".

### Task 2: Clue reading — streets with position, near-aware ward mentions

**Files:**
- Modify: `lib/geo/streets.ts`, `lib/neighborhoods.ts`, `lib/geo/placement.ts` (export `NEAR_BEFORE` only)
- Test: `lib/geo/streets.test.ts`, `lib/neighborhoods.test.ts`

**Interfaces:**
- Produces:
  - `lib/geo/streets.ts`: `export function extractStreets(text: string): { name: string; key: string; index: number }[]` — every street mention in order of position (EN and VI patterns merged, sorted by index). `extractStreet` keeps its behavior (= first of these).
  - `lib/geo/streets.ts`: `export function isNearMention(text: string, index: number): boolean` — true when the 40 chars before `index` match `NEAR_BEFORE` (move `NEAR_BEFORE` from placement.ts into streets.ts and re-export/import it in placement.ts; add `within|\d+\s*(?:m|km|meters?|minutes?)\s*(?:from|to)` to it).
  - `lib/neighborhoods.ts`: `detectNeighborhood(text, title, district, opts?: { skipNear?: boolean })` — with `skipNear`, a ward mention for which `isNearMention` is true is ignored. Default behavior unchanged.
- [ ] **Step 1: Failing tests:**
  - `extractStreets('Apartment on My Khe 1 Street, near Ho Nghinh Street')` → keys `['my khe 1', 'ho nghinh']`, first index < second.
  - `extractStreets('on My Khe 10 Street')[0].key === 'my khe 10'` and `extractStreets('on My Khe 1 Street')[0].key === 'my khe 1'`.
  - `extractStreets('Căn hộ đường Mỹ Khê 1, Sơn Trà')[0].key === 'my khe 1'`.
  - `isNearMention('House near Ho Nghinh Street', 'House near '.length) === true`; `isNearMention('House on Ho Nghinh Street', 'House on '.length) === false`; `isNearMention('500m from Vo Nguyen Giap Street', 9) === true`.
  - `detectNeighborhood('Studio close to My An beach, in Khue My', '', 'Ngu Hanh Son', { skipNear: true }) === 'Khue My'`; without opts → `'My An'` (unchanged).
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement. Index for VI/EN matches = position of the captured name (`m.index + offset of group 1`).
- [ ] **Step 4:** `npm test` → PASS (existing streets/neighborhoods/placement tests still pass).
- [ ] **Step 5: Commit** — "Street mentions with position; near-aware ward detection".

### Task 3: resolveLocation — the clue ladder, wired into the sheet transform

**Files:**
- Create: `lib/geo/resolveLocation.ts`, `lib/geo/resolveLocation.test.ts`
- Modify: `lib/sheets.ts` (rent ~line 324/342 and sale ~432/454 blocks), `lib/geo/placement.ts` (export `MAP_LANDMARKS` if not exported)

**Interfaces:**
- Consumes: `streetArea` (Task 1), `extractStreets`, `isNearMention`, `detectNeighborhood(..., { skipNear: true })` (Task 2), `wardAt`, `hasDistrict`, `inWater` (areas.ts), `MAP_LANDMARKS`, `POPULAR_BUILDINGS` + `COORDS.buildings` (placement inputs).
- Produces:
  - `export type Clue = 'pin' | 'building' | 'street' | 'street-district' | 'ward' | 'ai'`
  - `export interface Resolved { district: string; neighborhood: string; clue: Clue }` — `neighborhood` is the ward's display name (as in `NEIGHBORHOODS`, e.g. `'Phuoc My'`) or `''`.
  - `export function resolveLocation(l: { title: string; text: string; district: string; mapPoint?: LatLng | null }): Resolved`
  - `export function geoLadderOn(): boolean` — `process.env.GEO_LADDER !== 'off'`.
- Ladder (first that resolves wins; `hay = title + ' ' + text`):
  1. `pin`: `mapPoint` on land in a ward → that ward's district + ward.
  2. `building`: a `MAP_LANDMARKS` entry without `near: true`, or a `POPULAR_BUILDINGS` entry with a coordinate in `COORDS.buildings`, whose match is not `isNearMention` → `wardAt` of its point.
  3. `street`: the first `extractStreets` hit that is not near and has `streetArea(key)`; ward-level → district + ward (`clue: 'street'`). District-only → that district (`clue: 'street-district'`), then ward from step 4 only if it lies in that district.
  4. `ward`: `detectNeighborhood(text, title, districtSoFar, { skipNear: true })` (districtSoFar = step-3 district, else the sheet district).
  5. `ai`: sheet district, `neighborhood: ''`.
  - Ward display name: map ward key back to its name via `NEIGHBORHOODS` (normalizeName compare).
- [ ] **Step 1: Failing tests** (`resolveLocation.test.ts`, real data files):
  - The 1sjatf post: `{ title: 'Modern Penthouse with Large Balcony Near My Khe Beach', text: 'This brand-new penthouse apartment on My Khe 1 Street offers 55 sqm ... Located just 500 meters from My Khe Beach', district: 'Ngu Hanh Son' }` → `district: 'Son Tra'`, `clue: 'street'`, neighborhood = the ward Task 1 found for `my khe 1`.
  - Near street ignored: `text: 'House near My Khe 1 Street, in Khue My'`, `district: 'Ngu Hanh Son'` → `{ district: 'Ngu Hanh Son', neighborhood: 'Khue My', clue: 'ward' }`.
  - Vietnamese only: `text: 'Căn hộ đường Mỹ Khê 1'`, `district: 'Hai Chau'` → `district: 'Son Tra'`.
  - Not Provided fixed: same My Khe 1 text with `district: 'Not Provided'` → `district: 'Son Tra'`.
  - Building beats street: text mentioning `Newtown Diamond` and `on Hoang Sa Street`, district `'Son Tra'` → `district: 'Ngu Hanh Son'`, `clue: 'building'`.
  - Nothing usable: `text: 'Nice apartment'`, `district: 'Hai Chau'` → `{ district: 'Hai Chau', neighborhood: '', clue: 'ai' }`.
  - Ward mention outside the decided district is ignored: `text: 'on My Khe 1 Street, 5 minutes to My An'`, `district: 'Ngu Hanh Son'` → district `'Son Tra'`, neighborhood not `'My An'`.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement `resolveLocation`. In `lib/sheets.ts`, in both the rent and sale builders, right before `placeListing(...)`: when `geoLadderOn()`, compute `resolveLocation({ title, text, district, mapPoint })` and set `listing.district` and `listing.neighborhood` from it (keep the original as `listing.aiDistrict` only if `Listing` already has a spare field — otherwise don't add one). Use the same parsed `mapPoint` for both calls (parse once). Off → unchanged code path.
- [ ] **Step 4:** `npm test` + `npx tsc --noEmit` → PASS.
- [ ] **Step 5: Commit** — "Location ladder: strongest clue decides district and ward (GEO_LADDER=off restores old behavior)".

### Task 4: Coast-distance rule for pins

**Files:**
- Modify: `lib/geo/placement.ts`
- Test: `lib/geo/placement.test.ts`

**Interfaces:**
- Consumes: `coastDistanceM` (Task 1), `geoLadderOn` (Task 3).
- Produces: `export function beachDistanceM(text: string): number | null` in `lib/geo/placement.ts` — parses `<N> m|meters|km (from|to) (the) (beach|sea|My Khe|Non Nuoc|An Bang|My An Beach|...)` and `<N> minutes? walk(ing)? (to|from) (the) beach|sea` (N×80); also the Vietnamese `cách biển <N> m|km` and `<N> phút đi bộ (ra|đến) biển`. Returns metres capped at 2000, else null.
- Rule: in `placeListing`, for street / ward / district precision (not building, pin or landmark), when `geoLadderOn()` and `beachDistanceM(hay)` is a number D, a candidate point must also satisfy `coastDistanceM(p) <= D` (wrap `ok`/`inDistrict` for those steps). If no candidate in the existing retry loops satisfies it, retry once without the coast condition (drop the rule).
- [ ] **Step 1: Failing tests:**
  - `beachDistanceM('Located just 500 meters from My Khe Beach') === 500`; `beachDistanceM('5 minutes walk to the beach') === 400`; `beachDistanceM('cách biển 300m') === 300`; `beachDistanceM('2km to the airport') === null`; `beachDistanceM('10 km from the beach') === 2000`.
  - A Son Tra listing with ward `Phuoc My`, text `500 meters from My Khe Beach`, real coords → pin `coastDistanceM <= 500` and still `pointAllowed(…, 'Son Tra', 'Son Tra|phuoc my')`.
  - A Hai Chau listing with ward `Thach Thang` (inland) and text `200m from the beach` → still placed in Thach Thang (rule dropped), not null.
  - With `process.env.GEO_LADDER = 'off'` the first case returns the same pin as before this task (compare to a call made with the rule disabled; restore env after).
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implement. **Step 4:** `npm test` + tsc → PASS.
- [ ] **Step 5: Commit** — "Pins honor 'N m from the beach'".

### Task 5: Before/after report and accuracy gate

**Files:**
- Create: `scripts/geo-ladder-report.ts`

**Interfaces:**
- Consumes: `getListingsFromSheet`, `getForSaleListingsFromSheet` (lib/sheets.ts), `resolveLocation`, `placeListing`, `streetArea`, `extractStreets`, `isNearMention`, `detectNeighborhood`.
- Run: `GEO_LADDER=off NODE_OPTIONS=--conditions=react-server npx tsx scripts/geo-ladder-report.ts <out.html>` (the "before" comes from the sheet transform with the ladder off; "after" = resolveLocation + placeListing applied per listing in the script with the ladder on — set `process.env.GEO_LADDER` inside the script after loading).
- Output (HTML, plain, readable on a phone): totals per precision before/after for rent and sale; count of listings whose district changed and whose ward changed, by clue; **accuracy**: among listings with a non-near ward mention AND a non-near ward-level street, % where the street's ward equals the mentioned ward (print n); 30 seeded-random changed listings: link `https://danangmls.com/listing/<slug>`, title, old district/ward → new, clue, pin precision; and the 1sjatf listing's before/after line.
- [ ] **Step 1:** Write the script; run it into the scratch path the controller gives you. Print the summary lines to stdout.
- [ ] **Step 2:** Report: accuracy % and n, district-changed count, ward-changed count, precision table. If accuracy < 80% or n < 30, say so plainly (the controller decides; do not tune thresholds yourself).
- [ ] **Step 3: Commit** `scripts/geo-ladder-report.ts` — "geo-ladder-report: before/after and accuracy check".

### Controller after tasks (not subagents)
- Gate: accuracy ≥ 80% on n ≥ 30. Deploy per CLAUDE.md (stash others' WIP, `vercel deploy --prod`, confirm READY, push). Verify live: 1sjatf page JSON shows `Son Tra` and `geo` precision 1, `/for-rent/son-tra` 200. Publish the 30-sample report for Blake.
