/** Listings of one modeled home share a villa id in the private manifest (the same house is often posted several times).
 *  All of its slugs, first one first; a listing without a model is just itself. The first slug signs the link, so every
 *  listing of the home gives out the same one: never reorder or remove the first, links already sent use it. */
export function sameHome(homes: Record<string, { villa: string }>, slug: string): string[] {
  const id = Object.hasOwn(homes, slug) ? homes[slug].villa : null;
  return id === null ? [slug] : Object.keys(homes).filter(s => homes[s].villa === id);
}
