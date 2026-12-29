import { NextResponse, type NextRequest } from 'next/server';
import { timingSafeEqual } from 'node:crypto';
import { revalidateListingSlug } from '@/lib/revalidateListing';

export const dynamic = 'force-dynamic';

const MAX_SLUGS = 1000;

function authorized(req: NextRequest): boolean {
  const secret = process.env.REVALIDATE_SECRET || '';
  const got = req.headers.get('x-revalidate-secret') || '';
  if (!secret || secret.length !== got.length) return false;
  return timingSafeEqual(Buffer.from(secret), Buffer.from(got));
}

/** POST { slugs: string[] } with header x-revalidate-secret. Called by ~/.openclaw/scripts/sheet-to-r2.js
 *  after it changes rows, so listing pages (cached 6h) refresh right away. */
export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  let slugs: unknown;
  try { slugs = (await req.json())?.slugs; } catch { return NextResponse.json({ error: 'bad json' }, { status: 400 }); }
  if (!Array.isArray(slugs)) return NextResponse.json({ error: 'slugs[] required' }, { status: 400 });
  const list = [...new Set(slugs.filter((s): s is string => typeof s === 'string'))].slice(0, MAX_SLUGS);
  for (const s of list) revalidateListingSlug(s);
  return NextResponse.json({ ok: true, revalidated: list.length });
}
