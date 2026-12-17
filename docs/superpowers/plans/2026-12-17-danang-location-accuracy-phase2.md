# Da Nang location accuracy, phase 2 — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Buildings Blake confirmed get exact pins and decide the listing's district/ward, beating the AI district AND an agent's map pin that contradicts them.

**Architecture:** Blake-confirmed places already live in `MAP_LANDMARKS` (lib/geo/placement.ts). Add the 7 new ones there, then change both decision points — `resolveLocation` (district/ward) and `placeListing` (pin) — so a matching non-near landmark outranks the poster's Map Coords when that pin is far from the landmark. Keep all phase 1 guards (near/view words, earliest match).

**Spec:** `docs/superpowers/specs/2026-12-17-danang-location-accuracy-design.md` (phase 2: confirmed buildings). Blake's rulings 2026-12-17: he sends addresses/Plus Codes directly (so no review page and no candidate script in this phase); Masteri Rivera is the only Masteri in Da Nang; confirmed buildings win over agent pins.

## Global Constraints
- Data source: `~/.openclaw/data/danang-buildings-from-blake.json` (read it; copy values verbatim). Do not geocode anything.
- A landmark beats an agent pin only when the pin is more than `spreadM + 200` m from the landmark point; a pin inside that radius is kept (it may be the exact unit inside a compound).
- `near: true` landmarks (Crowne Plaza x2) never decide district/ward and never beat an agent pin; they only place pins at nearBuilding precision as today.
- Every pin from a landmark, including `trustOverDistrict` offsets, must be on land in some ward (`wardAt` non-null, `inWater` false).
- `GEO_LADDER=off` restores today's behavior exactly (agent pin first, no new landmarks deciding district).
- Stage explicit paths only; commits end with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`; `npm test` + `npx tsc --noEmit` (ignore `.next/`) pass.

## Review Focus
1. A Sun Ponte listing whose agent pin is the Hai Chau office point (16.04522, 108.22225) → Son Tra, pin within 40 m of Sun Ponte.
2. A Premier Village / Fusion listing whose agent pin is inside the compound keeps the agent pin.
3. "near Crowne Plaza" never changes the district.
4. Vinhomes Hai Van Bay pins (1,000 m spread on a coastal point) never land in the sea.
5. "Masteri" anywhere (not near/view) → Hai Chau / Hoa Cuong Nam.

---

### Task 1: Confirmed buildings outrank agent pins and AI districts

**Files:** Modify `lib/geo/placement.ts` (MAP_LANDMARKS entries + placeListing order + land check), `lib/geo/resolveLocation.ts` (rung order), tests `lib/geo/placement.test.ts`, `lib/geo/resolveLocation.test.ts`.

**Interfaces:**
- New MAP_LANDMARKS entries (name, pattern as RegExp with `i`, at, spreadM, near, address, `trustOverDistrict: true` for non-near ones):
  - Masteri Rivera — `/\bmasteri\b/i`, [16.03269, 108.22917], 40, address 'Trần Đăng Ninh / Nguyễn Lộ Trạch, Hòa Cường, Đà Nẵng'
  - Sun Ponte Residence — `/\bsun\s*ponte\b/i`, [16.05817, 108.23076], 40, address '436 Trần Hưng Đạo, An Hải, Đà Nẵng'
  - Capital Square — `/\bcapital\s*square\b/i`, [16.06865, 108.22892], 40, address '343 Trần Hưng Đạo, An Hải, Đà Nẵng'
  - Sun Symphony Residence — `/\bsun\s*symphony\b|\bsymphony\s+(?:residence|s[12]\b|building|tower)/i`, [16.08531, 108.22806], 60
  - Vinhomes Hai Van Bay — `/h[aả]i\s*v[aâ]n\s*bay/i`, [16.16356, 108.13956], 1000
  - Crowne Plaza Danang (near) — `/\bcrowne?\s*plaza\b(?!\s*(?:da\s*nang\s*|danang\s*)?city)/i`, [16.02753, 108.25652], 300, near: true
  - Crowne Plaza Danang City Centre (near) — `/\bcrowne?\s*plaza\s*(?:da\s*nang\s*|danang\s*)?city\s*cent(?:er|re)/i`, [16.07489, 108.22180], 300, near: true
  - Put the City Centre entry BEFORE the beach entry if order matters for your matcher.
- `resolveLocation`: when the ladder is on, the building rung (non-near landmark, existing guards) runs BEFORE the pin rung; if both exist and the pin is within `spreadM + 200` m of the landmark, the result is the same ward anyway — just return the landmark's district/ward with `clue: 'building'`.
- `placeListing`: when the ladder is on and a non-near landmark matches (same guards as resolveLocation: not NEAR_BEFORE / VIEW_BEFORE, earliest match), and there is a `mapPoint` farther than `spreadM + 200` m from it → place at the landmark (precision building, label = name), ignoring the mapPoint. Otherwise the mapPoint wins as today. Reuse one shared matcher for both files (export it from wherever avoids an import cycle).
- `trustOverDistrict` placement: retry offsets until `wardAt` non-null and `!inWater`; fall back to the landmark point itself.

- [ ] **Step 1: Failing tests:**
  - resolveLocation: `{ text: 'Studio at Sun Ponte with Dragon Bridge view', district: 'Hai Chau', mapPoint: [16.04522, 108.22225] }` → district 'Son Tra', clue 'building'.
  - resolveLocation: `{ text: 'Apartment in Masteri, 2 bedrooms', district: 'Ngu Hanh Son' }` → 'Hai Chau', neighborhood 'Hoa Cuong Nam'.
  - resolveLocation: `{ text: 'Villa near Crowne Plaza', district: 'Son Tra' }` → district 'Son Tra' (not changed).
  - resolveLocation: `{ text: 'Townhouse in Vinhomes Hai Van Bay', district: 'Son Tra' }` → 'Lien Chieu'.
  - placeListing: Sun Ponte text + district 'Son Tra' + mapPoint [16.04522, 108.22225] → precision 0 within 60 m of [16.05817, 108.23076].
  - placeListing: a Premier Village text with mapPoint 50 m from the Premier Village landmark → returns that mapPoint (rounded).
  - placeListing: 30 different slugs with 'Vinhomes Hai Van Bay' text, district 'Lien Chieu' → every pin `wardAt` non-null and `!inWater`.
  - placeListing with `GEO_LADDER=off`: Sun Ponte text + mapPoint [16.04522, 108.22225] → the mapPoint (old behavior). Restore env in finally.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** Implement. **Step 4:** `npm test` + tsc → PASS.
- [ ] **Step 5: Commit** — "Confirmed buildings (Masteri, Sun Ponte, Capital Square, Sun Symphony, Hai Van Bay, Crowne Plaza x2) outrank agent pins".

### Controller after the task
- Re-run `scripts/geo-ladder-report.ts` and compare with phase 1 (district/ward changes, building precision counts). Deploy per CLAUDE.md, verify a Sun Ponte and a Masteri listing live.
