import { getListings, getForSaleListings } from '@/lib/sheets';
import { fullAlternates } from '@/lib/zhAlternates';
import { POPULAR_BUILDINGS, buildingMatches, buildingSlug, BUILDING_PAGE_MIN_LISTINGS } from '@/lib/buildingDefs';
import { canonicalType } from '@/lib/propertyTypes';
import { getAddressForListing, addressRoute } from '@/lib/addresses';
import { getSimilarListings } from '@/lib/similarListings';
import { schemaRooms, bedroomsDisplay } from '@/lib/propertyTypes';
import { listingOfferLd, listingImagesLd } from '@/lib/listingSchema';
import { notFound, permanentRedirect } from 'next/navigation';
import ListingDetail from '@/components/ListingDetail';
import { getAgentSlugForListing, getProfileContactForSlug } from '@/lib/agents';
import RentalProcessVideo from '@/components/RentalProcessVideo';
import { localizeType, localizeDistrict, localizedTitle, localizedText } from '@/lib/price';
import type { Metadata } from 'next';
import type { Listing } from '@/lib/types';
import { getArchivedListing } from '@/lib/archive';
import { resolveListingRedirect } from '@/lib/redirects';
import { isBelowServiceFloor } from '@/lib/agentContact';
import { agentHasWhatsApp, agentFallbackForPost } from '@/lib/agentChannels';
import { socialImages } from '@/lib/ogImage';

// Korean fallback title for listings without ko_title. Reads as a Korean
// search phrase ("다낭 하이쩌우 침실 3개 주택 임대") rather than a translated
// English sentence, so <title> is never left in English.
function koFallbackTitle(listing: Listing): string {
  const verb  = listing.forSale ? '매매' : '임대';
  const type  = listing.type ? localizeType(listing.type, 'ko') : '부동산';
  const bd    = bedroomsDisplay(listing.type, listing.bedrooms);
  const beds  = !bd ? '' : 'studio' in bd ? '원룸' : bd.count === '0' ? '' : `침실 ${bd.count}개`;
  const place = listing.district ? localizeDistrict(listing.district, 'ko') : '';
  return ['다낭', place, beds, type, verb].filter(Boolean).join(' ');
}

interface Props {
  params: Promise<{ slug: string }>;
}

async function getAllListings() {
  const [rentals, forSale] = await Promise.allSettled([getListings(), getForSaleListings()]);
  const r = rentals.status === 'fulfilled' ? rentals.value : [];
  const f = forSale.status === 'fulfilled' ? forSale.value : [];
  return [...r, ...f];
}


function getShareableImage(images: string[]): string | undefined {
  return images.find(img => img && !img.includes('fbcdn.net') && !img.includes('facebook.com')) || images[0] || undefined;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const listings = await getAllListings();
  const listing = listings.find(l => l.slug === slug) ?? await getArchivedListing(slug);
  if (!listing) return { title: '찾을 수 없음' };
  const displayTitle = listing.ko_title || koFallbackTitle(listing);
  const ogImage = getShareableImage(listing.images);
  const description = (listing.ko_text || listing.text).slice(0, 160) || `${listing.type} — ${listing.district}. ${listing.price}.`;
  return {
    title: displayTitle,
    description,
    alternates: fullAlternates(`/ko/listing/${slug}`, `/listing/${slug}`, `/vi/listing/${slug}`),
    openGraph: {
      title: displayTitle,
      description,
      url: `https://danangmls.com/ko/listing/${slug}`,
      images: socialImages(ogImage, `${displayTitle} — DanangMLS`),
      type: 'website',
      locale: 'ko_KR',
    },
    twitter: {
      card: 'summary_large_image',
      images: socialImages(ogImage, `${displayTitle} — DanangMLS`),
    },
  };
}

export async function generateStaticParams() {
  // Return empty — ISR generates and caches pages on first request.
  // Pre-building all 1900+ pages exhausts Vercel's build disk quota.
  return [];
}

// ISR re-enabled 2026-07-02. See app/listing/[slug]/page.tsx for the full note:
// the 2026-07-01 OOM revert's two root causes (per-render re-parse + N× parse
// under regeneration bursts) are now fixed in lib/sheets.ts (parsed-listings
// cache + in-flight de-dup), so caching these pages is safe.
// Lowered 3600 -> 300 (2026-08-13): see app/listing/[slug]/page.tsx — caps how
// long a wrongly-cached notFound() on a brand-new listing can persist.
export const revalidate = 21600; // 6h (was 300: Vercel ISR-write cost, 2026-12-29). Edits go live instantly via /api/revalidate (sheet-to-r2.js) + the sync cron.

