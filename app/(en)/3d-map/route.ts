import { NextResponse, type NextRequest } from 'next/server';
import { home3d, map3dManifest, validHomeKey } from '@/lib/map3d';
import { locationLine } from '@/lib/mapMarkers';
import { bedroomsLabel } from '@/lib/propertyTypes';
import { translations } from '@/lib/translations';

export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'same-origin' };

/** Full-screen 3D map of Da Nang, open to everyone, with no property pins. A route handler, not a page, so the
 *  site layout stays out of it. ?area=<id>; ?home=<slug>&k=<key> starts outside one home (private link). */
export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams;
  const slug = q.get('home') || '';
  try {
    const m = await map3dManifest();
    const t = translations.en;
    let area = q.get('area') || '';
    let home, homeArea: string | null = null, notice: string | undefined;
    if (slug && await validHomeKey(slug, q.get('k') || '')) {
      const h = await home3d(slug);
      if (h?.area) {
        const l = h.listing;
        homeArea = h.area;
        home = {
          s: slug, la: h.lat, lo: h.lng, exact: h.exact, p: l.price.replace('/month', '/mo') || 'Ask price', t: l.title,
          b: bedroomsLabel(l.type, l.bedrooms, t) || '', w: h.exact ? '' : locationLine(l, 'en', t), i: l.images[0] || '', u: `/listing/${l.slug}`,
          ...(h.villa && { villa: h.villa.villa, lot: h.villa.lot, h: h.villa.tour }),
        };
      } else notice = h ? 'That home is in a part of the city that is not on the map yet.' : 'That home is no longer listed.';
    }
    if (!Object.hasOwn(m.areas, area)) area = homeArea ?? 'my-khe';
    // Modeled homes are left out of the file list unless this link is for one.
    const files = home?.villa ? m.files : Object.fromEntries(Object.entries(m.files).filter(([n]) => !n.startsWith('homes/')));
    // "<" is escaped so nothing in the config can close the script tag.
    const boot = `<script>window.MAP3D=${JSON.stringify({ area, home, homeArea, notice, find: '/3d-map/find', files }).replace(/</g, '\\u003c')}</script>`;
    const body = m.html.replace('<script type="module" src="game.js"></script>', () => `${boot}<script type="module" crossorigin src="${m.files['game.js']}"></script>`);
    return new NextResponse(body, { headers: { ...HEADERS, 'Content-Type': 'text/html; charset=utf-8' } });
  } catch (e) {
    console.error('[3d-map]', e);
    return new NextResponse('The 3D map could not load. Please refresh in a minute.', { status: 503, headers: HEADERS });
  }
}
