import { getListings, getForSaleListings } from '@/lib/sheets';
import { POPULAR_BUILDINGS, buildingMatches, buildingSlug, BUILDING_PAGE_MIN_LISTINGS } from '@/lib/buildingDefs';
import { canonicalType } from '@/lib/propertyTypes';
import { getAddressForListing } from '@/lib/addresses';
import { getSimilarListings } from '@/lib/similarListings';
import { schemaRooms } from '@/lib/propertyTypes';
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
import { zhAlternates } from '@/lib/zhAlternates';
import { mainPrice } from '@/lib/appPrice';

// Chinese fallback title for listings without zh_title. Reads as a Chinese
// search phrase ("岘港海洲3室住宅出租") rather than a translated English
// sentence, so <title> is never left in English.
function zhFallbackTitle(listing: Listing): string {
  const verb  = listing.forSale ? '出售' : '出租';
  const type  = listing.type ? localizeType(listing.type, 'zh') : '房产';
  const beds  = /^\d+$/.test(listing.bedrooms || '') && +listing.bedrooms > 0 ? `${listing.bedrooms}室` : '';
  const place = listing.district ? localizeDistrict(listing.district, 'zh') : '';
  return ['岘港', place, beds, type, verb].filter(Boolean).join('');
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
  if (!listing) return { title: '未找到房源' };
  const displayTitle = listing.zh_title || zhFallbackTitle(listing);
  const ogImage = getShareableImage(listing.images);
  // Chinese only: the listing's own zh text, else a generated Chinese line (never the English body).
  const price = listing.price ? mainPrice(listing.price, listing.forSale, 'zh') : null;
  const description = listing.zh_text?.slice(0, 160)
    || `${zhFallbackTitle(listing)}${price ? `，${price}` : ''}。查看照片、位置和中介联系方式，房源每天更新。`;
  return {
    title: displayTitle,
    description,
    alternates: zhAlternates(`/zh/listing/${slug}`, `/listing/${slug}`, `/vi/listing/${slug}`),
    openGraph: {
      title: displayTitle,
      description,
      url: `https://danangmls.com/zh/listing/${slug}`,
      images: socialImages(ogImage, `${displayTitle} — DanangMLS`),
      type: 'website',
      locale: 'zh_CN',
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

export default async function ZHListingPage({ params }: Props) {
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
    if (to) permanentRedirect(`/zh/listing/${to}`);
    const fromArchive = await getArchivedListing(slug);
    if (fromArchive) { listing = fromArchive; archived = true; }
    else notFound();
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'RealEstateListing',
    name: localizedTitle(listing, 'zh'),   // the page's own language
    inLanguage: 'zh-Hans',
    description: localizedText(listing, 'zh') || `${listing.type} — ${listing.district}`,
    url: `https://danangmls.com/zh/listing/${listing.slug}`,
    ...listingOfferLd(listing, `https://danangmls.com/zh/listing/${listing.slug}`, archived),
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
      { '@type': 'ListItem', position: 1, name: '首页', item: 'https://danangmls.com/zh' },
      { '@type': 'ListItem', position: 2, name: listing.forSale ? '出售' : '出租', item: `https://danangmls.com/zh/${listing.forSale ? 'for-sale' : 'for-rent'}` },
      { '@type': 'ListItem', position: 3, name: localizedTitle(listing, 'zh') },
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
    // No building-record link on /zh: /apartmentdetails has no Chinese page yet, and the zh
    // pages only link within /zh. The building's own zh facet page (unitsHref) stays.
    ? { name: bdef.name, units: sameKind.length,
        unitsHref: `${listing.forSale ? '/zh/for-sale' : '/zh/for-rent'}/${buildingSlug(bdef.name)}` } : undefined;
  // Agents keep addresses secret, so ONLY an off-market (archived) listing links to its history page (Blake, 2026-10-22).
  // Property-history pages are English-only, so /zh does not link to them (zh links stay within /zh).
  const historyHref = undefined;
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
