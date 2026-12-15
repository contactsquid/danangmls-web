# Task 9 Steps 3-4 report (turn-on code)

## Changes
- lib/locales.ts: zh live true. lib/zhAlternates.ts: new fullAlternates() (en, vi, ko, ru, zh-Hans, x-default); zhAlternates uses it when a vi path is given.
- Alternates maps now full 5-language sets (reciprocal): home, for-rent, for-sale, listing in app/(en), vi, ko, ru, zh. Footer pages via footerAlternates (zh pages now use it). Agents/agent profiles via agentAlternates (+ 'zh-Hans'; zh pages now use it). FacetPage: en/vi/zh/ko/ru facet maps gain zh-Hans (maps still en+vi+zh-Hans, as before for en/vi). DistrictComboPage: LOCALES gains zh, key zh-Hans, zh no longer special-cased.
- app/sitemap.ts: zh added wherever ko listed (agent profiles, combos, footer pages). Sitemap never listed ko home/rent/sale/listings, so zh versions were not added either (180 zh URLs now).
- Copy "English, Vietnamese, Korean and Russian" -> + Chinese in en/vi/ko/ru: home descriptions, about, knowledge, HomeHero, agentCopy(.ts/.ko/.ru), public/llms.txt (also adds Chinese site link). zh copy already named five.
- Folded fixes: ForeignBuyerGuide zh "（原河口公寓项目）" -> "（原 The Estuary）" (the entry was Tuyên Sơn high-rise, not Masteri Rivera); 'The Estuary' added to BRAND_TOKENS in scripts/zh-audit.ts; ListingDetail 已失效 -> 已下架.
## Verification
tsc clean; npm test 166/166; build OK; server on 3111. zh-Hans hreflang present on /ko, /, /zh/about, /zh/for-rent, /for-rent/apartment, listing; all hrefs 200; /zh shows 简体中文; zh-audit exit 0 (TOTAL 0 0 21, PASS; zh-audit-run-launch.txt).
## Concerns
- Facet/combo maps for ko/ru facets unchanged in shape (canonical to en). schema.ts inLanguage still ['en','vi'] (untouched).
