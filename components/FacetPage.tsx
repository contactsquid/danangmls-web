import { forLang, type Lang } from '@/lib/translations';
import Link from 'next/link';
import { buildingSlug } from '@/lib/buildingDefs';
import { searchDistricts } from '@/lib/searchDistricts';
import { RENT_TYPES, SALE_TYPES } from '@/lib/propertyTypes';
import { getListings, getForSaleListings } from '@/lib/sheets';
import { toGridListings } from '@/lib/gridListing';
import ListingsGrid from '@/components/ListingsGrid';

const INITIAL_GRID_LISTINGS = 48; // matches ListingsGrid PAGE_SIZE
import PageHero from '@/components/PageHero';
import PageSeoSection from '@/components/PageSeoSection';
import PageFaq from '@/components/PageFaq';
import PopularBuildings from '@/components/PopularBuildings';
import DistrictMap from '@/components/DistrictMap';
import ForeignBuyerGuide from '@/components/ForeignBuyerGuide';
import { detectForeignApprovedBuilding } from '@/lib/foreignEligibleBuildings';
import { listingsItemListLd } from '@/lib/schema';
import { socialImages } from '@/lib/ogImage';
import { resolveFacet, facetMatches, facetContent, facetInitialFilters, facetUrl, facetSlug, facetImage, type Mode } from '@/lib/facets';
import { districtImageMap, firstAnyImage } from '@/lib/pageImages';
import { facetSeoBody } from '@/lib/facetSeo';
import { popularBuildings } from '@/lib/buildings';
import { notFound, permanentRedirect } from 'next/navigation';
import type { Metadata } from 'next';
import { withMapPreview } from '@/lib/mapPreview';
import { zhAlternates } from '@/lib/zhAlternates';

const BASE = 'https://danangmls.com';

async function fetchFor(mode: Mode) {
  return mode === 'rent' ? getListings() : getForSaleListings();
}

/** Shared generateMetadata for all four facet routes. */
export async function facetMetadata(mode: Mode, lang: Lang, filterSlug: string, view?: unknown): Promise<Metadata> {
  const facet = resolveFacet(filterSlug, lang);
  if (!facet) return { title: 'Not Found', robots: { index: false, follow: false } };
  const all = await fetchFor(mode);
  const filtered = all.filter(l => facetMatches(l, facet));
  const c = facetContent(facet, mode, lang, filtered.length);
  const enUrl = BASE + facetUrl(mode, 'en', facet);
  const viUrl = BASE + facetUrl(mode, 'vi', facet);
  // zh (hidden until launch) is self-canonical with en + x-default only.
  const self = lang === 'vi' ? viUrl : lang === 'zh' ? BASE + facetUrl(mode, 'zh', facet) : enUrl;
  return withMapPreview({
    title: c.title,
    description: c.description,
    alternates: lang === 'zh'
      ? zhAlternates(self, enUrl)
      : { canonical: self, languages: { en: enUrl, vi: viUrl, 'x-default': enUrl } },
    // Facet pages previously declared no images at all, so every one of them
    // shared as the site logo. Use the building's own photo where we have one;
    // socialImages falls back to the site default and, critically, feeds BOTH
    // openGraph and twitter — twitter does not inherit from openGraph.
    openGraph: {
      title: c.title, description: c.description, url: self, type: 'website',
      images: socialImages(facetImage(facet).ogImage, c.title),
      ...(lang === 'vi' ? { locale: 'vi_VN' } : lang === 'zh' ? { locale: 'zh_CN' } : {}),
    },
    twitter: { card: 'summary_large_image', images: socialImages(facetImage(facet).ogImage, c.title) },
    // Don't index a facet page while it has no inventory (still crawlable).
    ...(filtered.length === 0 ? { robots: { index: false, follow: true } } : {}),
  }, view, lang, mode, facet.kind === 'district' ? facet.value : undefined);
}

