# Simplified Chinese (zh) on danangmls.com Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add Simplified Chinese as a fifth danangmls.com language at full parity with Korean/Russian, with translated listing text for new and existing listings.

**Architecture:** Copy the ko/ru pattern (commits a9ed24f…15eeeeb): `Lang` gains `'zh'`, a `/zh` route tree mirrors `/ko`, every per-language table gains a zh entry, and two new sheet columns (`Zh Title`, `Zh Text`, appended at the end of each tab) carry listing text, filled by a one-off Gemini backfill and, going forward, by the n8n enrichment workflows and the submitted-listing translator. The locale stays hidden (`live: false`, no sitemap/hreflang) until the backfill is done and a rendered-text audit shows the /zh pages are Chinese; then one launch task turns it on.

**Tech Stack:** Next.js 16 app router (read `node_modules/next/dist/docs/` before writing route code — this is not the Next.js you know), TypeScript, `tsx --test` for `lib/**/*.test.ts`, Google Sheets API (googleapis in `~/.openclaw/scripts/node_modules`), Gemini 2.5 Flash, n8n cloud public API.

**Spec:** `docs/superpowers/specs/2026-12-15-chinese-locale-design.md`

## Global Constraints

- Locale code `zh`; URL prefix `/zh`; hreflang key `zh-Hans`; OpenGraph locale `zh_CN`; switcher entry `{ code: 'zh', flag: '🇨🇳', native: '简体中文', english: 'Chinese' }`.
- Simplified characters only. Never Traditional (no 臺/區/買/賣/這 etc.).
- Copy is native Simplified Chinese for Chinese expats already living in Vietnam who rent or buy in Da Nang — not a literal translation of the English. Contact stays WhatsApp/Zalo; never mention WeChat or Baidu.
- Glossary (use exactly): 岘港 Da Nang · 会安 Hoi An · 越南 Vietnam · 出租 for rent · 出售 for sale · 租房 renting · 买房 buying · 公寓 Apartment · 住宅 House · 别墅 Villa · 土地 Land · 商铺 Commercial · 开间 Studio · 卧室 bedroom (`3室` / `3间卧室`) · 押金 deposit · 月租 monthly rent · 中介 / 经纪人 agent · 房源 listing(s) · 外国人可购买 foreign-buyer eligible · 越南盾 VND.
- District display names (DISPLAY only; URLs keep English slugs): Hai Chau 海洲 · Thanh Khe 清溪 · Son Tra 山茶 · Ngu Hanh Son 五行山 · Lien Chieu 莲沼 · Cam Le 锦丽 · Hoi An 会安 · Hoa Vang 和荣.
- Currency: `CNY_RATE = 6.7` in `lib/price.ts` beside `KRW_RATE`, comment "Fetched 2026-12-15". Main price stays VND in Chinese units (万/亿 + 越南盾); reference price in yuan.
- Sheet: NEVER insert or move a column. `Zh Title`/`Zh Text` are appended: Sheet1 index 34/35 (columns AI/AJ, after `Telegram RU`), For Sale index 29/30 (columns AD/AE, after `Map Coords`).
- English is the per-field fallback everywhere (`forLang`, `localizedTitle`), never a blank.
- Until Task 9: `zh` stays `live: false`, absent from the sitemap and from every hreflang map, so nothing points Google at /zh.
- Repo rules (CLAUDE.md): never `git add -A`/`git add .`; stage explicit paths; commit with the repo's configured author (do not override it); leave `app/about/page.tsx` and `scripts/health-check.js` (another session's uncommitted WIP) untouched and unstaged. American English in any English copy. `npx tsc --noEmit` and `npm test` green at the end of every task.
- n8n: back up any workflow JSON before a PUT to `~/.openclaw/backups/n8n/<id>-20261215-pre-zh.json`; PUT body is exactly `{name,nodes,connections,settings}`; deactivate then reactivate after PUT.

## Review Focus

