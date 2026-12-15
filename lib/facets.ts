import { type Lang, viOrEn } from './translations';
import type { Listing } from './types';
import { bedroomsDisplay } from './propertyTypes';
import { POPULAR_BUILDINGS, buildingSlug, buildingMatches, BUILDING_PAGE_MIN_LISTINGS } from './buildingDefs';
import { localizeType, localizeDistrict } from './price';
import { facetContentKo, facetContentRu } from './facetSeoKoRu';
import { facetContentZh } from './facetSeoZh';

// Single-facet filter pages: /for-rent/<slug>, /for-sale/<slug> (+ VI
// /vi/thue/<slug>, /vi/mua-ban/<slug>). A <slug> is ONE of a property type, a
// district, a bedroom count, or "foreign-buyer-eligible" (sale only). Type and
// bedroom slugs are localized (VI routes use Vietnamese slugs, e.g. /vi/thue/nha,
// /vi/thue/3-phong-ngu); district slugs are the ASCII form shared by both langs.

export type Mode = 'rent' | 'sale';
export type FacetKind = 'type' | 'district' | 'bedrooms' | 'foreign' | 'building';
export interface Facet { kind: FacetKind; value: string }

export const FOREIGN_FACET: Facet = { kind: 'foreign', value: 'foreign' };

// Canonical property types + their EN/VI slugs
// The five types of lib/propertyTypes.ts. Retired type pages (townhouse,
// shophouse, office, retail, studio…) 308 to their new type — next.config.ts.
const TYPE_VI_SLUG: Record<string, string> = {
  House: 'nha', Apartment: 'can-ho', Villa: 'biet-thu', Land: 'dat', Commercial: 'thuong-mai',
};
const TYPE_VALUES = Object.keys(TYPE_VI_SLUG);
const EN_SLUG_TO_TYPE: Record<string, string> = Object.fromEntries(TYPE_VALUES.map(t => [t.toLowerCase(), t]));
const VI_SLUG_TO_TYPE: Record<string, string> = Object.fromEntries(Object.entries(TYPE_VI_SLUG).map(([t, s]) => [s, t]));

const DISTRICT_SLUGS: Record<string, string> = {
  'hai-chau': 'Hai Chau', 'thanh-khe': 'Thanh Khe', 'son-tra': 'Son Tra',
  'ngu-hanh-son': 'Ngu Hanh Son', 'lien-chieu': 'Lien Chieu', 'cam-le': 'Cam Le',
  'hoi-an': 'Hoi An', 'hoa-vang': 'Hoa Vang',
};

const FOREIGN_SLUG = { en: 'foreign-buyer-eligible', vi: 'so-huu-nuoc-ngoai' };

const EN_TYPE_PLURAL: Record<string, string> = {
  House: 'Houses', Apartment: 'Apartments', Villa: 'Villas', Townhouse: 'Townhouses',
  Studio: 'Studios', Land: 'Land', Office: 'Offices', Retail: 'Retail Spaces',
  Shophouse: 'Shophouses', Commercial: 'Commercial Properties',
};

export function districtSlug(d: string): string { return d.toLowerCase().trim().replace(/\s+/g, '-'); }

/** Canonical URL slug for a facet in a given language. */
export function facetSlug(f: Facet, langIn: Lang): string {
  const lang = viOrEn(langIn);
  if (f.kind === 'type') return lang === 'vi' ? (TYPE_VI_SLUG[f.value] ?? f.value.toLowerCase()) : f.value.toLowerCase();
  if (f.kind === 'district') return districtSlug(f.value);
  // Building names are proper nouns — same slug in both languages.
  if (f.kind === 'building') return buildingSlug(f.value);
  // Studio (0-bedroom apartments) is a bedrooms facet with the same slug in both languages.
  if (f.kind === 'bedrooms' && f.value === 'studio') return 'studio';
  if (f.kind === 'bedrooms') return lang === 'vi' ? `${f.value}-phong-ngu` : `${f.value}-bedroom${f.value === '1' ? '' : 's'}`;
  return lang === 'vi' ? FOREIGN_SLUG.vi : FOREIGN_SLUG.en; // foreign
}

