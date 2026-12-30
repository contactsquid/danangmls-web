import 'server-only';

import { createAdminClient } from './supabase/server';
import { getOwnProfile } from './agents';

// The internal 3D map. Its files live in a PRIVATE Supabase storage bucket and are
// only ever reached through short-lived signed links handed to a signed-in admin.
// Uploaded by ~/projects/danang-game/scripts/publish.sh, which writes current.json last.
export const BUCKET_3D = 'internal-3d';
const LINK_SECONDS = 6 * 3600;

interface Manifest { html: string; files: Record<string, string>; tours: Record<string, string> }

/** True only for an active admin. Uses getOwnProfile(), which re-verifies with the auth server. */
export async function map3dAccess(): Promise<'ok' | 'signed-out' | 'denied'> {
  const me = await getOwnProfile();
  if (!me) return 'signed-out';
  return me.is_admin && me.status === 'active' ? 'ok' : 'denied';
}

async function text(path: string): Promise<string> {
  const db = createAdminClient();
  if (!db) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  const { data, error } = await db.storage.from(BUCKET_3D).download(path);
  if (error || !data) throw new Error(`3D map file ${path}: ${error?.message ?? 'missing'}`);
  return data.text();
}

export const map3dManifest = async (): Promise<Manifest> => JSON.parse(await text('current.json'));
export const map3dHtml = (m: Manifest) => text(m.html);

/** Signed links for every map file, keyed by the name the map asks for. */
export async function map3dLinks(m: Manifest): Promise<Record<string, string>> {
  const names = Object.keys(m.files);
  const { data, error } = await createAdminClient()!.storage.from(BUCKET_3D)
    .createSignedUrls(names.map(n => m.files[n]), LINK_SECONDS);
  if (error || !data) throw new Error(`3D map links: ${error?.message}`);
  const out: Record<string, string> = {};
  data.forEach((d, i) => { if (d.signedUrl) out[names[i]] = d.signedUrl; });
  return out;
}