1. **Silent English fallback.** A zh page that compiles but renders English because a component branches `lang === 'ko' ? … : lang === 'ru' ? … : english` or reads a `forLang` table with no zh key. Expected: Chinese. Pinned by the rendered-text audit (Task 6 builds it; Task 7 must reach its bar).
2. **Links that drop the /zh prefix.** Clicking a card, nav item, breadcrumb, filter chip, or language-switcher option on a /zh page lands on an English URL. Expected: stays under /zh. Pinned by `langUrl.test.ts` zh cases (Task 3) and the audit's link check (Task 6).
3. **Sheet row shifts / maintain-sheet.** A script that rewrites rows (maintain-sheet.js 08/14/20 ICT, dedupe, expiry) drops or misaligns the appended Zh columns. Expected: Zh cells travel with their row. Pinned by Task 1 Step 6 and the backfill's Post-URL re-check (Task 2).
4. **Prices in zh.** Ranges, sale prices under 1 billion VND, and rent rounding. Expected: the exact strings in Task 4's tests.
5. **Payload bloat.** zh_text shipped in grid/map payloads (thousands of listings). Expected: blanked exactly like ko_text/ru_text. Pinned by Task 1 test.

---

### Task 1: Zh sheet columns and the listing data path

**Files:**
- Script: `~/.openclaw/scripts/add-zh-columns.js` (new, one-off)
- Modify: `lib/sheets.ts` (column maps at ~127 and ~155; parse at ~325 and ~430; phone/echo strip at ~335 and ~444), `lib/types.ts`, `lib/price.ts` (`localizedTitle`, `localizedText`), `lib/gridListing.ts`, `lib/listingSync.ts`, `lib/homeMap.ts`, `lib/crossCityEdit.ts`
- Test: `lib/localizedListing.test.ts` (new)

**Interfaces:**
- Produces: `Listing.zh_title?: string`, `Listing.zh_text?: string`; `localizedTitle(l, 'zh')` / `localizedText(l, 'zh')` return zh or English fallback; `R.ZH_TITLE=34, R.ZH_TEXT=35`, `FS.ZH_TITLE=29, FS.ZH_TEXT=30`.

- [ ] **Step 1:** Write `add-zh-columns.js`: OAuth exactly as `backfill-listing-langs.js` `auth()`. Read row 1 of `Sheet1` (A1:BZ1) and `For Sale`. Assert Sheet1 header[33]==='Telegram RU' and header[34], header[35] are empty; assert For Sale header[28]==='Map Coords' and [29],[30] empty. If the headers are already `Zh Title`/`Zh Text`, exit 0 ("already present"). Otherwise write `Zh Title`,`Zh Text` to Sheet1!AI1:AJ1 and 'For Sale'!AD1:AE1. Any other state → exit 1 without writing. Run it; then re-read and print both header rows to confirm.
- [ ] **Step 2: Write the failing test** `lib/localizedListing.test.ts`:
  ```ts
  assert.equal(localizedTitle({ title: 'T', zh_title: '中' }, 'zh'), '中');
  assert.equal(localizedTitle({ title: 'T', zh_title: '' }, 'zh'), 'T');
  assert.equal(localizedText({ text: 'B', zh_text: '正文' }, 'zh'), '正文');
  assert.equal(localizedText({ text: 'B' }, 'zh'), 'B');
  // toGridListing blanks zh_text like ko_text
  assert.equal(toGridListing({ ...sampleListing, zh_text: 'x'.repeat(500) }).zh_text, '');
  ```
  (build `sampleListing` the way existing tests build a Listing; `toGridListing` is in `lib/gridListing.ts`).
