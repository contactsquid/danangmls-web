import { NextResponse } from 'next/server';
import { map3dPage } from '@/lib/map3dPage';

export const dynamic = 'force-dynamic';

const HEADERS = { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex, nofollow', 'Referrer-Policy': 'same-origin' };

/** A walk-in villa or preview page, opened by its private link /3d-map/view/<id>. */
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const html = await map3dPage((await params).id);
    if (!html) return new NextResponse('This page is not available.', { status: 404, headers: HEADERS });
    return new NextResponse(html, { headers: { ...HEADERS, 'Content-Type': 'text/html; charset=utf-8' } });
  } catch (e) {
    console.error('[3d-map/view]', e);
    return new NextResponse('The page could not load. Please refresh in a minute.', { status: 503, headers: HEADERS });
  }
}
