import { NextResponse, type NextRequest } from 'next/server';
import { revalidateTag } from 'next/cache';
import { syncListings } from '@/lib/listingSync';
import { revalidateListingSlug } from '@/lib/revalidateListing';

// Sheet → Supabase listings sync (lib/listingSync.ts), every 10 minutes (vercel.json).
// Parses the full sheet like a page render does, then writes only changed rows.
export const maxDuration = 300;
export const dynamic = 'force-dynamic';

/** Vercel Cron sends `Authorization: Bearer $CRON_SECRET`; anything else is refused.
 *  `?dry=1` reports what would change and writes nothing. */
export async function GET(request: NextRequest) {
  const secret = process.env.CRON_SECRET;
  if (!secret || request.headers.get('authorization') !== `Bearer ${secret}`) {
    return NextResponse.json({ error: 'unauthorized' }, { status: 401 });
  }
  const dryRun = new URL(request.url).searchParams.get('dry') === '1';
  try {
    const report = await syncListings({ dryRun });
    if (report.aborted) console.error('[sync-listings] refused:', report.aborted);
    // Listing pages cache for 6h: drop the copies of listings that just changed, and the cached DB reads.
    const { changedSlugs = [], ...summary } = report;
    if (!dryRun && !report.aborted && (report.upserted || report.unlisted)) {
      revalidateTag('listings-db', 'max');
      for (const slug of changedSlugs.slice(0, 300)) revalidateListingSlug(slug);
    }
    return NextResponse.json(summary);
  } catch (err) {
    console.error('[sync-listings] failed:', err);
    return NextResponse.json({ error: String((err as Error).message || err) }, { status: 500 });
  }
}