- [ ] **Step 3:** `npm test` → FAIL on the zh cases.
- [ ] **Step 4:** Implement: column constants; parse `zh_title: col(r, R.ZH_TITLE)`, `zh_text: col(r, R.ZH_TEXT)` (and FS); wrap `zh_text` in `stripAgentPhones(stripPromptEcho(...))` beside ko/ru; add the two optional fields to `Listing` in `lib/types.ts`; zh branches in `localizedTitle/Text` (signatures gain `zh_title?`/`zh_text?`); blank `zh_text` wherever `ko_text` is blanked (`gridListing.ts`, `listingSync.ts`, `homeMap.ts`) and add `zh_title: '', zh_text: ''` where `crossCityEdit.ts` lists the empty ko/ru fields. Confirm the Supabase `listings` sync stores the Listing object as JSON (`data`/`card`) so no migration is needed; if it maps fields to columns, STOP and report.
- [ ] **Step 5:** `npm test` and `npx tsc --noEmit` → PASS.
- [ ] **Step 6:** Verify maintain-sheet carries the new columns: confirm in `~/.openclaw/scripts/maintain-sheet.js` that both tabs are read as whole-tab ranges and written back with `padRow(r, header.length)` (lines ~639/761 and ~786/1064). Record the finding in the report. Do not run maintain-sheet.
- [ ] **Step 7: Commit** `lib/sheets.ts lib/types.ts lib/price.ts lib/gridListing.ts lib/listingSync.ts lib/homeMap.ts lib/crossCityEdit.ts lib/localizedListing.test.ts` — "Read Zh Title/Zh Text listing columns".

### Task 2: zh backfill for existing listings

**Files:**
- Create: `~/.openclaw/scripts/backfill-listing-zh.js` (modeled on `backfill-listing-langs.js`; do not modify that file)

**Interfaces:**
- Consumes: header names `Zh Title`/`Zh Text` from Task 1 (locate columns BY HEADER NAME; `Post URL`, `Post Title`, `Post Text` likewise).
- Produces: filled Zh cells; log at `~/.openclaw/data/backfill-zh.log`.

- [ ] **Step 1:** Write the script. CLI `--tab rentals|forsale [--limit N] [--dry-run]`. Translate the enriched ENGLISH `Post Title`/`Post Text` into Simplified Chinese with Gemini 2.5 Flash (JSON mode, temperature 0.3, batch 15, concurrency 2, 3 retries with backoff). Prompt includes the Global Constraints glossary and district names verbatim, "Simplified characters only", "never include phone numbers, Zalo, WhatsApp, or poster names", "keep numbers, prices and m² exactly as in the English", and "write naturally for Chinese readers renting/buying in Da Nang". Skip rows whose Zh Title is non-empty or whose English title is empty. Immediately before each batch write, re-read the Post URL column and drop any row whose Post URL no longer matches; write ONLY the two Zh cells per row (`values.batchUpdate`, RAW). Reject a result whose title contains no CJK character or contains any of `臺區買賣這來個們為與國對說時會後開關門` (Traditional-only forms) — leave the row for the next run. Print a final tally: written / skipped / rejected.
- [ ] **Step 2:** `--tab rentals --limit 10 --dry-run` → prints 10 proposed zh titles+texts, writes nothing. Read them: Simplified, natural, no phones, numbers unchanged, districts per glossary. Fix the prompt until they are.
- [ ] **Step 3:** `--tab rentals --limit 10` for real; re-read those 10 rows' Zh cells and Post URLs and confirm they match the right listings (compare the English title to the Chinese).
- [ ] **Step 4:** Launch the full run detached: `nohup sh -c 'node backfill-listing-zh.js --tab rentals; node backfill-listing-zh.js --tab forsale' >> ~/.openclaw/data/backfill-zh.log 2>&1 &`. Report the PID and first progress lines. Not committed (Mac scripts are not in git).

### Task 3: Locale core and compile-required zh tables