/** slug → Facet. Accepts either language's slug (canonical redirect fixes the URL). */
export function resolveFacet(slug: string, _lang?: Lang): Facet | null {
  const s = (slug || '').toLowerCase();
  if (EN_SLUG_TO_TYPE[s]) return { kind: 'type', value: EN_SLUG_TO_TYPE[s] };
  if (VI_SLUG_TO_TYPE[s]) return { kind: 'type', value: VI_SLUG_TO_TYPE[s] };
  if (DISTRICT_SLUGS[s]) return { kind: 'district', value: DISTRICT_SLUGS[s] };
  if (s === 'studio') return { kind: 'bedrooms', value: 'studio' };
  const m = s.match(/^(\d+)-(?:bedrooms?|phong-ngu)$/);
  if (m && +m[1] >= 1 && +m[1] <= 9) return { kind: 'bedrooms', value: m[1] };
  if (s === FOREIGN_SLUG.en || s === FOREIGN_SLUG.vi) return { ...FOREIGN_FACET };
  // Buildings resolve LAST so a building name can never shadow a type, district
  // or bedroom slug.
  const b = POPULAR_BUILDINGS.find(x => buildingSlug(x.name) === s);
  if (b) return { kind: 'building', value: b.name };
  return null;
}

/** Does a listing belong on this facet page? Mirrors ListingsGrid's client filter logic. */
/** A villa is a house with 'villa' in its title or description. */
export function isVilla(l: Listing): boolean {
  if ((l.type || '').toLowerCase() === 'villa') return true;
  return /\bvillas?\b/i.test(`${l.title || ''} ${l.text || ''}`);
}

/** A studio is a 0-bedroom apartment (lib/propertyTypes.ts). */
const isStudio = (l: Pick<Listing, 'type' | 'bedrooms'>) => {
  const d = bedroomsDisplay(l.type, l.bedrooms);
  return !!d && 'studio' in d;
};

export function facetMatches(l: Listing, f: Facet): boolean {
  if (f.kind === 'type') {
    // Villa is a SUBSET of House, not a sibling. The enrichment types nearly every
    // villa as 'House' — rentals carry exactly 1 row typed 'Villa' while 378 houses
    // say "villa" in the title — so an exact type match returned almost nothing.
    // Match the word as well as the type, and leave those rows typed House so they
    // still appear under /house too.
    if (f.value.toLowerCase() === 'villa') return isVilla(l);
    return (l.type || '').toLowerCase() === f.value.toLowerCase();
  }
  if (f.kind === 'district') return (l.district || '').toLowerCase().includes(f.value.toLowerCase());
  if (f.kind === 'bedrooms' && f.value === 'studio') return isStudio(l);
  if (f.kind === 'bedrooms') return String(l.bedrooms || '') === f.value;
  if (f.kind === 'foreign') return !!l.foreignEligible;
  if (f.kind === 'building') {
    const def = POPULAR_BUILDINGS.find(x => x.name === f.value);
    return !!def && buildingMatches(def, l);
  }
  return false;
}

/** Building photo for a facet, when we have one. */
export function facetImage(f: Facet): { image?: string; ogImage?: string } {
  if (f.kind !== 'building') return {};
  const b = POPULAR_BUILDINGS.find(x => x.name === f.value);
  return { image: b?.image, ogImage: b?.ogImage };
}

// English lives at the root; every other locale is prefixed. Vietnamese keeps its
// translated path words because those URLs are indexed and must not churn
// (see listing-slug-stability). Korean and Russian use the English path words under
// their prefix — /ko/for-rent — which is what properly.vn does for the same reason:
// Latin-script, stable, and readable in a link.
export function facetBase(mode: Mode, langIn: Lang): string {
  if (langIn === 'vi') return mode === 'rent' ? '/vi/thue' : '/vi/mua-ban';
  const prefix = langIn === 'ko' ? '/ko' : langIn === 'ru' ? '/ru' : langIn === 'zh' ? '/zh' : '';
  return `${prefix}${mode === 'rent' ? '/for-rent' : '/for-sale'}`;
}
/** A listing detail URL in the active language. English at the root, every other
 *  locale under its own prefix (/vi/listing/…, /ko/listing/…) — matching the
 *  route tree and getLangUrl. Cards used to hardcode a vi-only ternary, which
 *  sent Korean and Russian visitors to the English page on the first click. */
export function listingHref(slug: string, langIn: Lang): string {
  return langIn === 'en' ? `/listing/${slug}` : `/${langIn}/listing/${slug}`;
}

