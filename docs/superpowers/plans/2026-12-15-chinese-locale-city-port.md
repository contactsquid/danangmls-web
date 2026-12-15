# Simplified Chinese on saigonmls / hanoimls / lotusmls: implementation plan

> **For agentic workers:** REQUIRED SUB-SKILL: use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task by task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give saigonmls.com, hanoimls.com and lotusmls.com the same Simplified Chinese locale that went live on danangmls.com on 2026-12-15: `/zh` routes, page copy, listing text, prices, sitemap and hreflang.

**Architecture:** Port danangmls's zh work (commits 8971d36..d710fdb) to each repo.
- Apply the files that are new or unchanged mechanically.
- Hand-port the divergent lib and component files, using the danangmls diff as the checklist.
- Rewrite every city-specific copy block, so no Da Nang text ever reaches another city's site.
- Data first: append Zh columns to the 6 city tabs, run the backfill (about 13,900 rows), and patch the 6 n8n enrichment workflows.
- Order: Saigon, then Hanoi (cloned from Saigon's port), then Lotus last, because Lotus canonicalizes Saigon, Hanoi and Da Nang listings to their city sites.

**Tech Stack:** Next.js 16.2.1 app router (per each repo's AGENTS.md this is NOT the Next.js you know; docs are in `node_modules/next/dist/docs/`), TypeScript, node:test, Google Sheets API, n8n REST API, Gemini 2.5 Flash (backfill), Vercel CLI.

**Spec:** `~/projects/danangmls-web/docs/superpowers/specs/2026-12-15-chinese-locale-design.md` ("ship on danangmls first; after Blake checks it, port … same pattern"). Blake approved the port on 2026-12-15.
**Recon:** `~/projects/danangmls-web/.superpowers/sdd/zh-port-recon.md`. It records the file divergence, sheet column indices, n8n workflow IDs, script gaps and traps. Implementers read the sections their task names.
**Reference implementation:** `~/projects/danangmls-web` main at d710fdb. Get the danangmls diff with `git -C ~/projects/danangmls-web diff 8971d36 d710fdb -- <path>`. The memory file `/Users/alissasparks/.claude/projects/-Users-alissasparks/memory/danangmls-chinese-zh-locale.md` summarizes it.

## Global Constraints

- **Locale identifiers:**
  - Code `zh`, URL prefix `/zh`, hreflang `zh-Hans`, OpenGraph locale `zh_CN`.
  - Switcher entry: `{ code: 'zh', flag: '🇨🇳', native: '简体中文', english: 'Chinese' }`.
- **Characters and audience:**
  - Simplified characters only; never Traditional.
  - Copy is native Simplified Chinese for Chinese expats already living in Vietnam.
  - Contact stays WhatsApp/Zalo. Never mention WeChat or Baidu.
- **Glossary** (use exactly):
  - Places and property types: 越南 Vietnam · 出租 for rent · 出售 for sale · 租房 renting · 买房 buying · 公寓 Apartment · 住宅 House · 别墅 Villa · 土地 Land · 商铺 Commercial · 开间 Studio.
  - Terms: 卧室 bedroom (`3室` / `3间卧室`) · 押金 deposit · 月租 monthly rent · 中介 / 经纪人 agent · 房源 listing(s) · 外国人可购买 foreign-buyer eligible · 越南盾 VND.
  - Cities: 胡志明市 Ho Chi Minh City / Saigon · 河内 Hanoi · 岘港 Da Nang · 会安 Hoi An. Other city names come from danangmls `lib/cityNames.json`.
  - Classifiers: land counts take 条 (listings) or 块/处, never 套.
- **Names that get Chinese and names that stay Latin:**
  - Districts get the Chinese names from Task 1's glossary.
  - Ward, street, building and project names stay in Latin script.
  - Lotus's non-city-site districts and wards (`public/data/districts/*.json`) stay Latin.
- **Numbers:**
  - VND main price in 万/亿, with no space and no thousands comma before the unit: `1300万越南盾`, `26亿越南盾`.
  - Values of 1亿 and above are always written in 亿.
  - Yuan reference uses `CNY_RATE = 6.7` (beside `KRW_RATE`, comment "Fetched 2026-12-15"). Yuan under 1万 is comma-grouped with ¥ (`¥3,350`).
  - Ranges join with `–` and no spaces.
  - No space between digits and Chinese characters.
- **No cross-city text:**
  - A city site's zh copy must never name another city as its own location.
  - No `岘港` on saigonmls/hanoimls page furniture, except where the English names Da Nang too, e.g. the city picker.
- **Sheet layout:** single spreadsheet `14hGuwUcb308n3h1ODyby97WqHa7uRUyyYAKMHgWnyUE`. NEVER insert or move a column. Zh Title / Zh Text are appended at the END of each tab:

  | Tab | Zh Title / Zh Text index | Columns |
  |---|---|---|
  | Saigon For Rent | 32/33 | AG/AH |
  | Saigon For Sale | 29/30 | AD/AE |
  | Hanoi For Rent | 32/33 | |
  | Hanoi For Sale | 29/30 | |
  | Lotus For Rent | 33/34 | AH/AI |
  | Lotus For Sale | 30/31 | AE/AF |
- **Fallback:** English is the per-field fallback everywhere (`forLang`, `localizedTitle`), never a blank.
- **Until each site's launch task:**
  - zh is `live: false` there.
  - zh is absent from that site's sitemap and from every hreflang map.
  - zh pages list only `{ en, 'x-default' }` plus their self canonical.
- **Repo rules** (each repo's CLAUDE.md):
  - Claim the folder on `~/.openclaw/scripts/coda-board.js` before changing it.
  - Never `git add -A` / `git add .`; stage explicit paths.
  - Commit with the repo's configured author (contactsquid); don't override it.
  - saigonmls-web and hanoimls-web hold another session's uncommitted `components/ListingDetail.tsx` hunk and untracked `lib/descriptionFormat.tsx` (Dec 9). Work in a git worktree; never touch the main checkout's working tree.
  - American English in English copy.
  - `npx tsc --noEmit` and `npm test` green at the end of every task.
- **n8n:**
  - Back up workflow JSON to `~/.openclaw/backups/n8n/<id>-20261215-pre-zh.json` before any PUT.
  - The PUT body is exactly `{name,nodes,connections,settings}`. Deactivate, then reactivate after the PUT.
  - Triggers must keep their current minute and hour parity. Pin them with cron expressions, because reactivation shifts interval schedules.
- **Sheet writes from the Mac:**
  - Hold writes during the city maintenance runs: `maintain-saigon.js` at 08/14/20 ICT :10 (saigon) / :15 (hanoi) / :20 (lotus). Hold from :57 to :30 around those hours.
  - Also hold ±3 min around each tab's hourly `dedupe-listings.js` minute (:20 saigon, :25 hanoi, :35 lotus).
  - Re-read Post URL right before every write and relocate by URL if rows shifted.

## Review Focus

1. **Da Nang copy leaking onto another city's site.** This is the most likely failure, because the zh strings are copied from danangmls. A Saigon visitor must never read 岘港 as "our city". Pinned by Task 4/5/6 `zh-audit.ts` `FORBIDDEN_CITY_WORDS`, which fails on `岘港`/`美溪`/`山茶`/`韩江` furniture outside the city picker.
2. **Lotus hreflang or canonical pointing at a city-site `/zh/listing/...` that does not exist yet.** Lotus listing pages for danang/saigon/hanoi canonicalize to the city site. The visitor expects that link to work. Pinned by the Task 6 test `cityCanonical zh prefix only for launched city sites`, plus the launch order in Task 7.
3. **Wrong city glossary in a translation prompt.** For example, the backfill or n8n Hanoi prompt carrying Saigon district names. Expected: every Chinese district name in a tab's output belongs to that tab's city. Pinned by the Task 2 `--self-test` case per city and the Task 3 per-workflow prompt check.
4. **n8n schedule shift or Lotus template rebuild.** Reactivation moves interval triggers, and `lotus-groups-apply.js` clones the Hanoi workflows into Lotus. Expected: enrichment keeps its minutes, and Lotus keeps a Lotus-appropriate zh paragraph after any re-apply. Pinned by Task 3 steps 4–5.
5. **Price amounts at unit boundaries** (≈1万, ≈1亿, ranges crossing 1亿) on city sites, where sale prices skew higher (Saigon/Hanoi 100亿+). Expected: `1亿`, `120亿`, never `10000万`. Pinned by the Task 4 port of `lib/zhFormat.test.ts` / `lib/zhPrice.test.ts` plus one Saigon-scale case.

---

### Task 1: City glossary (Saigon, Hanoi, Lotus)

**Files:**
- Create: `~/.openclaw/data/zh-city-glossary.json`, which is the single source for Tasks 2–6.

**Interfaces:**
- Produces:
  - `{ saigon: { city: '胡志明市', districts: { [englishKey]: zhName } }, hanoi: { city: '河内', districts: {...} }, lotus: { country: '越南' } }`.
  - English keys exactly as in saigonmls-web `lib/hcmcDistricts.ts` `HCMC_DISTRICTS` (24) and hanoimls-web `lib/cityDistricts.ts` `CITY_DISTRICTS` (30).
  - Per city, `landmarks: { [english]: zh }` only for landmarks the ko/ru copy names (e.g. Ben Thanh Market 滨城市场, Hoan Kiem Lake 还剑湖), and `glossaryParagraph: string`: the Chinese-rules paragraph Tasks 2 and 3 paste into prompts. It holds the city word, the district list and the rule that wards/streets/buildings stay Latin.

- [ ] **Step 1:** For each district, take the established Simplified Chinese name from its zh.wikipedia article title (convert Traditional titles to Simplified). Record the source URL per entry in a sibling `zh-city-glossary.sources.md`.
  - Numbered HCMC districts use `第N郡` (第1郡 … 第12郡); Thu Duc is `守德市`.
  - Hanoi urban districts end in 郡, rural ones in 县, and Son Tay is `山西市`.
  - If no article exists, write the name as Latin and say so in sources.md. Never invent characters.
- [ ] **Step 2:** Verify with `node -e` that every key in `HCMC_DISTRICTS` / `CITY_DISTRICTS` has an entry, that there are no extra keys, and that no value contains a character from `臺區縣門東邊廣紙`. Expected: 24 + 30 entries, 0 Traditional characters.
- [ ] **Step 3:** No commit (the file lives outside the repos). Give the path in the report.

### Task 2: Sheet pipeline for the six city tabs (Mac scripts + backfill)

**Files:**
- Modify:
  - `~/.openclaw/scripts/translate-submitted-listings.js` (make `ZH_RULES` per tab: city word + glossary paragraph from Task 1).
  - `~/.openclaw/scripts/add-zh-columns.js` (6 more TABS entries).
  - `~/.openclaw/scripts/backfill-listing-zh.js` (`--sheet "<tab>" --city danang|saigon|hanoi|lotus`; per-city prompt block; per-city hold windows from Global Constraints).
- Back up each script to `.bak-20261215-cityzh` first.

**Interfaces:**
- Consumes: Task 1 glossary.
- Produces: Zh headers on all 6 tabs, at the indices in Global Constraints, and Zh cells filled for ≥99% of rows that have Post Title + Post URL. `translate-submitted-listings.js` fills zh for new agent submissions on every tab.

- [ ] **Step 1:** Make `ZH_RULES` per tab first. Its `TABS` entries already carry the city. `--dry-run` on one Saigon row shows a prompt containing 胡志明市 and no 岘港. Expected: the dry-run prompt text is printed.
- [ ] **Step 2:** Run `add-zh-columns.js` for the 6 tabs. It appends 2 grid columns when the grid is full, writes the header pair, and asserts the previous last header is `Map Coords`. Read the headers back. Expected: the headers sit exactly at the Global Constraints indices.
- [ ] **Step 3:** Add `--city` prompt blocks and `--sheet` to `backfill-listing-zh.js`, plus a self-test case per city: a Hanoi sample yields a Hanoi district name and contains no 岘港. Run `--self-test`. Expected: all pass, including the existing unit-converter cases.
- [ ] **Step 4:** Dry-run 5 rows per tab and read the output: Simplified, correct city, 万/亿 amounts, Latin wards.
- [ ] **Step 5:** Launch detached runs in this order: Saigon rent, Saigon sale, Hanoi rent, Hanoi sale, Lotus rent, Lotus sale. Log to `~/.openclaw/data/backfill-zh-cities.log`. Claim `sheet` on the task board while running; mark it `done` at the end. Run straggler passes like the danangmls run.
- [ ] **Step 6:** Measure coverage per tab: empty Zh Title among rows with Post Title + URL, target <1%. Also count unit leftovers (`/\d{5,}万|百万|十亿/` outside idioms) and Traditional characters. Report the six numbers.

### Task 3: n8n enrichment (6 workflows)

**Files:** n8n workflows (IDs in recon §5):

| Site | Rentals | For Sale |
|---|---|---|
| Saigon | PbQ32fyn9oMWxHz0 | T6HmUX0XU4BQ4PnD |
| Hanoi | zf591VdKScaOCOTC | rDMWUz60bOh0D9BH |
| Lotus | LodaCjx95xI5Rv5k | OW0mQHkKUyPskiew |

Also `~/.openclaw/scripts/lotus-groups-apply.js` if its template handling needs it.

**Interfaces:**
- Consumes: Task 1 `glossaryParagraph`; the Zh headers from Task 2 Step 2.
- Produces: new rows on each tab arrive with Zh Title / Zh Text.

- [ ] **Step 1:** Back up all 6 workflows (Global Constraints path).
- [ ] **Step 2:** In each workflow, change the same three places as in danangmls W1dGSXywd7BW73qB:
  - Add a `CHINESE:` paragraph to the AI agent system message, using that city's glossary paragraph. On sale workflows only node `AI Agent1` carries language paragraphs.
  - Add `zh_title`/`zh_text` to the `Structured Output Parser` example.
  - Add `"Zh Title"`/`"Zh Text"` to `Append row in sheet` columns.value and schema.
- [ ] **Step 3:** Change each Schedule Trigger to a cron expression that keeps its current minute and 2-hour parity. Read the parity from the last 3 executions. For example, a trigger that ran at 01:07, 03:07 and 05:07 becomes `7 1-23/2 * * *`.
- [ ] **Step 4:** Read `lotus-groups-apply.js`. If it clones the Hanoi workflows into Lotus, make it substitute the Lotus `CHINESE:` paragraph (country-level, no Hanoi district list) when it clones. Patch the Lotus workflows last. Dry-run the apply script if it has a dry mode, and confirm the Lotus prompt has no Hanoi district list.
- [ ] **Step 5:** PUT, then deactivate and reactivate. GET back each workflow and confirm the 3 zh spots plus the cron expression. Then wait for the next scheduled run per workflow, or check its first execution after the PUT. Expected: execution success, and any new row on the tab has Zh cells. If no new rows arrived, record "unverified, no input".

### Task 4: saigonmls-web zh (hidden)

**Files (worktree `~/projects/saigonmls-web/.claude/worktrees/zh-locale`, branch `zh-locale` off main):**
- Apply mechanically from the danangmls diff (8971d36..d710fdb):
  - the new files: `app/zh/**`, `lib/zhAlternates.ts`, `components/RootShell.tsx`, `app/global-not-found.tsx`, `lib/agentCopy.zh.ts`, `lib/zhPrice.ts`, `lib/videoTourPrice.ts` only if `VideoTours` exists, `lib/zhCopy.test.ts`, `lib/zhFormat.test.ts`, `lib/zhPrice.test.ts`, `scripts/zh-audit.ts`;
  - the files identical to base: `lib/locales.ts`, `lib/langUrl.ts`, `lib/appPrice.ts`, `lib/propertyTypes.ts`, `lib/relativeTime.ts`, `lib/cities.ts`, `lib/buildings.ts`;
  - danangmls's `lib/cityNames.json` and `lib/cityJumpNames.json`.
- Restructure into per-locale root layouts: `git mv` app pages into `app/(en)/`, plus `app/{vi,ko,ru,zh}/layout.tsx`. Keep Saigon's own metadata, Search Console verification and brand strings from its current `app/layout.tsx` in `RootShell`/`ROOT_METADATA`.
- Hand-port, using the danangmls diff of each file as the checklist:
  - `lib/translations.ts`, `lib/price.ts`, `lib/hcmcDistricts.ts` (zh field from Task 1), `lib/districts.ts` (ZH_COPY, 24–25 Saigon paragraphs, written fresh), `lib/sheets.ts` (`ZH_TITLE: 32, ZH_TEXT: 33` rent; `29, 30` sale);
  - `lib/types.ts`, `lib/gridListing.ts`, `lib/listingSync.ts`, `lib/mapMarkers.ts`, `lib/footerPages.ts`, `lib/facets.ts`, `lib/facetSeo.ts`;
  - new `lib/facetSeoZh.ts`, written fresh for Saigon, twin of Saigon's `facetSeoKoRu.ts`;
  - `lib/districtCombosI18n.ts` (CITY 胡志明市), `lib/agentCopy.ts`, `lib/accountCopy.ts`, `lib/cityJump.ts`, `proxy.ts`, `next.config.ts` (zh redirects), `app/sitemap.ts`, `lib/schema.ts`;
  - every component with a ko branch (`grep -rln "ko:" components lib app`).
- `lib/descriptionFormat.tsx`: port danangmls's committed version (it includes 月租/租赁条件 and the full-width colon) and wire it into `ListingDetail.tsx`. This supersedes the main checkout's uncommitted Dec 9 hunk of the same feature, which Task 7 handles at merge.
- `scripts/zh-audit.ts`: retarget the host constant to saigonmls.com. Add `FORBIDDEN_CITY_WORDS = ['岘港','美溪','山茶','韩江','会安']`: furniture text containing one of them fails, except inside the city picker or switcher (`data-city-picker`).

**Interfaces:**
- Consumes: Task 1 glossary; Task 2 columns (code tolerates empty Zh cells via the English fallback).
- Produces: the same exported names as danangmls (`zhAlternates`, `fullAlternates`, `ZH_OPEN_GRAPH`, `cnyFormat`, `zhAmount`, `zhRange`, `CNY_RATE`, `ZH_TYPES`, `ZH_DISTRICTS`, `localizedTitle/Text` zh branch). zh stays `live: false`.

- [ ] **Step 1:** Port the danangmls tests (`zhFormat`, `zhPrice`, `zhCopy`, the localizedListing zh cases, the facets/districtCombos zh cases). Add the case `zhAmount(12_000_000_000) === '120亿'` and a Saigon facet assertion: `facetSeoZh` for District 1 apartments contains `第1郡` and not `岘港`. Run `npm test`. Expected: FAIL (missing modules).
- [ ] **Step 2:** Implement per the Files list.
- [ ] **Step 3:** `npx tsc --noEmit` + `npm test` pass.
- [ ] **Step 4:** Run `npm run build` and capture the route table before and after. Expected: identical, apart from the new `/zh/**` and locale `[...missing]` routes.
- [ ] **Step 5:** Run `PORT=3111 npm start` (check the bind line), then `npx tsx scripts/zh-audit.ts`. Expected: exit 0, 0 furniture, 0 off-locale, 0 forbidden-city hits. Also check en/vi/ko/ru home and `/for-rent` text against the base build: unchanged, apart from `<html lang>`.
- [ ] **Step 6:** Take headless screenshots of `/zh`, `/zh/for-rent` and one listing at 1280 into the scratchpad, and look at them.
- [ ] **Step 7:** Commit with explicit paths (several commits are fine). Don't merge or deploy.

### Task 5: hanoimls-web zh (hidden)

**Files:** worktree `~/projects/hanoimls-web/.claude/worktrees/zh-locale`. Start by cherry-picking Task 4's saigonmls commits (the two repos are near-identical; resolve conflicts by hand), then replace every Saigon-specific item:
- `lib/cityDistricts.ts` gets the zh field (30 names from Task 1).
- `lib/districts.ts` ZH_COPY: 31 Hanoi paragraphs, written fresh.
- `lib/facetSeoZh.ts`: written fresh for Hanoi.
- `lib/districtCombosI18n.ts` CITY becomes 河内; the translations zh block names Hanoi.
- The audit host becomes hanoimls.com, and `FORBIDDEN_CITY_WORDS` adds `胡志明市`/`第1郡` alongside the Da Nang words.

**Interfaces:** same as Task 4.

- [ ] **Step 1:** Cherry-pick. `grep -rn "胡志明\|第[0-9]*郡\|西贡" app lib components` must return 0 matches outside `cityNames.json`/`cityJumpNames.json` once the replacements are done.
- [ ] **Steps 2–6:** Same as Task 4 Steps 1 and 3–7, with Hanoi assertions (`facetSeoZh` for Hoan Kiem apartments contains `还剑郡`).

### Task 6: lotusmls-web zh (hidden) + app API

**Files:** worktree `~/projects/lotusmls-web/.claude/worktrees/zh-locale`.
- Same mechanical set and root-layout restructure as Task 4, keeping Lotus's own metadata.
- Lotus differs from the other three sites (recon §3 Lotus and §8). It has no districtCombos/cityJump/crossCityEdit.
- `lib/lotusSheet.ts`: add `zh: 33` (rent) / `zh: 30` (sale), plus `zh_title`/`zh_text` with the same strip wrappers.
- `lib/cityFacetsI18n.ts`: zh twin (country word 越南, TYPE_NOUN etc.).
- `lib/cityCanonical.ts`: `PREFIX.zh = '/zh'` and `zh-Hans` in `withCityCanonical`, gated by a `ZH_CITY_SITES` set that lists the city sources whose `/zh/listing` is live: `danangmls` now, saigonmls/hanoimls once Task 7 launches them. A source missing from the set keeps the zh page self-canonical on lotus.
- `lib/districts.ts`/`lib/cityDistricts.ts`: the same zh data as hanoimls, which keeps them byte-identical.
- Translations and page copy are country-level (Vietnam, 25 cities), written fresh.
- App API: `lib/appApi.ts` `AppLang`/`parseLang` add `'zh'`; the `/api/app/cities` payload adds `zh` city names (and `districtNames.zh` where Hanoi data exists); `lib/appRoutes.ts` profileEnquiry zh string and URL prefix; `appAgentListings.ts` listingCopy zh or the English fallback.
- `scripts/zh-audit.ts`: host lotusmls.com. `FORBIDDEN_CITY_WORDS` is empty, because Lotus legitimately names every city, but it adds a check that `<link rel=canonical>` on a sampled danang listing points to `https://danangmls.com/zh/listing/...`.

**Interfaces:**
- Consumes: Task 1 (`lotus` block + `hanoi` districts); Task 2 Lotus columns.
- Produces: `/api/app/*?lang=zh` returns zh titles and text (English fallback) and zh city names. The Expo app (`~/projects/lotusmls-app`) is NOT in this plan; it belongs to the app 1.1 plan.

- [ ] **Step 1:** Tests:
  - `cityCanonical zh prefix only for launched city sites`: a danangmls listing gets `https://danangmls.com/zh/listing/<slug>`, and a saigonmls listing stays on lotus while `saigonmls` is not in `ZH_CITY_SITES`.
  - `parseLang('zh') === 'zh'`.
  - the zh cities payload includes `河内`.
  - the ported zh format tests.
  - Run them. Expected: FAIL.
- [ ] **Steps 2–7:** Same as Task 4 Steps 2–7, plus `curl localhost:3111/api/app/listings?lang=zh&city=hanoi&limit=3` returning Chinese titles where the data has them.

### Task 7: Launch (controller; per site, Saigon → Hanoi → Lotus)

- [ ] **Step 1: Gate.**
  - Task 2 coverage is under 1% empty for that site's two tabs.
  - Task 3 shows at least one new zh row per workflow, or "unverified, no input" is recorded.
  - The site's task review is clean.
- [ ] **Step 2: Turn on** (dispatch, like danangmls Task 9):
  - `live: true`.
  - Sitemap gets zh wherever ko is listed, plus the zh hubs and zh facets.
  - Every alternates map that lists ko gains `'zh-Hans'`, and zh pages use `fullAlternates`.
  - Copy that counts the site's languages becomes five.
  - Lotus only: add each launched city source to `ZH_CITY_SITES`.
  - `tsc`, `test`, `build`, audit exit 0.
- [ ] **Step 3: Merge and deploy** per the repo's CLAUDE.md:
  1. In the main checkout, `git stash push -u -m "others-wip-zh-<site>"` and record the SHA.
  2. Fast-forward merge `zh-locale`.
  3. `vercel deploy --prod`, then confirm READY.
  4. `git stash apply <sha>`. On saigon/hanoi, the other session's `components/ListingDetail.tsx` hunk and `lib/descriptionFormat.tsx` are the same Rent/Terms feature the port now commits. If the apply conflicts, keep the committed version (`git checkout -- components/ListingDetail.tsx`), leave the stash entry in place (never drop it) so its owner can recover it, and note it in the ledger.
  5. `git push origin main`.
- [ ] **Step 4: Verify live.**
  - `npx tsx scripts/zh-audit.ts https://<site>` exits 0.
  - `/sitemap.xml` contains `/zh`.
  - `hrefLang="zh-Hans"` appears on `/ko` and `/zh/about`.
  - `<html lang="zh-Hans">` on `/zh`.
  - A headless screenshot of `/zh`, looked at.
- [ ] **Step 5:** After all three sites:
  - Update the memory topic file `danangmls-chinese-zh-locale.md` (rename the scope to all 4 sites) and its MEMORY.md line.
  - Add an activity-log line.
  - Mark the board claims done.
  - Message Blake on Telegram (`node ~/.openclaw/scripts/coda-telegram-poll.js --send`): all sites live, plus coverage numbers.
