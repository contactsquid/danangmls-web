import { NextResponse, type NextRequest } from 'next/server';
import { map3dAccess, map3dHtml, map3dLinks, map3dManifest } from '@/lib/map3d';
import { AREAS_3D, area3dAt } from '@/lib/areas3d';
import { getForSaleListings, getListings } from '@/lib/sheets';

export const dynamic = 'force-dynamic';

const PRIVATE = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow' };

/** Full-screen 3D map, admins only (Blake, 2026-12-31). A route handler, not a page,
 *  so the site header and layout stay out of it.
 *  ?area=my-khe|hoa-xuan  ?mode=rent|sale  ?l=<listing slug> (start outside that home) */
export async function GET(req: NextRequest) {
  const access = await map3dAccess();
  if (access !== 'ok') {
    const to = NextResponse.redirect(new URL(access === 'signed-out' ? '/account/login' : '/', req.url));
    for (const [k, v] of Object.entries(PRIVATE)) to.headers.set(k, v);
    return to;
  }
  const q = req.nextUrl.searchParams;
  const slug = q.get('l') || '';
  let area = q.get('area') || '';
  let mode = q.get('mode') === 'sale' ? 'sale' : 'rent';

  try {
    if (slug) {
      const [rent, sale] = await Promise.all([getListings(), getForSaleListings()]);
      const inRent = rent.find(l => l.slug === slug);
      const hit = inRent ?? sale.find(l => l.slug === slug);
      if (hit) { area = area3dAt(hit.geo) ?? area; mode = inRent ? 'rent' : 'sale'; }
    }
    if (!(area in AREAS_3D)) area = 'my-khe';

    const m = await map3dManifest();
    const [html, files] = await Promise.all([map3dHtml(m), map3dLinks(m)]);
    const cfg = { area, mode, listing: slug || null, pins: '/admin/3d-map/pins', files };
    // "<" is escaped so nothing in the config can close the script tag.
    const boot = `<script>window.MAP3D=${JSON.stringify(cfg).replace(/</g, '\\u003c')}</script>`;
    const body = html.replace(
      '<script type="module" src="game.js"></script>',
      () => `${boot}<script type="module" crossorigin src="${files['game.js'].replace(/&/g, '&amp;')}"></script>`,
    );
    return new NextResponse(body, { headers: { ...PRIVATE, 'Content-Type': 'text/html; charset=utf-8' } });
  } catch (e) {
    console.error('[3d-map]', e);
    return new NextResponse('The 3D map could not load. Please refresh in a minute.', { status: 503, headers: PRIVATE });
  }
}
