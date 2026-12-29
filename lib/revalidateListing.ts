import { revalidatePath } from 'next/cache';

/** Drops the cached (ISR) copy of a listing page in every language so the next visit rebuilds it.
 *  Listing pages cache for 6h (revalidate = 21600); this is what makes edits show up right away. */
export function revalidateListingSlug(slug: string): void {
  if (!/^[a-z0-9][a-z0-9-]*$/i.test(slug)) return;
  for (const p of ['', '/vi', '/ru', '/ko', '/zh']) revalidatePath(`${p}/listing/${slug}`);
}
