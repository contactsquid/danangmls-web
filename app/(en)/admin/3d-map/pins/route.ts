import { NextResponse } from 'next/server';
import { map3dAccess, map3dManifest } from '@/lib/map3d';
import { area3dAt } from '@/lib/areas3d';
import { isFreshForMap } from '@/lib/geo/freshness';
import { locationLine } from '@/lib/mapMarkers';
import { bedroomsLabel } from '@/lib/propertyTypes';
import { translations } from '@/lib/translations';
import { getForSaleListings, getListings } from '@/lib/sheets';
import type { Listing } from '@/lib/types';

export const dynamic = 'force-dynamic';

const PRIVATE = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

/** Homes for the 3D map: the same recent listings and positions as the 2D map, in the built areas. */
export async function GET() {
  if (await map3dAccess() !== 'ok') return NextResponse.json({ error: 'forbidden' }, { status: 403, headers: PRIVATE });
  const t = translations.en;
  try {
    const [rent, sale, m] = await Promise.all([getListings(), getForSaleListings(), map3dManifest()]);
    const pin = (l: Listing) => ({
      s: l.slug, la: l.geo![0], lo: l.geo![1],
      p: l.price.replace('/month', '/mo') || 'Ask price',
      t: l.title, b: bedroomsLabel(l.type, l.bedrooms, t) || '', w: locationLine(l, 'en', t),
      i: l.images[0] || '', u: `/listing/${l.slug}`, h: m.tours[l.slug] || null,
    });
    // A home with a walk-in tour stays on the map after it stops being "recent".
    const pick = (ls: Listing[]) => ls.filter(l => area3dAt(l.geo) && (isFreshForMap(l) || m.tours[l.slug])).map(pin);
    return NextResponse.json({ rent: pick(rent), sale: pick(sale) }, { headers: PRIVATE });
  } catch (e) {
    console.error('[3d-map pins]', e);
    return NextResponse.json({ error: 'unavailable' }, { status: 503, headers: PRIVATE });
  }
}
