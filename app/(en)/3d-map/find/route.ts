import { NextResponse, type NextRequest } from 'next/server';
import { findAddress } from '@/lib/addresses';
import { houseAndStreet, sameAddress } from '@/lib/addressSearch';

export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

/** A property details page for one full address, or null. Deliberately no partial matches and no list. */
export async function GET(req: NextRequest) {
  const q = (req.nextUrl.searchParams.get('q') || '').slice(0, 160);
  if (!houseAndStreet(q)) return NextResponse.json({ property: null }, { headers: HEADERS });
  const e = await findAddress(a => sameAddress(q, a));
  // The wrong prefix (land, commercial) redirects to the right one on its own.
  const property = e?.geo ? { addr: e.address, la: e.geo.lat, lo: e.geo.lng, exact: e.geo.precision === 0, u: `/homedetails/${e.addrSlug}` } : null;
  return NextResponse.json({ property }, { headers: HEADERS });
}