export function facetUrl(mode: Mode, langIn: Lang, f: Facet): string {
  // Facet slugs themselves are only translated for Vietnamese; ko/ru reuse English.
  return `${facetBase(mode, langIn)}/${facetSlug(f, viOrEn(langIn))}`;
}

/** Build a facet URL from a raw listing field value; null when not a linkable facet. */
export function listingFieldHref(kind: 'type' | 'district' | 'bedrooms', raw: string, mode: Mode, langIn: Lang): string | null {
  const lang = viOrEn(langIn);
  const linkLang = langIn;
  if (!raw) return null;
  if (kind === 'type') {
    const canon = TYPE_VALUES.find(t => t.toLowerCase() === raw.toLowerCase());
    return canon ? facetUrl(mode, linkLang, { kind: 'type', value: canon }) : null;
  }
  if (kind === 'district') {
    const s = districtSlug(raw);
    return DISTRICT_SLUGS[s] ? facetUrl(mode, linkLang, { kind: 'district', value: DISTRICT_SLUGS[s] }) : null;
  }
  const n = String(raw).trim();
  if (n === 'studio') return facetUrl(mode, linkLang, { kind: 'bedrooms', value: 'studio' });
  if (!/^\d+$/.test(n) || +n < 1 || +n > 9) return null;
  return facetUrl(mode, linkLang, { kind: 'bedrooms', value: n });
}

/** Which grid dropdown/checkbox the facet pre-selects. */
export function facetInitialFilters(f: Facet): { type?: string; district?: string; beds?: string; foreign?: boolean; search?: string } {
  if (f.kind === 'type') return { type: f.value };
  if (f.kind === 'district') return { district: f.value };
  if (f.kind === 'bedrooms') return { beds: f.value };
  if (f.kind === 'foreign') return { foreign: true };
  // Buildings are matched by name text, so they seed the grid's search box. Passing
  // it as an initial value (not a post-hydration effect) lets the server render the
  // filtered grid instead of all listings.
  if (f.kind === 'building') {
    return { search: POPULAR_BUILDINGS.find(b => b.name === f.value)?.search };
  }
  return {};
}

export interface FacetContent { h1: string; subtitle: string; title: string; description: string }

export function facetContent(f: Facet, mode: Mode, langIn: Lang, count: number): FacetContent {
  // ko/ru/zh get native headings/titles rather than falling through to English.
  if (langIn === 'ko') return facetContentKo(f, mode, count, v => localizeType(v, 'ko'), v => localizeDistrict(v, 'ko'));
  if (langIn === 'ru') return facetContentRu(f, mode, count, v => localizeType(v, 'ru'), v => localizeDistrict(v, 'ru'));
  if (langIn === 'zh') return facetContentZh(f, mode, count, v => localizeType(v, 'zh'), v => localizeDistrict(v, 'zh'));
  const lang = viOrEn(langIn);
  return lang === 'vi' ? facetContentVi(f, mode, count) : facetContentEn(f, mode, count);
}