export default async function KOListingPage({ params }: Props) {
  const { slug } = await params;
  const listings = await getAllListings();
  // Expired listings keep their URL — a 404 discards the indexing Google
  // already spent on it. Serve the archived copy at 200 with a banner.
  let listing = listings.find(l => l.slug === slug);
  let archived = false;
  if (!listing) {
    // Removed as a duplicate of another row? The property is still listed, just
    // under a different slug — send a real 308 to it rather than serving an
    // archived copy (duplicate content) or a soft 404.
    const to = await resolveListingRedirect(slug, s => listings.some(l => l.slug === s));
    if (to) permanentRedirect(`/ko/listing/${to}`);
    const fromArchive = await getArchivedListing(slug);
    if (fromArchive) { listing = fromArchive; archived = true; }
    else notFound();
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: localizedTitle(listing, 'ko'),   // the page's own language (was English on vi/ko/ru)
    inLanguage: 'ko',
    description: localizedText(listing, 'ko') || `${listing.type} — ${listing.district}`,
    url: `https://danangmls.com/ko/listing/${listing.slug}`,
    ...listingOfferLd(listing, `https://danangmls.com/ko/listing/${listing.slug}`, archived),
    ...listingImagesLd(listing),
    ...(schemaRooms(listing.type, listing.bedrooms) && { numberOfRooms: schemaRooms(listing.type, listing.bedrooms) }),
    address: {
      '@type': 'PostalAddress',
      addressLocality: listing.district || 'Da Nang',
      addressRegion: 'Da Nang',
      addressCountry: 'VN',
    },
  };

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: '홈', item: 'https://danangmls.com/ko' },
      { '@type': 'ListItem', position: 2, name: listing.forSale ? '매매' : '임대', item: `https://danangmls.com/ko/${listing.forSale ? 'for-sale' : 'for-rent'}` },
      { '@type': 'ListItem', position: 3, name: localizedTitle(listing, 'ko') },
    ],
  };

  const agentSlug = await getAgentSlugForListing(listing);

  // Only shown when this agent's OWN post text named WhatsApp — never assumed;

  // see lib/agentChannels.ts. Unknown numbers fall back to Zalo + Message.

  // No number in the sheet row: borrow one the same Facebook profile gave on another
  // post, or failing that hand over their Messenger (lib/agentChannels.ts). Only
  // consulted for sub-floor rentals, the only listings that route to the agent.
  const fallback = !listing.agentPhone && isBelowServiceFloor(listing)
    ? await agentFallbackForPost(listing.postUrl)
    : { phone: '', messenger: '' };
  if (fallback.phone) listing = { ...listing, agentPhone: fallback.phone };
  // Portal-posted (no scraped number): use the poster's own profile phone, not Vy's.
  const profileContact = !listing.agentPhone && isBelowServiceFloor(listing) ? await getProfileContactForSlug(agentSlug) : null;
  if (profileContact) listing = { ...listing, agentPhone: profileContact.phone };
  const agentWhatsApp = profileContact ? profileContact.whatsapp : listing.agentPhone ? await agentHasWhatsApp(listing.agentPhone) : false;

  const addr = await getAddressForListing(listing.slug);
  // Apartments link to their building record even when active: the building is public, the unit is not.
  const isApt = canonicalType(listing.type, listing.forSale) === 'Apartment';
  const bdef = POPULAR_BUILDINGS.find(b => (isApt || b.houses) && buildingMatches(b, listing!));
  const sameKind = bdef ? listings.filter(l => buildingMatches(bdef, l) && Boolean(l.forSale) === Boolean(listing!.forSale)) : [];
  const building = bdef && listings.filter(l => buildingMatches(bdef, l)).length >= BUILDING_PAGE_MIN_LISTINGS
    ? { name: bdef.name, href: `/apartmentdetails/${buildingSlug(bdef.name)}`, units: sameKind.length,
        unitsHref: `${listing.forSale ? '/ko/for-sale' : '/ko/for-rent'}/${buildingSlug(bdef.name)}` } : undefined;
  // Agents keep addresses secret, so ONLY an off-market (archived) listing links to its history page (Blake, 2026-10-22).
  const historyHref = addr && archived ? `/${addressRoute(listing)}/${addr.addrSlug}` : undefined;
  // A posted address pins the map: exact from Blake's Maps link, else the street. The address itself is not shown.
  if (addr?.geo) listing = { ...listing, geo: [addr.geo.lat, addr.geo.lng, addr.geo.precision], geoLabel: '', geoArea: '' };
  return (
    <div className="bg-slate-50">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbLd) }}
      />
      <ListingDetail historyHref={historyHref} building={building} listing={listing} archived={archived} similarListings={getSimilarListings(listing, listings)} agentSlug={agentSlug} agentHasWhatsApp={agentWhatsApp} agentMessenger={fallback.messenger} agentBorrowed={Boolean(fallback.phone || fallback.messenger || profileContact)} />
      {!listing.forSale && <RentalProcessVideo />}
    </div>
  );
}