/** Shared page body for all four facet routes. */
export default async function FacetPage({ mode, lang, filterSlug }: { mode: Mode; lang: Lang; filterSlug: string }) {
  const facet = resolveFacet(filterSlug, lang);
  if (!facet) notFound();
  // Normalize to the canonical slug for this language (e.g. /vi/thue/house →
  // /vi/thue/nha, /for-rent/nha → /for-rent/house) so each URL is single + stable.
  const canonical = facetSlug(facet, lang);
  if (canonical !== filterSlug.toLowerCase()) permanentRedirect(facetUrl(mode, lang, facet));

  const all = await fetchFor(mode);
  const filtered = all.filter(l => facetMatches(l, facet));
  const c = facetContent(facet, mode, lang, filtered.length);
  const init = facetInitialFilters(facet);
  const body = facetSeoBody(facet, mode, lang);
  const types = [...(mode === 'sale' ? SALE_TYPES : RENT_TYPES)];   // same as the add-listing form
  const districts = searchDistricts(all);   // no "Not Provided"
  const itemListLd = listingsItemListLd(filtered, { forSale: mode === 'sale', vi: lang === 'vi' });

  return (
    <div className="bg-slate-50">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemListLd) }} />
      <PageHero mode={mode} count={filtered.length} h1Override={c.h1} subtitleOverride={c.subtitle} />
      <main className="max-w-7xl mx-auto px-4 sm:px-6 pb-8">
        {/* No building-record link on /zh: /apartmentdetails has no Chinese page yet. */}
        {facet.kind === 'building' && lang !== 'zh' && (
          <p className="pt-4 text-sm">
            <Link href={`/apartmentdetails/${buildingSlug(facet.value)}`} className="font-semibold text-blue-700 hover:underline">
              {forLang({ en: `${facet.value}: building record and listing history`, vi: `${facet.value}: lịch sử tin đăng của tòa nhà`, ko: `${facet.value}: 건물 매물 이력`, ru: `${facet.value}: история объявлений в здании`, zh: `${facet.value}：楼盘房源记录` }, lang)} →
            </Link>
          </p>
        )}
        {/* Only the first screenful renders server-side — /for-rent/sam-towers was
            shipping all 4,219 listings to display 42. The grid pulls the full set
            from /api/grid-listings after paint, and the seeded filters below
            re-derive exactly this facet from it (which is how this page already
            worked — the facet has always been applied client-side). */}
        <ListingsGrid
          listings={toGridListings(filtered).slice(0, INITIAL_GRID_LISTINGS)}
          deferred={{ mode, total: filtered.length }}
          types={types}
          districts={districts}
          mode={mode}
          initialType={init.type}
          initialDistrict={init.district}
          initialBeds={init.beds}
          initialForeign={init.foreign}
          initialSearch={init.search}
        />
      </main>
      {facet.kind === 'district' && <DistrictMap district={facet.value} lang={lang} />}
      {facet.kind === 'foreign' && <ForeignBuyerGuide lang={lang} forSale={all} />}
      {/* On the foreign-buyer page, only buildings on the city's approved list (no Muong Thanh card). */}
      <PopularBuildings buildings={facet.kind === 'foreign'
        ? popularBuildings(all, mode, lang).filter(c => detectForeignApprovedBuilding(c.name)?.status === 'approved')
        : popularBuildings(all, mode, lang)} lang={lang} />
      <PageSeoSection mode={mode} districtImages={districtImageMap(all)}
        seoOverride={body ? { h2: body.h2, intro: body.intro } : undefined} />
      {/* Image from the FACET's listings, not the whole set — a Sam Towers page
          should illustrate Sam Towers. Falls back to the full set when the facet
          has no servable photo. */}
      <PageFaq mode={mode} image={facetImage(facet).image || firstAnyImage(filtered) || firstAnyImage(all)}
        faqOverride={body ? { heading: body.faqHeading, faq: body.faq } : undefined} />
    </div>
  );
}
