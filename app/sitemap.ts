import { POPULAR_BUILDINGS, buildingMatches, buildingSlug, BUILDING_PAGE_MIN_LISTINGS } from '@/lib/buildingDefs';
import { FOOTER_PAGES, type FooterPage } from '@/lib/footerPages';
import { getListings, getForSaleListings } from '@/lib/sheets';
import type { Listing } from '@/lib/types';
import { facetsWithInventory, facetUrl } from '@/lib/facets';
import { combosWithInventory, comboUrl } from '@/lib/districtCombos';
import { SEO_DISTRICTS } from '@/lib/pageImages';
import { getAgentProfiles, getAgentListingCounts } from '@/lib/agents';

// Sheet-backed; keep dynamic (force-cache fetch would otherwise try to prerender).
export const dynamic = 'force-dynamic';

const BASE = 'https://danangmls.com';

// Image-sitemap entries (<image:image>). Next renders item.images as raw,
// UN-escaped <image:loc>, so we only emit permanent, absolute, XML-safe URLs:
// the rehosted images.danang.homes (R2) photos. Transient fbcdn / /api/img
// proxy URLs are excluded (they contain '&', may 404, and aren't canonical).
function permanentImages(l: Listing): string[] {
  return (l.images || [])
    .filter((u): u is string =>
      typeof u === 'string' &&
      u.startsWith('https://images.danang.homes/') &&
      !/[<>&"']/.test(u))
    .slice(0, 20);
}

export default async function sitemap() {
  const [rentals, forSale] = await Promise.all([getListings(), getForSaleListings()]);
  const now = new Date();

  // Agent profiles. Only the ones that are worth crawling: a sitemap listing
  // URLs that the page itself marks noindex sends a contradictory signal, so the
  // filter here mirrors the isThin() rule in app/(en)/agent/[slug]/page.tsx exactly.
  const agents = await getAgentProfiles();
  const agentCounts = await getAgentListingCounts(agents);
  // Both languages, since a profile is published at /agent/<slug> AND
  // /vi/moi-gioi/<slug> with hreflang pairing them. The filter mirrors
  // isThinProfile(): a sitemap listing URLs the page itself marks noindex sends
  // a contradictory signal.
  const agentEntries = agents
    .filter(a => (agentCounts.get(a.slug) ?? 0) > 0 || a.bio.trim().length >= 40)
    .flatMap(a => [
      {
        url: `${BASE}/agent/${a.slug}`,
        lastModified: now,
        changeFrequency: 'weekly' as const,
        priority: 0.5,
      },
      ...(['ko', 'ru', 'zh'] as const).map(l => ({
        url: `${BASE}/${l}/agent/${a.slug}`,
        lastModified: now,
        changeFrequency: 'weekly' as const,
        priority: 0.4,
      })),
      {
        url: `${BASE}/vi/moi-gioi/${a.slug}`,
        lastModified: now,
        changeFrequency: 'weekly' as const,
        priority: 0.5,
      },
    ]);

  // Facet pages (type / district / bedrooms) that currently have inventory,
  // both languages, for rent and sale.
  const facetEntries = [
    ...facetsWithInventory(rentals).flatMap(f => [
      { url: `${BASE}${facetUrl('rent', 'en', f)}`, lastModified: now, changeFrequency: 'daily' as const, priority: 0.7 },
      { url: `${BASE}${facetUrl('rent', 'vi', f)}`, lastModified: now, changeFrequency: 'daily' as const, priority: 0.7 },
      // zh facets are self-canonical (components/FacetPage.tsx); ko/ru facets
      // canonicalize to English, so they stay out of the sitemap.
      { url: `${BASE}${facetUrl('rent', 'zh', f)}`, lastModified: now, changeFrequency: 'daily' as const, priority: 0.6 },
    ]),
    ...facetsWithInventory(forSale).flatMap(f => [
      { url: `${BASE}${facetUrl('sale', 'en', f)}`, lastModified: now, changeFrequency: 'daily' as const, priority: 0.7 },
      { url: `${BASE}${facetUrl('sale', 'vi', f)}`, lastModified: now, changeFrequency: 'daily' as const, priority: 0.7 },
      // zh facets are self-canonical (components/FacetPage.tsx); ko/ru facets
      // canonicalize to English, so they stay out of the sitemap.
      { url: `${BASE}${facetUrl('sale', 'zh', f)}`, lastModified: now, changeFrequency: 'daily' as const, priority: 0.6 },
    ]),
  ];

  const comboEntries = ([['rent', rentals], ['sale', forSale]] as const).flatMap(([m, ls]) =>
    combosWithInventory(ls, [...SEO_DISTRICTS]).flatMap(c => (['en', 'vi', 'ko', 'ru', 'zh'] as const).map(l => ({ url: comboUrl(m, c, l), lastModified: now, changeFrequency: 'daily' as const, priority: l === 'en' ? 0.6 : 0.5 }))));

  return [
    // English
    { url: BASE,                        lastModified: now, changeFrequency: 'daily'  as const, priority: 1.0 },
    { url: `${BASE}/for-rent`,          lastModified: now, changeFrequency: 'hourly' as const, priority: 0.9 },
    { url: `${BASE}/for-sale`,          lastModified: now, changeFrequency: 'hourly' as const, priority: 0.9 },
    // Vietnamese
    { url: `${BASE}/vi`,              lastModified: now, changeFrequency: 'daily'  as const, priority: 1.0 },
    { url: `${BASE}/vi/thue`,         lastModified: now, changeFrequency: 'hourly' as const, priority: 0.9 },
    { url: `${BASE}/vi/mua-ban`,      lastModified: now, changeFrequency: 'hourly' as const, priority: 0.9 },
    // Korean, Russian and Chinese hubs (self-canonical, full hreflang alternates)
    ...(['ko', 'ru', 'zh'] as const).flatMap(l => [
      { url: `${BASE}/${l}`,          lastModified: now, changeFrequency: 'daily'  as const, priority: 0.8 },
      { url: `${BASE}/${l}/for-rent`, lastModified: now, changeFrequency: 'hourly' as const, priority: 0.8 },
      { url: `${BASE}/${l}/for-sale`, lastModified: now, changeFrequency: 'hourly' as const, priority: 0.8 },
    ]),
    // Facet pages
    ...facetEntries,
    ...comboEntries,
    // Building records (/apartmentdetails), same inventory floor as the building facet pages
    ...POPULAR_BUILDINGS.filter(b => [...rentals, ...forSale].filter(l => buildingMatches(b, l)).length >= BUILDING_PAGE_MIN_LISTINGS)
      .map(b => ({ url: `${BASE}/apartmentdetails/${buildingSlug(b.name)}`, lastModified: now, changeFrequency: 'daily' as const, priority: 0.6 })),
    // Agent directory + profiles
    { url: `${BASE}/agents`,         lastModified: now, changeFrequency: 'daily'   as const, priority: 0.6 },
    { url: `${BASE}/vi/moi-gioi`,    lastModified: now, changeFrequency: 'daily'   as const, priority: 0.6 },
    ...agentEntries,
    // Trust / info pages
    { url: `${BASE}/about`,          lastModified: now, changeFrequency: 'yearly'  as const, priority: 0.3 },
    { url: `${BASE}/knowledge`,      lastModified: now, changeFrequency: 'weekly'  as const, priority: 0.4 },
    { url: `${BASE}/vi/hoi-dap`,     lastModified: now, changeFrequency: 'weekly'  as const, priority: 0.4 },
    { url: `${BASE}/contact`,        lastModified: now, changeFrequency: 'yearly'  as const, priority: 0.3 },
    { url: `${BASE}/privacy-policy`, lastModified: now, changeFrequency: 'yearly'  as const, priority: 0.2 },
    { url: `${BASE}/terms`,          lastModified: now, changeFrequency: 'yearly'  as const, priority: 0.2 },
    { url: `${BASE}/vi/gioi-thieu`,         lastModified: now, changeFrequency: 'yearly' as const, priority: 0.3 },
    { url: `${BASE}/vi/lien-he`,            lastModified: now, changeFrequency: 'yearly' as const, priority: 0.3 },
    { url: `${BASE}/vi/chinh-sach-bao-mat`, lastModified: now, changeFrequency: 'yearly' as const, priority: 0.2 },
    { url: `${BASE}/vi/dieu-khoan`,         lastModified: now, changeFrequency: 'yearly' as const, priority: 0.2 },
    // Korean, Russian and Chinese footer pages (lib/footerPages.ts)
    ...(['ko', 'ru', 'zh'] as const).flatMap(l => (Object.keys(FOOTER_PAGES) as FooterPage[]).map(page => ({
      url: `${BASE}${FOOTER_PAGES[page][l]}`, lastModified: now,
      changeFrequency: (page === 'agents' ? 'daily' : page === 'knowledge' ? 'weekly' : 'yearly') as 'daily' | 'weekly' | 'yearly',
      priority: page === 'agents' ? 0.5 : 0.2,
    }))),
    // English listings
    ...rentals.map(l => ({
      url: `${BASE}/listing/${l.slug}`,
      lastModified: now, changeFrequency: 'weekly' as const, priority: 0.7,
      images: permanentImages(l),
    })),
    ...forSale.map(l => ({
      url: `${BASE}/listing/${l.slug}`,
      lastModified: now, changeFrequency: 'weekly' as const, priority: 0.7,
      images: permanentImages(l),
    })),
    // Vietnamese listings
    ...rentals.map(l => ({
      url: `${BASE}/vi/listing/${l.slug}`,
      lastModified: now, changeFrequency: 'weekly' as const, priority: 0.7,
      images: permanentImages(l),
    })),
    ...forSale.map(l => ({
      url: `${BASE}/vi/listing/${l.slug}`,
      lastModified: now, changeFrequency: 'weekly' as const, priority: 0.7,
      images: permanentImages(l),
    })),
  ];
}
