'use client';

import Link from 'next/link';
import { bedroomsLabel, bedroomsViPhrase, bedroomsDetail } from '@/lib/propertyTypes';
import AdminFbLinkPanel from './AdminFbLinkPanel';
import ListingMapSection from './ListingMapSection';
import Carousel from './Carousel';
import ListingCard from './ListingCard';
import ForeignEligibleBadge from './ForeignEligibleBadge';
import { useLanguage } from './LanguageProvider';
import { useEffect, useRef } from 'react';
import { reportStat } from '@/lib/stat';
import RunningCosts from './RunningCosts';
import AgentContact from './AgentContact';
import { isBelowServiceFloor, isApprovedAgent, AGENCY_PHONE, displayAgentName } from '@/lib/agentContact';
import type { Listing } from '@/lib/types';
import { forLang } from '@/lib/translations';
import { mainPrice, refPrice } from '@/lib/appPrice';
import { convertPrice, localizeType, localizeDistrict, localizedAltPrefix, firstImageAltPrefix, localizedTitle, localizedText, zhAltPrefix } from '@/lib/price';
import { getDistrict, districtCopy } from '@/lib/districts';
import { getListingNote } from '@/lib/listingNotes';
import { listingFieldHref, facetUrl, FOREIGN_FACET, facetBase } from '@/lib/facets';
import { relativeTime } from '@/lib/relativeTime';
import { renderDescription } from '@/lib/descriptionFormat';

interface Props {
  listing: Listing;
  similarListings?: Listing[];
  /** Slug of the agent's verified profile, resolved server-side. Undefined when
   *  the agent has no profile, which is the normal case. */
  agentSlug?: string | null;
  /** Resolved server-side from the agent's own post wording. False when unknown —
   *  a wa.me link to an unregistered number fails silently. */
  agentHasWhatsApp?: boolean;
  /** Facebook profile id, passed only when the post carried no phone at all. */
  agentMessenger?: string;
  /** The contact came from the by-post fallback, so the sheet row may have no agent name. */
  agentBorrowed?: boolean;
  /** Listing has left the live sheet; page stays 200 so the indexed URL survives. */
  archived?: boolean;
  /** Street address (posted manually), shown on /homedetails and /propertydetails pages. */
  address?: string;
  /** The property-history page for this listing's address. Passed ONLY for off-market (archived) listings:
   *  agents keep addresses secret, so an active listing must never link to it. */
  historyHref?: string;
  /** The building record (/apartmentdetails/<building>) for an apartment listing. Fine on ACTIVE listings too:
   *  a building's address doesn't reveal the unit (Blake, 2026-10-22). Houses never get this. */
  /** `units`/`unitsHref`: the building's live listings of this listing's kind (rent or sale) and their facet page. */
  /** `href` is omitted where the building record has no page in this language (zh). */
  building?: { name: string; href?: string; units: number; unitsHref: string };
}

// Vietnamese fallback title for listings without vi_title — keeps the H1
// from rendering raw English on /vi/listing/* pages. Sheet1 (rentals)
// doesn't have a VI_TITLE column yet, so most rentals hit this fallback.
// Pattern: "Cho thuê Nhà 3 phòng ngủ tại Sơn Trà, Đà Nẵng"
function viFallbackTitle(listing: Listing): string {
  const verb  = listing.forSale ? 'Bán' : 'Cho thuê';
  const type  = (listing.type ? localizeType(listing.type, 'vi') : 'Bất động sản').replace(/^./, c => c.toLowerCase());   // mid-sentence: "Cho thuê căn hộ…"
  const beds  = bedroomsViPhrase(listing.type, listing.bedrooms);
  const place = listing.district
    ? `${localizeDistrict(listing.district, 'vi')}, Đà Nẵng`
    : 'Đà Nẵng';
  return `${verb} ${type}${beds} tại ${place}`;
}