**Files:**
- Modify: `lib/translations.ts` (Lang + full `zh: Translations` object), `lib/locales.ts` (zh entry, `live: false`), `components/LanguageProvider.tsx` (`PREFIXED`), `lib/langUrl.ts` (SHAPES `{ prefix: '/zh', rent: '/zh/for-rent', sale: '/zh/for-sale' }` before the root shape), `lib/facets.ts` (`facetBase`, prefix, `listingHref`), `proxy.ts` (both `(vi|ko|ru)` regexes and the matcher list gain zh exactly like ko), `lib/footerPages.ts` (zh paths `/zh/about` … `/zh/terms`; `footerAlternates` adds `'zh-Hans'` ONLY when `localeOf('zh').live`), `lib/cities.ts`, `lib/cityJump.ts`, `lib/accountCopy.ts`, plus every file `npx tsc --noEmit` reports once `'zh'` is in `Lang` (measured 2026-12-15: SignupForm, AgentProfileView, DistrictComboPage, ForeignBuyerGuide, HomeMapLeaflet, ListingCard, ListingDetail, ListingLocationMap, ListingMapSection, ListingsMap, SiteFooter, accountCopy, districtCombosI18n, footerPages, translations).
- Replace local `type Lang = 'en' | 'vi' | 'ko' | 'ru'` copies (`lib/appPrice.ts`, `lib/mapMarkers.ts`, `lib/geo/shortPrice.ts`, `lib/agentCopy.ts` record key) with the shared `Lang` import so they are covered too.
- Test: `lib/langUrl.test.ts` (extend)

**Interfaces:**
- Produces: `Lang = 'en'|'vi'|'ko'|'ru'|'zh'`; `translations.zh`; `facetBase('rent','zh') === '/zh/for-rent'`; `listingHref(slug,'zh') === '/zh/listing/'+slug`; `getLangUrl(path,'zh')`; `FOOTER_PAGES.*.zh`.

- [ ] **Step 1: Failing tests** in `lib/langUrl.test.ts`:
  ```ts
  assert.equal(getLangUrl('/ko/for-rent', 'zh'), '/zh/for-rent');
  assert.equal(getLangUrl('/zh/for-sale', 'en'), '/for-sale');
  assert.equal(getLangUrl('/zh/listing/abc-123', 'vi'), '/vi/listing/abc-123');
  assert.equal(getLangUrl('/vi/gioi-thieu', 'zh'), '/zh/about');
  assert.equal(getLangUrl('/zh/knowledge', 'ru'), '/ru/knowledge');
  assert.equal(getLangUrl('/', 'zh'), '/zh');
  assert.equal(getLangUrl('/vi/thue/hai-chau', 'zh'), '/zh/for-rent/hai-chau');
  ```
  Also add to `lib/redirects.test.ts` the zh equivalent of any existing `/ko/listing/<slug>` case.
- [ ] **Step 2:** `npm test` → FAIL.
- [ ] **Step 3:** Implement the core files above. `translations.zh` is a complete `Translations` object written natively (Global Constraints glossary); count functions use `${n} 套房源`-style phrasing (no plural forms). Then fix every tsc error with real Chinese values — no `'TODO'`, no English placeholders.
- [ ] **Step 4:** `npx tsc --noEmit` and `npm test` → PASS. `grep -rn "'ko' | 'ru'" lib components app proxy.ts` shows no remaining local Lang unions that omit zh.
- [ ] **Step 5: Commit** the explicit file list — "Add zh to the locale core (hidden: live false)".

### Task 4: Prices, property types, districts, relative time in zh

**Files:**
- Modify: `lib/price.ts` (`CNY_RATE`, `ZH_TYPES`, `ZH_DISTRICTS`, `localizeType`/`localizeDistrict` zh branch, `convertPrice` zh cfg with `cnyFormat` + `zhSuffix`), `lib/appPrice.ts` (`mainFromUsd`, `refFromUsd`, range join, range suffix), `lib/geo/shortPrice.ts` (zh like en), `lib/mapMarkers.ts`, `lib/relativeTime.ts`, `lib/districts.ts` (`zhName`/`zhDescription` alongside koName — native 2–3 sentence descriptions per district)
- Test: `lib/appPrice.test.ts`, `lib/zhFormat.test.ts` (new)

