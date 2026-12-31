import { NextResponse, type NextRequest } from 'next/server';
import { mapVisitor } from '@/lib/map3d';
import { createAdminClient } from '@/lib/supabase/server';

export const dynamic = 'force-dynamic';

const BOT_RE = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|curl|wget|python|axios|node/i;

/** Counts unique visitors to the New Year link. The page's own script calls it, so link-preview robots are not counted.
 *  Always 204; failures only show in the logs. */
export async function POST(req: NextRequest) {
  const ok = () => new NextResponse(null, { status: 204 });
  try {
    const ua = req.headers.get('user-agent') ?? '';
    if (!ua || BOT_RE.test(ua) || !/^https:\/\/(www\.)?danangmls\.com$/.test(req.headers.get('origin') ?? '')) return ok();
    const ip = req.headers.get('x-real-ip') ?? req.headers.get('x-forwarded-for')?.split(',')[0].trim();
    const db = createAdminClient();
    if (!ip || !db) return ok();
    const { error } = await db.rpc('bump_map_event_visit', { p_event: 'nye', p_visitor: await mapVisitor(ip) });
    if (error) console.error('[3d-map/visit]', error.message);
  } catch (e) {
    console.error('[3d-map/visit]', e);
  }
  return ok();
}