function facetContentEn(f: Facet, mode: Mode, count: number): FacetContent {
  const forX = mode === 'rent' ? 'for Rent' : 'for Sale';
  const rentSale = mode === 'rent' ? 'for rent' : 'for sale';
  // The houses-rent facet targets the SINGULAR "house for rent in Da Nang" so it
  // doesn't cannibalize the /for-rent hub (which owns the plural "houses for rent").
  if (f.kind === 'type' && f.value === 'House' && mode === 'rent') {
    const h1 = 'House for Rent in Da Nang, Vietnam';
    return {
      h1, title: h1,
      subtitle: `Browse ${count} houses for rent in Da Nang and Hoi An — furnished family homes, townhouses, and pool villas on long-term leases. Updated daily from local agents.`,
      description: `Find a house for rent in Da Nang and Hoi An — furnished 2–5 bedroom homes, townhouses, and villas on long-term leases near My Khe Beach and the city. ${count} listings updated daily on DanangMLS.`,
    };
  }
  if (f.kind === 'type') {
    const plural = EN_TYPE_PLURAL[f.value] || `${f.value}s`;
    const lc = plural.toLowerCase();
    const h1 = `${plural} ${forX} in Da Nang, Vietnam`;
    return { h1, title: h1,
      subtitle: `Browse ${count} ${lc} ${rentSale} in Da Nang and Hoi An — updated daily from local agents and property managers.`,
      description: `Browse ${lc} ${rentSale} in Da Nang and Hoi An. ${count} listings updated daily from local agents on DanangMLS.` };
  }
  if (f.kind === 'district') {
    const h1 = `Property ${forX} in ${f.value}, Da Nang`;
    return { h1, title: h1,
      subtitle: `Browse ${count} properties ${rentSale} in ${f.value}, Da Nang — houses, apartments, and villas updated daily.`,
      description: `Houses, apartments, and villas ${rentSale} in ${f.value}, Da Nang. ${count} listings updated daily on DanangMLS.` };
  }
  if (f.kind === 'foreign') {
    const h1 = `Foreign-Buyer-Eligible Homes for Sale in Da Nang, Vietnam`;
    return { h1, title: h1,
      subtitle: `Browse ${count} homes in Da Nang that foreigners can legally buy — condos and apartments in ownership-approved buildings, updated daily.`,
      description: `Da Nang homes foreigners can legally own — apartments and condos in foreign-ownership-approved buildings. ${count} listings updated daily on DanangMLS.` };
  }
  if (f.kind === 'building') {
    const h1b = `${f.value} — ${mode === 'rent' ? 'Apartments for Rent' : 'Apartments for Sale'} in Da Nang`;
    return { h1: h1b, title: h1b,
      subtitle: `Browse ${count} ${mode === 'rent' ? 'apartments for rent' : 'apartments for sale'} at ${f.value}, Da Nang — updated daily from local agents.`,
      description: `${f.value} Da Nang: ${count} ${mode === 'rent' ? 'apartments available for rent' : 'apartments for sale'}, with photos, size, bedrooms and price. Updated daily on DanangMLS.` };
  }
  if (f.value === 'studio') {
    const h1 = `Studio Apartments ${forX} in Da Nang, Vietnam`;
    return { h1, title: h1,
      subtitle: `Browse ${count} studio apartments ${rentSale} in Da Nang and Hoi An — compact, furnished one-room living near the beach and the city, updated daily.`,
      description: `Studio apartments ${rentSale} in Da Nang and Hoi An: ${count} listings with photos, price and location, updated daily from local agents on DanangMLS.` };
  }
  const noun = mode === 'rent' ? 'Rentals' : 'Homes for Sale';
  const lcNoun = mode === 'rent' ? 'rentals' : 'homes for sale';
  const h1 = `${f.value}-Bedroom ${noun} in Da Nang, Vietnam`;
  return { h1, title: h1,
    subtitle: `Browse ${count} ${f.value}-bedroom ${lcNoun} in Da Nang and Hoi An — updated daily from local agents.`,
    description: `${f.value}-bedroom ${mode === 'rent' ? 'properties for rent' : 'homes for sale'} in Da Nang and Hoi An. ${count} listings updated daily on DanangMLS.` };
}