- [ ] **Step 1: Failing tests** (VND_RATE 26300, CNY_RATE 6.7):
  ```ts
  assert.equal(mainPrice('$380/month', false, 'zh'), '1000万越南盾/月');
  assert.equal(mainPrice('$500/month', false, 'zh'), '1300万越南盾/月');
  assert.equal(mainPrice('$198,000', true, 'zh'), '52亿越南盾');
  assert.equal(mainPrice('$20,000', true, 'zh'), '5.26亿越南盾');
  assert.equal(mainPrice('$380-$475/month', false, 'zh'), '1000万–1250万越南盾/月');
  assert.equal(refPrice('$380/month', false, 'zh'), '≈ ¥2,550/月');
  assert.equal(refPrice('$500/month', false, 'zh'), '≈ ¥3,350/月');
  assert.equal(refPrice('$120,000', true, 'zh'), '≈ ¥80.4万');
  assert.equal(refPrice('$380-$475/month', false, 'zh'), '≈ ¥2,550–¥3,180/月');
  assert.equal(convertPrice('$380/month', 'zh'), '¥2,550/月');
  assert.equal(convertPrice('$262,000 for sale', 'zh'), '¥175.5万');
  assert.equal(localizeType('Apartment', 'zh'), '公寓');
  assert.equal(localizeDistrict('Ngu Hanh Son', 'zh'), '五行山');
  // relativeTime 'zh' → 刚刚 / 5分钟前 / 1小时前 / 3小时前 / 1天前 / 2周前 / 3个月前 / 2年前
  ```
  Rules these encode: rent main = VND rounded to nearest 500,000, shown in 万; sale ≥ 1e9 = nearest 1e8 in whole 亿; sale 1e8–1e9 = nearest 1e6 as 亿 with up to 2 decimals (trailing zeros trimmed); sale < 1e8 = whole 万. Yuan: ≥ 10,000 → `¥X万` to 1 decimal (trimmed); else round to nearest 10, comma-grouped. Ranges join with `–` (no spaces) and keep the shared suffix once. Write the zh relative-time assertions with a fixed `now`, in whatever form `relativeTime` takes its inputs.
- [ ] **Step 2:** `npm test` → FAIL. **Step 3:** implement. **Step 4:** `npm test`, `npx tsc --noEmit` → PASS.
- [ ] **Step 5: Commit** — "zh prices (VND in 万/亿, yuan reference), types, districts, relative time".

### Task 5: /zh routes and zh facet SEO copy

**Files:**
- Create: `app/zh/**` mirroring every file under `app/ko/**` (page.tsx, for-rent, for-sale incl. `[filter]` and `[filter]/[sub]`, loading files, listing/[slug], agents, agent/[slug], about, knowledge, contact, privacy-policy, terms). Metadata: Chinese title/description, `openGraph.locale: 'zh_CN'`, canonical `https://danangmls.com/zh/...`, `alternates.languages` = `{ en, 'x-default' }` only for now (the zh-Hans entries are added in Task 9).
- Create: `lib/facetSeoZh.ts` (`typeZh`, `foreignZh`, `facetSeoZh(f, mode)`, `facetContentZh(f, mode, count, typeFn, districtFn)`) — a native Chinese counterpart of `lib/facetSeoKoRu.ts` with the same return shapes.
- Modify: `lib/facetSeo.ts`, `lib/facets.ts` (`facetContent` zh branch), `lib/districtCombosI18n.ts` (verify real zh copy), `components/FacetPage.tsx` if it branches on ko.
- Test: extend `lib/facetsStudio.test.ts` and `lib/districtCombos.test.ts` with zh cases mirroring ko/ru (e.g. `comboPath('sale', c, 'zh') === '/zh/for-sale/hai-chau/apartment'`; zh studio h1 contains `开间`).

- [ ] **Step 1:** Read `node_modules/next/dist/docs/` for the route params/metadata conventions `app/ko` uses. Write failing zh tests; run → FAIL.
- [ ] **Step 2:** Create the routes and facet SEO module. Footer-page bodies (about/knowledge/contact/privacy/terms/agents/agent) are written in Chinese here, following the ko page structure. Privacy policy and terms carry the line `本中文版本仅供参考，如有歧义，以英文版本为准。`
- [ ] **Step 3:** `npm test`, `npx tsc --noEmit`, `npm run build` → PASS (build proves every zh route compiles).
- [ ] **Step 4: Commit** — "Add /zh routes and Chinese facet copy".

