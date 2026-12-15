# Simplified Chinese (zh) on danangmls.com — design

Date: 2026-12-15 · Owner: Blake · Status: draft for approval

## Why
Chinese-speaking customers who already live in Vietnam are browsing danangmls.com today and
talking to us. They read Mandarin in Simplified characters. Today they get English or
Vietnamese. Success = a Chinese customer can browse, filter and read every listing in
Simplified Chinese, the same way Korean and Russian visitors can.

## Goals
- A fifth site language, Simplified Chinese (`zh`, hreflang `zh-Hans`), at full parity with
  Korean/Russian: same routes, same page copy coverage, translated listing titles and bodies.
- New listings arrive with Chinese automatically; existing listings get a one-off backfill.
- Ship on danangmls first; after Blake checks it, port to saigonmls, hanoimls and lotusmls
  (separate follow-up plan, same pattern).

## Non-goals
- Traditional Chinese (Taiwan/Hong Kong).
- Baidu, WeChat, or anything aimed at people still in mainland China. Customers are already in
  Vietnam and use WhatsApp/Zalo; contact buttons stay as they are.
- Screenshot-friendly layouts (Blake: people screenshot us and it's annoying; don't encourage it).
- danang.homes, the homes.danangmls staff app, the Telegram channels.
- saigonmls/hanoimls/lotusmls in this phase.

## Anti-goals
- Chinese pages that are mostly English underneath (the ko/ru round-1 mistake: helpers existed
  but cards/links were vi-only ternaries). Done means measured: visible English strings on
  /zh pages counted from the rendered HTML, near zero.
- Shifting existing sheet columns. Every script and n8n node that reads the sheet by index
  would break.

## Approaches considered
1. **danangmls first, then the other three** — chosen by Blake. Catch translation/format
   mistakes once, then port.
2. All four at once — rejected: mistakes multiply ×4 before anyone sees them.
3. UI copy only, listings stay English — rejected: listing text is what customers read.

## Design (mirrors how ko/ru shipped, commits a9ed24f…15eeeeb)

### Site (danangmls-web)
- `lib/translations.ts` `Lang` gains `'zh'`; `lib/locales.ts` gains
  `{ code: 'zh', flag: '🇨🇳', native: '简体中文', english: 'Chinese' }`.
- `/zh/...` route tree copied from `/ko/...`: home, for-rent, for-sale (+ facet filter/sub
  pages), listing/[slug], agents + agent/[slug], about, knowledge (FAQ), contact,
  privacy-policy, terms. Listing slugs are the same English slugs (as ko/ru).
- Every per-language table grows a zh entry: translations, facets/facetSeo (zh twin of
  `facetSeoKoRu.ts`), districts, property types, relative time, agent copy, account copy,
  listing form copy, footer pages, RentalGuide, RentalOverview, PageSeoSection, HomeHero,
  FeaturedListings, ForeignBuyerGuide, map markers, etc. `forLang()` fallback to English
  stays, so a missed key degrades rather than breaks.
- Language switcher, `getLangUrl`, footer, sitemap and hreflang alternates include zh
  (`zh-Hans`), driven by the existing single tables.
- Prices: VND stays the main price (Chinese units: e.g. `1000万越南盾/月`,
  `35亿越南盾`); reference line in yuan, `≈ ¥2,800/月`, at a fixed rate constant like
  `RUB_RATE`. Area stays m².

### Listing text (sheet + pipeline)
- Append two columns at the END of each tab: Sheet1 `Zh Title`, `Zh Text` (after
  `Telegram RU`, cols 34–35); For Sale after `Map Coords` (cols 29–30). Nothing shifts.
- `lib/sheets.ts` reads them into `zh_title`/`zh_text`, wrapped in the same
  `stripAgentPhones(stripPromptEcho(...))` as ko/ru; `localizedTitle/Text` fall back to English
  per field; grid payload blanks `zh_text` like the others (`gridListing.ts`, `listingSync.ts`,
  `homeMap.ts`, `crossCityEdit.ts`). Confirm the Supabase `listings` sync carries zh fields
  (add columns if it stores them as columns rather than in a JSON blob).
- New listings: the rentals enrichment (`W1dGSXywd7BW73qB`) and For Sale enrichment
  (`fKr33KoqjOM6bBpy`) prompts and their sheet-write mapping add zh_title/zh_text; workflow
  JSON backed up before each PUT. Agent-submitted listings: `translate-submitted-listings.js`
  (and `fix-submitted-listing-langs.js`) add zh.
- Backfill: extend `backfill-listing-langs.js` with a zh mode (translate the enriched
  English, skip rows that already have Zh Title, re-check Post URL before write) for
  ~6,900 rentals + ~7,250 sale rows on Gemini 2.5 Flash — a few dollars.
- Check `maintain-sheet.js` and any other row-rewriting script carries the new columns
  through (it rewrites rows 3×/day).

### Translation quality
- Copy is written as native Simplified Chinese for Chinese expats renting/buying in Da Nang
  (standard real-estate terms: 出租, 出售, 公寓, 别墅, 卧室, 押金, 月租), not literal
  translation. Districts use their established Chinese names (e.g. 海洲郡, 山茶郡, 五行山郡,
  锦荔郡, 连沼郡, 和荣县) — final list in the plan.
- Privacy policy and terms: translated with a line saying the English version governs.

## Launch order (Coda's calls, from the builder check)
- **Backfill before launch.** Add the Zh columns and start the backfill first; it runs in
  the background (small batches, same safety rules as the ko/ru backfill, outside the
  08/14/20h maintain-sheet windows) while the site work is built. /zh goes live only once the
  backfill is done and the English-count check passes, so Google never indexes half-English pages.
- **Goes straight to production** (Blake's push-to-live default), including switcher, sitemap and
  hreflang. "After Blake checks it" gates porting to the other three sites, not danangmls launch.
- **Full facet parity with ko/ru**: every facet/sub page ko has, zh has, rendered the same way ko's
  are (no extra prebuilding). Facet copy is a zh twin of `facetSeoKoRu.ts`.
- Supabase `listings` stores listing data as JSON (`data`/`card`), so no migration.
- Yuan rate is a fixed constant like `RUB_RATE`.

## Left to the builder
- Exact file list and task order; the yuan rate constant and its value; Chinese district and
  property-type table; how to verify (rendered-text English count per /zh page type).

## Open
- None blocking. Optional: a Chinese-speaking agent eyeballs a few pages before Blake shares it.