function facetContentVi(f: Facet, mode: Mode, count: number): FacetContent {
  const thueBanLc = mode === 'rent' ? 'cho thuê' : 'bán';
  if (f.kind === 'type') {
    const viType = localizeType(f.value, 'vi');
    const viTypeLc = viType.toLowerCase();
    const h1 = `${viTypeLc.charAt(0).toUpperCase()}${viTypeLc.slice(1)} ${thueBanLc} tại Đà Nẵng, Việt Nam`;
    return { h1, title: h1,
      subtitle: `${count} ${viTypeLc} ${thueBanLc} tại Đà Nẵng và Hội An, do môi giới địa phương cập nhật mỗi ngày.`,
      description: `${viTypeLc.charAt(0).toUpperCase()}${viTypeLc.slice(1)} ${thueBanLc} tại Đà Nẵng và Hội An: ${count} tin đăng, cập nhật mỗi ngày trên DanangMLS.` };
  }
  if (f.kind === 'district') {
    const viDistrict = localizeDistrict(f.value, 'vi');
    const h1 = `Bất động sản ${thueBanLc} tại ${viDistrict}, Đà Nẵng`;
    return { h1, title: h1,
      subtitle: `${count} bất động sản ${thueBanLc} tại ${viDistrict}, Đà Nẵng: nhà, căn hộ và biệt thự, cập nhật mỗi ngày.`,
      description: `Nhà, căn hộ và biệt thự ${thueBanLc} tại ${viDistrict}, Đà Nẵng: ${count} tin đăng, cập nhật mỗi ngày trên DanangMLS.` };
  }
  if (f.kind === 'foreign') {
    const h1 = `Bất động sản người nước ngoài được sở hữu tại Đà Nẵng`;
    return { h1, title: h1,
      subtitle: `${count} căn hộ tại Đà Nẵng mà người nước ngoài được phép đứng tên sở hữu hợp pháp, nằm trong các tòa nhà đã được duyệt bán cho người nước ngoài. Cập nhật mỗi ngày.`,
      description: `Căn hộ Đà Nẵng người nước ngoài được phép sở hữu, trong các tòa nhà đã được duyệt bán cho người nước ngoài: ${count} tin đăng, cập nhật mỗi ngày trên DanangMLS.` };
  }
  if (f.kind === 'building') {
    const h1b = mode === 'rent'
      ? `Cho thuê căn hộ ${f.value} tại Đà Nẵng`
      : `Bán căn hộ ${f.value} tại Đà Nẵng`;
    return { h1: h1b, title: h1b,
      subtitle: `${count} căn hộ ${thueBanLc} tại ${f.value}, Đà Nẵng, do môi giới địa phương cập nhật mỗi ngày.`,
      description: `${f.value} Đà Nẵng: ${count} căn hộ ${thueBanLc}, có hình ảnh, diện tích, số phòng ngủ và giá. Cập nhật mỗi ngày trên DanangMLS.` };
  }
  if (f.kind === 'bedrooms' && f.value === 'studio') {
    const h1 = `Căn hộ studio ${thueBanLc} tại Đà Nẵng, Việt Nam`;
    return { h1, title: h1,
      subtitle: `${count} căn hộ studio ${thueBanLc} tại Đà Nẵng và Hội An: gọn gàng, đầy đủ nội thất, gần biển và trung tâm, cập nhật mỗi ngày.`,
      description: `Căn hộ studio ${thueBanLc} tại Đà Nẵng và Hội An: ${count} tin đăng có ảnh, giá và vị trí, cập nhật mỗi ngày trên DanangMLS.` };
  }
  const h1 = mode === 'rent'
    ? `Cho thuê nhà ${f.value} phòng ngủ tại Đà Nẵng, Việt Nam`
    : `Bán nhà ${f.value} phòng ngủ tại Đà Nẵng, Việt Nam`;
  return { h1, title: h1,
    subtitle: `${count} nhà và căn hộ ${f.value} phòng ngủ ${thueBanLc} tại Đà Nẵng và Hội An, cập nhật mỗi ngày.`,
    description: `Nhà và căn hộ ${f.value} phòng ngủ ${thueBanLc} tại Đà Nẵng và Hội An: ${count} tin đăng, cập nhật mỗi ngày trên DanangMLS.` };
}

/** Distinct facets that currently have at least one listing (for the sitemap). */
export function facetsWithInventory(listings: Listing[]): Facet[] {
  const seen = new Set<string>();
  const out: Facet[] = [];
  const add = (f: Facet) => { const k = `${f.kind}:${f.value}`; if (!seen.has(k)) { seen.add(k); out.push(f); } };
  for (const l of listings) {
    if (l.type) { const canon = TYPE_VALUES.find(t => t.toLowerCase() === l.type.toLowerCase()); if (canon) add({ kind: 'type', value: canon }); }
    if (l.district) { const s = districtSlug(l.district); if (DISTRICT_SLUGS[s]) add({ kind: 'district', value: DISTRICT_SLUGS[s] }); }
    const b = String(l.bedrooms || '').trim();
    if (/^\d+$/.test(b) && +b >= 1 && +b <= 9) add({ kind: 'bedrooms', value: b });
    if (isStudio(l)) add({ kind: 'bedrooms', value: 'studio' });
    if (l.foreignEligible) add({ ...FOREIGN_FACET });
  }
  // Buildings earn a page only above the inventory floor — a one-listing page
  // reads as thin and gets treated as a soft 404.
  for (const b of POPULAR_BUILDINGS) {
    if (listings.filter(l => buildingMatches(b, l)).length >= BUILDING_PAGE_MIN_LISTINGS) {
      add({ kind: 'building', value: b.name });
    }
  }
  return out;
}