### Task 6: Rendered-text audit script

**Files:**
- Create: `scripts/zh-audit.ts` (run with `npx tsx scripts/zh-audit.ts [baseUrl]`, default `http://localhost:3111`)

- [ ] **Step 1:** Implement. Page list: `/zh`, `/zh/for-rent`, `/zh/for-sale`, one district facet, one type facet, one district/type combo, one rental listing, one sale listing (slugs picked from the first card links on the grid pages), `/zh/agents`, the first agent profile linked from it, `/zh/about`, `/zh/knowledge`, `/zh/contact`, `/zh/privacy-policy`, `/zh/terms`. For each: fetch HTML, drop `<script>`, `<style>`, `<noscript>` and comments; take visible text nodes plus `alt`, `title`, `placeholder`, `aria-label` values; flag a node as English when it matches `/[A-Za-z]{3,}(?:\s+[A-Za-z]{2,})+/` after removing allowlisted tokens (`DanangMLS`, `danangmls.com`, `WhatsApp`, `Zalo`, `Facebook`, `YouTube`, `Google`, `MLS`, agent display names, building/project proper names that are English in the source data such as `Sun Cosmo`, `Monarchy`). Also collect same-site `<a href>`s and flag any not starting with `/zh` unless allowlisted (`/account/*`, external, `tel:`, `mailto:`, `wa.me`, `zalo.me`). Listing title/body English (a listing without zh yet) is reported separately as "untranslated listing text", not furniture. Print per page: furniture-English count + first 10 samples, off-locale link count + samples. Exit 1 if any furniture English or off-locale link remains.
- [ ] **Step 2:** `npm run build && PORT=3111 npm start` in the background (check the startup line says it bound 3111 — a stale server on that port answers with an old build); run the audit; save the output path in the report. Expected to FAIL now; the output is Task 7's worklist.
- [ ] **Step 3: Commit** `scripts/zh-audit.ts` — "zh rendered-text audit".

### Task 7: Page furniture in Chinese

**Files (from the ko sweep history, commits 13bcb9e, 7cc8c54, 64a0ef8, 15eeeeb):** `components/HomeHero.tsx`, `FeaturedListings.tsx`, `FeaturedBlogs.tsx`, `VideoTours.tsx`, `RentalGuide.tsx`, `RentalOverview.tsx`, `PageSeoSection.tsx`, `PopularBuildings.tsx`, `ForeignEligibleBadge.tsx`, `RentalProcessVideo.tsx`, `ForeignBuyerGuide.tsx`, `ListingDetail.tsx`, `ListingCard.tsx`, `SiteHeader.tsx`, `SiteFooter.tsx`, `AgentContact.tsx`, `AgentProfileContact.tsx`, `AgentProfileView.tsx`, `AgentsDirectoryView.tsx`, `CityCombobox.tsx`, `HomeMap*.tsx`, `ListingsGrid.tsx`, `DistrictMap.tsx`; `lib/agentCopy.zh.ts` (new, like `agentCopy.ko.ts`) wired in `lib/agentCopy.ts`; `lib/agentContact.ts` zh branch; `lib/listingNotes.ts`, `lib/buildings.ts`, `lib/listingFormCopy.ts` where they branch on ko.

- [ ] **Step 1:** `grep -rn "'ko'\|ko:\|lang === 'ru'" components lib app/zh` — every site that gives ko its own copy must give zh its own copy. Add zh entries; use `forLang` tables where the file already does.
- [ ] **Step 2:** Rebuild, restart on 3111 (verify the startup line), run `scripts/zh-audit.ts`. Iterate until it exits 0.
- [ ] **Step 3:** `npx tsc --noEmit`, `npm test` → PASS. Headless Chrome screenshots of `/zh`, `/zh/for-rent`, one `/zh/listing/<slug>` at 1280 and 390 widths, saved in the scratchpad; look at them: no overflow from CJK line breaking, prices readable.
- [ ] **Step 4: Commit** explicit paths — "Chinese page copy for every component".