// "About <district>, Da Nang" reads differently in each language, so the whole
// heading is built per locale rather than concatenated around a translated name.
function districtHeading(name: string, lang: string): string {
  if (lang === 'vi') return `Tìm hiểu khu vực ${name}, Đà Nẵng`;
  if (lang === 'ko') return `다낭 ${name} 지역 안내`;
  if (lang === 'ru') return `О районе ${name}, Дананг`;
  if (lang === 'zh') return `岘港${name}区域介绍`;
  return `About ${name} District, Da Nang`;
}

export default function ListingDetail({ listing, archived = false, similarListings = [], agentSlug = null, agentHasWhatsApp = false, agentMessenger = '', agentBorrowed = false, address, historyHref, building }: Props) {
  const { lang, t } = useLanguage();

  // One view per mount. React 18 StrictMode double-invokes effects in dev, and a
  // language switch re-renders this component — the ref keeps either from
  // counting the same read twice. Archived listings are excluded: nobody should
  // see traffic on a property that is no longer available.
  const viewCounted = useRef(false);
  useEffect(() => {
    if (viewCounted.current || archived || !listing.slug) return;
    viewCounted.current = true;
    reportStat(listing.slug, 'view', listing.agent);
  }, [listing.slug, listing.agent, archived]);
  const images = listing.images.filter(Boolean);
  // "Listed" date for the detail page (not on thumbnails), shown as relative
  // time ("3 days ago") instead of an absolute date. Shown in the ACTIVE
  // language only (English on EN view, Vietnamese on /vi).
  const listedDate = relativeTime(listing.date, lang);
  const displayTitle = lang === 'vi'
    ? (listing.vi_title || viFallbackTitle(listing))
    : localizedTitle(listing, lang);
  // localizedText is vi-identical (vi_text || text) and adds ko/ru.
  const sourceText   = localizedText(listing, lang);
  const displayPrice = listing.price ? (mainPrice(listing.price, listing.forSale, lang) ?? convertPrice(listing.price, lang)) : listing.price;
  const refText = listing.price ? refPrice(listing.price, listing.forSale, lang) : '';

  // Approved agents are DanangMLS's own people (Blake, his wife, staff). Their
  // listings carry the AGENCY line rather than a scraped number, so they get the
  // full button set — WhatsApp and Website included, because unlike a scraped
  // agent we know the agency line is on WhatsApp and we know the website. This
  // applies at ANY price: if Blake or his staff post something under the floor it
  // is still their listing, it just shows whoever posted it by name.
  const approved = !archived && Boolean(listing.agent) && isApprovedAgent(listing.agent);

  // Otherwise hand the enquiry to the scraped agent when this is a rental below
  // the 25,000,000 ₫ service floor AND we actually have their number. An ARCHIVED
  // listing keeps the agency block: the property is gone, so pointing a customer
  // at the agent for it would waste both their time.
  const handOffToAgent =
    !approved &&
    !archived &&
    (Boolean(listing.agentPhone) || Boolean(agentMessenger)) &&
    (Boolean(listing.agent) || agentBorrowed) &&
    isBelowServiceFloor(listing);

  // Sub-floor listing we could NOT hand to an agent (no number captured, e.g. the
  // post wrote its WhatsApp number in an obfuscated form). The agency line is the
  // dead end this routing exists to avoid: it lands these enquiries on Vy, who does
  // not service them (Blake 2026-12-17, bright-studio fo6s27 at $209/mo). Show no
  // contact block at all rather than the agency's.
  const subFloorNoAgent =
    !approved && !archived && !handOffToAgent && !listing.forSale && isBelowServiceFloor(listing);

  // Type / bedrooms / district each link to their facet page (rent or sale) when
  // one exists; listingFieldHref returns null otherwise (e.g. unknown district).
  const detailMode = listing.forSale ? 'sale' : 'rent';
  const typeHref = listing.type     ? listingFieldHref('type', listing.type, detailMode, lang) : null;
  const bedsLabel = bedroomsLabel(listing.type, listing.bedrooms, t);
  // Key-details tile: a studio reads "Studio", never "0 Bedrooms" / "0间卧室".
  const bedsDetail = bedroomsDetail(listing.type, listing.bedrooms, t, lang);
  const bedsKey = bedsLabel === t.studio ? 'studio' : String(listing.bedrooms);   // studio → /studio page
  const bedsHref = listing.bedrooms ? listingFieldHref('bedrooms', bedsKey, detailMode, lang) : null;
  const distHref = listing.district ? listingFieldHref('district', listing.district, detailMode, lang) : null;
  const browseVerb = listing.forSale
    ? forLang({ en: 'for sale', vi: 'đang bán', ko: '매매', ru: 'на продажу', zh: '出售房源' }, lang)
    : forLang({ en: 'rentals', vi: 'cho thuê', ko: '임대', ru: 'в аренду', zh: '出租房源' }, lang);
  const districtInfo = getDistrict(listing.district);

  const altPrefix = localizedAltPrefix(
    { bedrooms: listing.bedrooms, type: listing.type, district: listing.district, forSale: listing.forSale },
    lang,
  );
  // First photo leads with a high-volume search keyphrase (rotated per listing
  // for houses) — the image most likely indexed in Google image search.
  const firstAltPrefix = firstImageAltPrefix(
    { bedrooms: listing.bedrooms, type: listing.type, district: listing.district, forSale: listing.forSale, slug: listing.slug },
    lang,
  );

  const cleanText = sourceText
    // Strip inline contact block that may be appended without a preceding newline
    .replace(/\s*📞[\s\S]*$/, '')
    .split('\n')
    .filter(line => !/zalo|whatsapp|danang4homes|danang\.homes|contact information|\+84\s*\d|📞|📱|📧|🌐/i.test(line))
    .join('\n')
    .trim();

  return (
    <main className="max-w-5xl mx-auto px-4 sm:px-6 py-8">
      {archived && (
        <div className="mb-6 p-4 bg-slate-100 border border-slate-300 rounded-xl text-sm text-slate-700">
          <p className="font-semibold mb-1">
            {forLang({
              en: 'This listing is no longer available',
              vi: 'Tin đăng này không còn hiệu lực',
              ko: '이 매물은 더 이상 제공되지 않습니다',
              ru: 'Это объявление больше не актуально',
              zh: '该房源已下架',
            }, lang)}
          </p>
          <p className="leading-relaxed">
            {forLang({
              en: 'It has been taken off the market. The details below are kept for reference — browse similar listings further down, or see everything currently available.',
              vi: 'Bất động sản này đã rút khỏi thị trường. Thông tin bên dưới được lưu lại để bạn tham khảo; bạn có thể xem các tin tương tự ở cuối trang hoặc toàn bộ tin đang đăng.',
              ko: '이 매물은 현재 거래가 종료되었습니다. 아래 정보는 참고용으로 보관되어 있습니다. 비슷한 매물은 아래에서, 현재 가능한 매물은 전체 목록에서 확인하세요.',
              ru: 'Объект снят с рынка. Информация ниже сохранена для справки — посмотрите похожие объекты ниже или весь актуальный список.',
              zh: '该房源已下架，以下信息仅供参考。可以往下查看相似房源，或浏览全部在线房源。',
            }, lang)}
          </p>
          {historyHref && (
            <Link href={historyHref} className="mt-2 inline-block font-semibold text-blue-700 hover:underline">
              {forLang({ en: "See this property's history", vi: 'Xem lịch sử của căn nhà này', ko: '이 부동산의 이력 보기', ru: 'История этого объекта', zh: '查看这处房产的历史记录' }, lang)} →
            </Link>
          )}
        </div>
      )}
      <Link href={facetBase(listing.forSale ? 'sale' : 'rent', lang)} className="inline-flex items-center gap-1 text-sm text-blue-600 hover:underline mb-6">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
        </svg>
        {t.backToListings}
      </Link>

      <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden">
        {/* Off market badge on the main photo (Zillow-style, Blake 2026-10-22): kept listings stay up so the
            property-history page can link to them. */}
        <div className="relative">
          <Carousel images={images} title={listing.title} altPrefix={altPrefix} firstAltPrefix={firstAltPrefix} />
          {archived && (
            <span className="pointer-events-none absolute top-4 left-4 z-10 inline-flex items-center gap-1.5 rounded-full bg-white px-3.5 py-1.5 text-sm font-semibold text-slate-900 shadow">
              <span className="h-2 w-2 rounded-full bg-slate-500" aria-hidden="true" />
              {forLang({ en: 'Off market', vi: 'Ngừng giao dịch', ko: '거래 종료', ru: 'Снято с продажи', zh: '已下架' }, lang)}
            </span>
          )}
        </div>

        <div className="p-6 sm:p-8">
          {/* Price + badges */}
          <div className="flex flex-wrap items-start justify-between gap-3 mb-4">
            <p className="text-3xl font-bold text-slate-900">
              {displayPrice ? <>{displayPrice}{refText && lang === 'zh' && <wbr />}{refText && <span className={`text-slate-500 text-lg font-normal${lang === 'zh' ? ' whitespace-nowrap' : ''}`}>  {refText}</span>}</> : <span className="text-slate-400 text-xl font-normal">{forLang({ en: 'Price on request', vi: 'Giá liên hệ', ko: '가격 문의', ru: 'Цена по запросу', zh: '价格面议' }, lang)}</span>}
            </p>
            <div className="flex flex-wrap gap-2">
              {listing.type && (
                typeHref ? (
                  <Link
                    href={typeHref}
                    title={lang === 'zh' ? `查看全部${localizeType(listing.type, lang)}${browseVerb}` : lang === 'vi' ? `Xem tất cả ${localizeType(listing.type, lang)} ${browseVerb}` : `Browse all ${localizeType(listing.type, lang)} ${browseVerb}`}
                    className="bg-blue-50 text-blue-700 text-xs font-medium px-3 py-1 rounded-full hover:bg-blue-100 hover:underline transition-colors"
                  >
                    {localizeType(listing.type, lang)}
                  </Link>
                ) : (
                  <span className="bg-blue-50 text-blue-700 text-xs font-medium px-3 py-1 rounded-full">
                    {localizeType(listing.type, lang)}
                  </span>
                )
              )}
              {bedsLabel && (
                bedsHref ? (
                  <Link
                    href={bedsHref}
                    title={lang === 'zh' ? (bedsKey === 'studio' ? `查看开间${browseVerb}` : `查看${listing.bedrooms}室${browseVerb}`) : bedsKey === 'studio' ? (lang === 'vi' ? `Xem căn hộ studio ${browseVerb}` : `Browse studio apartments ${browseVerb}`) : lang === 'vi' ? `Xem bất động sản ${listing.bedrooms} phòng ngủ ${browseVerb}` : `Browse ${listing.bedrooms}-bedroom ${browseVerb}`}
                    className="bg-slate-100 text-slate-600 text-xs font-medium px-3 py-1 rounded-full hover:bg-slate-200 hover:underline transition-colors"
                  >
                    🛏 {bedsLabel}
                  </Link>
                ) : (
                  <span className="bg-slate-100 text-slate-600 text-xs font-medium px-3 py-1 rounded-full">
                    🛏 {bedsLabel}
                  </span>
                )
              )}
            </div>
          </div>

          {listing.foreignEligible && (
            <div className="mb-3">
              <ForeignEligibleBadge buildingName={listing.foreignEligibleBuilding} size="md"
                href={listing.forSale ? facetUrl('sale', lang, FOREIGN_FACET) : undefined} />
            </div>
          )}
          <h1 data-listing-text className="text-2xl sm:text-3xl font-bold text-slate-900 mb-2">{displayTitle}</h1>
          {address && <p className="text-base font-semibold text-slate-700 mb-1">📍 {address}</p>}
          {building && (
            <div className="mb-2 flex flex-col items-start gap-1">
              {building.units > 1 && (
                <Link href={building.unitsHref} className="text-sm font-semibold text-blue-700 hover:underline">
                  {forLang({ en: `See all ${building.units} units available in ${building.name}`, vi: `Xem tất cả ${building.units} căn đang có tại ${building.name}`, ko: `${building.name} 매물 ${building.units}개 모두 보기`, ru: `Все предложения в ${building.name} (${building.units})`, zh: `查看 ${building.name} 全部 ${building.units} 条在线房源` }, lang)} →
                </Link>
              )}
              {building.href && <Link href={building.href} className="text-sm font-semibold text-blue-700 hover:underline">
                {forLang({ en: `${building.name}: building record and listing history`, vi: `${building.name}: lịch sử tin đăng của tòa nhà`, ko: `${building.name}: 건물 매물 이력`, ru: `${building.name}: история объявлений в здании`, zh: `${building.name}：楼盘档案与房源历史` }, lang)} →
              </Link>}
            </div>
          )}
          {(listing.type || listing.district) && (
            <h2 className="text-base font-medium text-slate-500 mb-6">
              {lang === 'zh' ? zhAltPrefix(0, listing.type, listing.district, listing.forSale) : [
                listing.type  ? localizeType(listing.type, lang)                             : null,
                listing.forSale ? (lang === 'vi' ? 'bán tại' : 'for sale in') : (lang === 'vi' ? 'cho thuê tại' : 'for rent in'),
                (listing.district ? localizeDistrict(listing.district, lang) + ', ' : '') + ({ vi: 'Đà Nẵng, Việt Nam', ko: '베트남 다낭', ru: 'Дананг, Вьетнам' }[lang as string] ?? 'Da Nang, Vietnam'),
              ].filter(Boolean).join(' ')}
            </h2>
          )}

          {/* Key details grid */}
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-4 mb-6 p-4 bg-slate-50 rounded-xl">
            {listing.district && (
              <div>
                <p className="text-xs text-slate-400 mb-1">{t.district}</p>
                {distHref ? (
                  <Link href={distHref} className="font-semibold text-blue-700 hover:underline">📍 {localizeDistrict(listing.district, lang)}</Link>
                ) : (
                  <p className="font-semibold text-slate-800">📍 {localizeDistrict(listing.district, lang)}</p>
                )}
              </div>
            )}
            {bedsDetail && (
              <div>
                <p className="text-xs text-slate-400 mb-1">{t.bedrooms}</p>
                <p className="font-semibold text-slate-800">{bedsDetail}</p>
              </div>
            )}
            {listing.agent && (
              <div>
                <p className="text-xs text-slate-400 mb-1">{t.agent}</p>
                {/* Links to the agent's profile only when they have a verified
                    one. Most sheet agents never signed up, so this stays plain
                    text for the majority of listings. */}
                {agentSlug ? (
                  <Link data-listing-text href={lang === 'zh' ? `/zh/agent/${agentSlug}` : `/agent/${agentSlug}`} className="font-semibold text-blue-700 hover:underline">
                    {displayAgentName(listing.agent)}
                  </Link>
                ) : (
                  // Scraped agent name from the sheet (listing data, not page copy).
                  <p data-listing-text className="font-semibold text-slate-800">{displayAgentName(listing.agent)}</p>
                )}
              </div>
            )}
            {listedDate && (
              <div>
                <p className="text-xs text-slate-400 mb-1">{t.listed}</p>
                <p className="font-semibold text-slate-800">🗓 {listedDate}</p>
              </div>
            )}
          </div>

          {/* Admin-only: link back to the Facebook post this listing was scraped
              from, for comparing our copy/price against the source. Never shown
              to public visitors — postUrl is an internal Facebook group link.
              Resolved client-side; see AdminFbLinkPanel for why. */}
          {listing.postUrl && <AdminFbLinkPanel postUrl={listing.postUrl} />}

          {/* Contact.
              Sub-floor rentals (< 30,000,000 ₫/mo) route to the agent who holds the
              listing instead of the agency line — those are enquiries DanangMLS does
              not service, and sending them back to Facebook was a dead end. Falls
              through to the agency block whenever there is no usable number
              (~8% of sub-floor rentals) or the listing is at/above the floor. */}
          {approved ? (
            <AgentContact
              agents={[{
                name: displayAgentName(listing.agent),
                phone: AGENCY_PHONE,
                profileSlug: agentSlug,
                hasWhatsApp: true,     // the agency line is on WhatsApp
                showWebsite: true,
              }]}
              listing={listing}
              lang={lang}
              agentName={listing.agent}
            />
          ) : handOffToAgent ? (
            <AgentContact
              agents={[{
                name: displayAgentName(listing.agent),
                phone: listing.agentPhone || '',
                messenger: listing.agentPhone ? undefined : agentMessenger,
                profileSlug: agentSlug,
                // Only when this agent's own post named it — see lib/agentChannels.ts.
                hasWhatsApp: agentHasWhatsApp,
                showWebsite: false,
              }]}
              listing={listing}
              lang={lang}
              agentName={listing.agent}
            />
          ) : subFloorNoAgent ? null : (
            /* Everything else — above-floor listings, archived ones, and sub-floor
               rows with no usable agent number — carries the AGENCY line, named as
               Vy Tran (was "Da Nang Homes" until 2026-09-21). Blake: "There is always more than one contact person
               for every property", so showing the agency as a second contact is
               accurate even when the scraped agent is someone else. Listings the
               team actually posted keep their own name (Vy Tran, Blake Barnett)
               via the approved-agent branch above. */
            <AgentContact
              agents={[{
                name: 'Vy Tran',
                phone: AGENCY_PHONE,
                profileSlug: null,   // no agent profile exists for the agency
                hasWhatsApp: true,
                showWebsite: true,
              }]}
              listing={listing}
              lang={lang}
              agentName={listing.agent}
            />
          )}

          {/* Per-listing highlighted note (e.g. flexible lease, recent renovation) */}
          {(() => {
            const note = getListingNote(listing.slug, lang);
            if (!note) return null;
            return (
              <div className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl">
                <p className="text-amber-900 leading-relaxed text-sm font-medium">⭐ {note}</p>
              </div>
            );
          })()}

          {/* Description */}
          {cleanText && (
            <div className="mb-8">
              <h2 className="text-sm font-semibold text-slate-500 uppercase tracking-wide mb-3">{t.description}</h2>
              <p data-listing-text className="text-slate-700 leading-relaxed whitespace-pre-line">{renderDescription(cleanText)}</p>

              {/* Rentals only. Da Nang quotes monthly rent against a 1-year term
                  and marks it up for shorter stays, so a bare monthly figure
                  reads as cheaper than a short let will actually be. Stated once
                  here rather than baked into each description, so it also covers
                  the scraped rows — which is most of them. */}
              {!listing.forSale && (
                <p className="mt-3 text-sm text-slate-500">
                  {forLang({
                    en: '* Rental rates are based on 1-year rental terms. The rate may increase for shorter stays.',
                    vi: '* Giá thuê áp dụng cho hợp đồng 1 năm; thuê ngắn hạn giá có thể cao hơn.',
                    ko: '* 임대료는 1년 계약 기준입니다. 단기 임대의 경우 임대료가 올라갈 수 있습니다.',
                    ru: '* Стоимость указана для аренды на 1 год. При более коротком сроке она может быть выше.',
                    zh: '* 租金按一年租期计算，租期较短时租金可能会上调。',
                  }, lang)}
                </p>
              )}
            </div>
          )}

          {/* Running costs, when the source post stated them. Renders nothing
              when it did not, which today is most listings — see lib/runningCosts.ts. */}
          <RunningCosts text={sourceText} />

          {/* District section */}
          {districtInfo && (
            <div className="mb-8">
              <h2 className="text-lg font-bold text-slate-800 mb-3">
                {districtHeading(districtCopy(districtInfo, lang).name, lang)}
              </h2>
              <p className="text-slate-600 leading-relaxed mb-4">
                {districtCopy(districtInfo, lang).description}
              </p>
              {/* This listing + its similar listings on our own map, loaded when
                  scrolled near (was an openstreetmap.org embed). */}
              <ListingMapSection listing={listing} similar={similarListings} />
            </div>
          )}

          {/* Agent awareness callout */}
          <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl text-sm text-amber-900">
            <p className="font-semibold mb-1">⚠️ {forLang({ en: 'Browsing Facebook for listings?', vi: 'Bạn đang tìm nhà trên Facebook?', ko: '페이스북에서 매물을 찾고 계신가요?', ru: 'Ищете жильё в Facebook?', zh: '在 Facebook 上找房？' }, lang)}</p>
            <p className="leading-relaxed">
              {forLang({
                en: 'Be aware of the risks of using unverified agents. ',
                vi: 'Hãy cẩn trọng khi làm việc với môi giới chưa được xác minh. ',
                ko: '검증되지 않은 중개인을 이용할 때의 위험을 알아두세요. ',
                ru: 'Помните о рисках при работе с непроверенными агентами. ',
                zh: '请留意与未经核实的中介打交道的风险。',
              }, lang)}
              <a
                href="https://danang.homes/renting-in-da-nang-agents-on-facebook-vs-trusted-professionals/"
                target="_blank"
                rel="noopener noreferrer"
                className="font-semibold underline hover:text-amber-700"
              >
                {forLang({ en: 'Read our guide before you proceed →', vi: 'Đọc hướng dẫn trước khi giao dịch →', ko: '진행하기 전에 안내를 읽어보세요 →', ru: 'Прочитайте наш гид, прежде чем продолжить →', zh: '继续之前，请先阅读我们的指南 →' }, lang)}
              </a>
            </p>
          </div>

          {/* Hub link */}
          <div className="mt-6 pt-6 border-t border-slate-100 text-center">
            <Link
              href={facetBase(listing.forSale ? 'sale' : 'rent', lang)}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-blue-600 hover:underline"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
              {listing.forSale
                ? forLang({ en: 'View more properties for sale in Da Nang', vi: 'Xem thêm bất động sản đang bán tại Đà Nẵng', ko: '다낭 매매 매물 더 보기', ru: 'Смотреть больше объектов на продажу в Дананге', zh: '查看更多岘港出售房源' }, lang)
                : forLang({ en: 'View more rentals in Da Nang', vi: 'Xem thêm nhà cho thuê tại Đà Nẵng', ko: '다낭 임대 매물 더 보기', ru: 'Смотреть больше вариантов аренды в Дананге', zh: '查看更多岘港出租房源' }, lang)}
            </Link>
          </div>
        </div>
      </div>

      {/* Similar listings */}
      {similarListings.length > 0 && (
        <div className="max-w-5xl mx-auto px-4 sm:px-6 mt-10 mb-12">
          <h2 className="text-lg font-bold text-slate-800 mb-5">
            {forLang({ en: 'Similar Listings', vi: 'Tin đăng tương tự', ko: '비슷한 매물', ru: 'Похожие объекты', zh: '相似房源' }, lang)}
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {similarListings.map(l => (
              <ListingCard key={l.slug} listing={l} />
            ))}
          </div>
        </div>
      )}
    </main>
  );
}
