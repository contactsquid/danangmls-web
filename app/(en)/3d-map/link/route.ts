import { NextResponse, type NextRequest } from 'next/server';
import { home3d, homeLink, map3dAdmin } from '@/lib/map3d';

export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

/** The private 3D link for one listing. Admins only. */
export async function GET(req: NextRequest) {
  if (!await map3dAdmin()) return NextResponse.json({ error: 'forbidden' }, { status: 403, headers: HEADERS });
  const slug = req.nextUrl.searchParams.get('slug') || '';
  try {
    const h = await home3d(slug);
    const url = h?.area ? await homeLink(slug) : null;
    return NextResponse.json(url ? { url, exact: h!.exact, tour: h!.villa?.tour ?? null } : { url: null }, { headers: HEADERS });
  } catch (e) {
    console.error('[3d-map link]', e);
    return NextResponse.json({ error: 'unavailable' }, { status: 503, headers: HEADERS });
  }
}