### Task 8: New listings arrive with Chinese

**Files:**
- n8n workflows `W1dGSXywd7BW73qB` (Rentals — 2. AI Enrichment v2) and `fKr33KoqjOM6bBpy` (For Sale — 2. AI Enrichment) via token `~/.openclaw/credentials/n8n/api-token.json` (`token`), base `https://blaremedia.app.n8n.cloud/api/v1`, header `X-N8N-API-KEY`
- Modify: `~/.openclaw/scripts/translate-submitted-listings.js`, `~/.openclaw/scripts/fix-submitted-listing-langs.js` (copy each to `<name>.bak-20261215-zh` first)

- [ ] **Step 1:** Back up both workflow JSONs. In each: the AI Agent prompt gains a CHINESE paragraph right after the KOREAN/RUSSIAN ones, same shape ("Also return `zh_title` and `zh_text` — a natural Simplified Chinese version … for Chinese readers renting/buying in Da Nang, NOT word-for-word; Simplified characters only; glossary …; no phone/Zalo/poster name"); the Structured Output Parser example gains `zh_title`/`zh_text`; the "Append row in sheet" node gains `"Zh Title":"={{ $json.output.zh_title }}"`, `"Zh Text":"={{ $json.output.zh_text }}"` and matching entries in its column schema (copy the Ko Title schema entry's shape). PUT, deactivate, reactivate. Re-GET and assert the three changes are present and `active: true`.
- [ ] **Step 2:** `translate-submitted-listings.js` / `fix-submitted-listing-langs.js`: also request `zh_title`/`zh_text` (same glossary lines) and write them to the `Zh Title`/`Zh Text` columns found by header name — only on tabs that HAVE those headers (Da Nang tabs now). The Zh columns are not contiguous with Vi..Ru, so write them as a second range per row. A tab without Zh headers behaves exactly as before. A missing zh in the model output must not block the vi/ko/ru write. `--dry-run` shows a Da Nang submitted row gets a zh proposal and a Saigon row does not.
- [ ] **Step 3:** Check `GET /executions?workflowId=<id>&limit=3` for each workflow; if a post-PUT execution exists, confirm it succeeded and its new row has Zh cells; otherwise record the time of the PUT so launch can check. Report.

### Task 9: Launch (controller task)

- [ ] **Step 1:** Backfill done: `~/.openclaw/data/backfill-zh.log` shows both tabs finished; rows with empty Zh Title among rows with a Post Title < 1% per tab (re-run for stragglers). Spot-check 10 random rows (Simplified, right listing).
- [ ] **Step 2:** Task 8: at least one new row per enrichment workflow since the PUT has Zh cells. If not, fix before launch.
- [ ] **Step 3:** Turn on: `locales.ts` zh `live: true`; sitemap adds zh everywhere it lists ko; every `alternates.languages` map that lists `ko` gains `'zh-Hans'` (footerAlternates, agentCopy, app/ko/*, app/ru/*) and every app/zh page lists itself as `'zh-Hans'`. Update copy that names the site's languages ("English, Vietnamese, Korean and Russian", "4 languages") in every language to include Chinese / five.
- [ ] **Step 4:** `npx tsc --noEmit`, `npm test`, `npm run build`, restart on 3111, `scripts/zh-audit.ts` → exit 0.
- [ ] **Step 5:** Commit explicit paths; deploy per CLAUDE.md (stash others' WIP, `vercel deploy --prod`, pop), confirm READY; `git push origin main`. `npx tsx scripts/zh-audit.ts https://danangmls.com` → exit 0; `/sitemap.xml` contains `/zh/`; hreflang `zh-Hans` present on `/ko` and `/zh/about`; headless screenshot of live `/zh`.
- [ ] **Step 6:** Memory topic file + MEMORY.md line, activity log line, board `done`.
