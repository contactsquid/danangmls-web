import { NextResponse, type NextRequest } from 'next/server';
import { rentsAround } from '@/lib/map3dRents';

export const dynamic = 'force-dynamic';

/** Typical rents around a spot on the 3D map: ?x=&z= in map meters. Medians only, never single homes. */
export async function GET(req: NextRequest) {
  const x = Number(req.nextUrl.searchParams.get('x') ?? NaN), z = Number(req.nextUrl.searchParams.get('z') ?? NaN);
  if (!(Math.abs(x) < 30000 && Math.abs(z) < 30000)) return NextResponse.json({ error: 'bad spot' }, { status: 400 });
  try {
    return NextResponse.json((await rentsAround(x, z)) ?? {}, {
      headers: { 'Cache-Control': 'public, max-age=3600, s-maxage=21600', 'X-Robots-Tag': 'noindex' },
    });
  } catch (e) {
    console.error('[3d-map/rents]', e);
    return NextResponse.json({ error: 'unavailable' }, { status: 503 });
  }
}
