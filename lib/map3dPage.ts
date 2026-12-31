import 'server-only';

import { createAdminClient } from './supabase/server';

/** Private pages that belong to the 3D map (walk-in villas, previews for Blake). Each has an unguessable id; the page sits in
 *  the PRIVATE bucket internal-3d as pages/<id>.html, its pictures and models in the public bucket map-3d. Written by
 *  ~/projects/danang-game/scripts/private-page.mjs. Null = no such page. */
export async function map3dPage(id: string): Promise<string | null> {
  if (!/^[0-9a-f]{24}$/.test(id)) return null;
  const db = createAdminClient();
  if (!db) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  const { data: found, error: listError } = await db.storage.from('internal-3d').list('pages', { search: `${id}.html`, limit: 1 });
  if (listError) throw new Error(`3D page: ${listError.message}`);
  if (!found?.length) return null;
  const { data, error } = await db.storage.from('internal-3d').download(`pages/${id}.html`);
  if (error || !data) throw new Error(`3D page: ${error?.message ?? 'missing'}`);
  return data.text();
}
