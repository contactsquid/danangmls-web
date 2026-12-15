'use client';

import type { ReactNode } from 'react';
import { bedroomsLabel, bedroomsViPhrase } from '@/lib/propertyTypes';
import Link from 'next/link';
import Carousel from './Carousel';
import ForeignEligibleBadge from './ForeignEligibleBadge';
import { Listing } from '@/lib/types';
import { useLanguage } from './LanguageProvider';
import { forLang } from '@/lib/translations';
import { mainPrice, refPrice } from '@/lib/appPrice';
import { convertPrice, localizeType, localizeDistrict, localizedAltPrefix, firstImageAltPrefix, localizedTitle } from '@/lib/price';
import { listingFieldHref, facetUrl, FOREIGN_FACET, listingHref } from '@/lib/facets';

interface Props {
  listing: Listing;
  // Set on the handful of cards that render above the fold. Everything else
  // stays fully lazy, so a long grid does not queue dozens of image requests
  // ahead of the JavaScript it needs to become interactive.
  priority?: boolean;
}

// A meta chip that becomes a facet link when the field maps to a facet page;
// linked chips are blue (clickable), non-linkable ones stay plain slate.
function MetaChip({ href, title, children }: { href: string | null; title?: string; children: ReactNode }) {
  const base = 'inline-flex items-center gap-1 text-xs rounded-full px-2.5 py-1 transition-colors';
  return href
    ? <Link href={href} title={title} className={`${base} text-blue-700 bg-blue-50 hover:bg-blue-100 hover:underline`}>{children}</Link>
    : <span className={`${base} text-slate-500 bg-slate-50`}>{children}</span>;
}

// Vietnamese fallback title for listings without vi_title (most rentals,
// since Sheet1 has no VI_TITLE column yet). Keeps thumbnails in language
// parity with detail pages, which already use the same fallback.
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

export default function ListingCard({ listing, priority = false }: Props) {
  const { lang, t } = useLanguage();
  const mode = listing.forSale ? 'sale' : 'rent';
  const zhVerb = listing.forSale ? '出售' : '出租';
  // vi keeps its generated fallback title; ko/ru fall back to English per-field
  // inside localizedTitle. Before this, ko/ru silently rendered the English title.
  const displayTitle = lang === 'vi'
    ? (listing.vi_title || viFallbackTitle(listing))
    : localizedTitle(listing, lang);
  const bedsLabel = bedroomsLabel(listing.type, listing.bedrooms, t);
  // The facet a bedrooms chip links to: 'studio' for a studio apartment.
  const bedsKey = bedsLabel === t.studio ? 'studio' : String(listing.bedrooms);
  const displayPrice = listing.price ? (mainPrice(listing.price, listing.forSale, lang) ?? convertPrice(listing.price, lang)) : listing.price;
  const refText = listing.price ? refPrice(listing.price, listing.forSale, lang) : '';
  const altPrefix = localizedAltPrefix(
    { bedrooms: listing.bedrooms, type: listing.type, district: listing.district, forSale: listing.forSale },
    lang,
  );
  const firstAltPrefix = firstImageAltPrefix(
    { bedrooms: listing.bedrooms, type: listing.type, district: listing.district, forSale: listing.forSale, slug: listing.slug },
    lang,
  );

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-slate-100 overflow-hidden flex flex-col hover:shadow-md transition-all duration-200">
      {/* Carousel */}
      <Link href={listingHref(listing.slug, lang)} className="block">
        <Carousel images={listing.images} title={listing.title} altPrefix={altPrefix} firstAltPrefix={firstAltPrefix} compact eagerFirst={priority} />
      </Link>

      {/* Details */}
      <div className="p-4 flex flex-col flex-1">
        {/* Foreign-eligible badge (above the price for visibility) */}
        {listing.foreignEligible && (
          <div className="mb-2">
            <ForeignEligibleBadge buildingName={listing.foreignEligibleBuilding} size="sm"
              href={listing.forSale ? facetUrl('sale', lang, FOREIGN_FACET) : undefined} />
          </div>
        )}
        {/* Price */}
        <p className="text-lg font-bold text-slate-900 mb-1">
          {displayPrice ? <>{displayPrice}{refText && lang === 'zh' && <wbr />}{refText && <span className={`text-slate-500 text-sm font-normal${lang === 'zh' ? ' whitespace-nowrap' : ''}`}>  {refText}</span>}</> : <span className="text-slate-400 text-sm font-normal">{forLang({ en: 'Price on request', vi: 'Giá liên hệ', ko: '가격 문의', ru: 'Цена по запросу', zh: '价格面议' }, lang)}</span>}
        </p>

        {/* Title */}
        <Link data-listing-text href={listingHref(listing.slug, lang)} className="text-sm text-slate-700 leading-snug line-clamp-2 mb-3 hover:text-blue-600 transition-colors">
          {displayTitle}
        </Link>

        {/* Meta — each chip links to its facet page when one exists */}
        <div className="flex flex-wrap gap-2 mt-auto">
          {/* "Studio" for a 0-bedroom apartment, nothing for land or an unknown count
              (lib/propertyTypes.ts). */}
          {bedsLabel && (
            <MetaChip href={listingFieldHref('bedrooms', bedsKey, mode, lang)}
              title={lang === 'zh'
                ? (bedsKey === 'studio' ? `查看${zhVerb}开间` : `查看${listing.bedrooms}室${zhVerb}房源`)
                : bedsKey === 'studio' ? (lang === 'vi' ? 'Xem căn hộ studio' : `Browse studio apartments ${mode === 'rent' ? 'for rent' : 'for sale'}`) : lang === 'vi' ? `Xem bất động sản ${listing.bedrooms} phòng ngủ` : `Browse ${listing.bedrooms}-bedroom ${mode === 'rent' ? 'rentals' : 'homes'}`}>
              🛏 {bedsLabel}
            </MetaChip>
          )}
          {listing.type && (
            <MetaChip href={listingFieldHref('type', listing.type, mode, lang)}
              title={lang === 'zh' ? `查看全部${zhVerb}${localizeType(listing.type, lang)}` : lang === 'vi' ? `Xem tất cả ${localizeType(listing.type, lang)}` : `Browse all ${localizeType(listing.type, lang)} ${mode === 'rent' ? 'rentals' : 'for sale'}`}>
              {localizeType(listing.type, lang)}
            </MetaChip>
          )}
          {listing.district && (
            <MetaChip href={listingFieldHref('district', listing.district, mode, lang)}
              title={lang === 'zh' ? `查看${localizeDistrict(listing.district, lang)}的${zhVerb}房源` : lang === 'vi' ? `Xem bất động sản tại ${localizeDistrict(listing.district, lang)}` : `Browse ${mode === 'rent' ? 'rentals' : 'listings'} in ${localizeDistrict(listing.district, lang)}`}>
              📍 {localizeDistrict(listing.district, lang)}
            </MetaChip>
          )}
        </div>

        {/* View Listing */}
        <Link
          href={listingHref(listing.slug, lang)}
          className="mt-3 text-center text-sm font-medium bg-blue-600 text-white py-2 rounded-xl hover:bg-blue-700 transition-colors"
        >
          {t.viewListing}
        </Link>
      </div>
    </div>
  );
}
