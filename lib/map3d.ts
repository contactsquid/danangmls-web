import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';
import { getAddressForListing } from './addresses';
import { createAdminClient } from './supabase/server';
import { getOwnProfile } from './agents';
import { getForSaleListings, getListings } from './sheets';
import type { Listing } from './types';

// The public 3D map (Blake, 2026-12-31). Anyone may explore it; it holds NO property pins.
// A home is only ever shown through its private link (?home=<slug>&k=<key>), which only admins can create.
// Map files are public; the manifest (villa positions, tour links) sits in the PRIVATE bucket internal-3d and
// is read here on the server. Both are written by ~/projects/danang-game/scripts/publish.sh.
type Box = [west: number, east: number, north: number, south: number]; // meters from 16.060,108.240 (x east, z south)
interface Manifest {
  html: string;
  files: Record<string, string>;
  areas: Record<string, { name: string; box: Box }>;
  homes: Record<string, { villa: string; lot: [number, number, number]; tour: string }>;
}

let cached: { at: number; m: Manifest } | null = null;
export async function map3dManifest(): Promise<Manifest> {
  if (cached && Date.now() - cached.at < 60_000) return cached.m;
  const db = createAdminClient();
  if (!db) throw new Error('SUPABASE_SERVICE_ROLE_KEY is not set');
  const { data, error } = await db.storage.from('internal-3d').download('map.json');
  if (error || !data) throw new Error(`3D map manifest: ${error?.message ?? 'missing'}`);
  cached = { at: Date.now(), m: JSON.parse(await data.text()) as Manifest };
  return cached.m;
}

/** True only for an active admin (re-verified with the auth server). */
export async function map3dAdmin(): Promise<boolean> {
  const me = await getOwnProfile();
  return !!me?.is_admin && me.status === 'active';
}

const KX = 111320 * Math.cos((16.06 * Math.PI) / 180), KZ = 110574;
/** The built area a point falls in (the one it is deepest inside), or null when that part of the city isn't built. */
export function area3dAt(areas: Manifest['areas'], lat: number, lng: number): string | null {
  const x = (lng - 108.24) * KX, z = -(lat - 16.06) * KZ;
  let best: string | null = null, depth = 0;
  for (const [id, { box: [w, e, n, s] }] of Object.entries(areas)) {
    const d = Math.min(x - w, e - x, z - n, s - z);
    if (d > depth) { depth = d; best = id; }
  }
  return best;
}

const linkKey = (slug: string): string | null => {
  const secret = process.env.MAP3D_LINK_SECRET;
  return secret ? createHmac('sha256', secret).update(slug).digest('base64url').slice(0, 16) : null;
};
export function validHomeKey(slug: string, k: string): boolean {
  const want = linkKey(slug);
  if (!want || k.length !== want.length) return false;
  return timingSafeEqual(Buffer.from(k), Buffer.from(want));
}
export const homeLink = (slug: string): string | null => {
  const k = linkKey(slug);
  return k && `https://danangmls.com/3d-map?home=${encodeURIComponent(slug)}&k=${k}`;
};

export interface Home3d { listing: Listing; lat: number; lng: number; exact: boolean; area: string | null; villa?: { villa: string; lot: [number, number, number]; tour: string } }
/** Where a live listing stands on the map. exact = a modeled villa, or a real Google Maps pin (Blake's post, or the agent's own link). */
export async function home3d(slug: string): Promise<Home3d | null> {
  const [rent, sale, m] = await Promise.all([getListings(), getForSaleListings(), map3dManifest()]);
  const listing = rent.find(l => l.slug === slug) ?? sale.find(l => l.slug === slug);
  if (!listing) return null;
  const villa = m.homes[slug];
  if (villa) {
    const lat = 16.06 - villa.lot[1] / KZ, lng = 108.24 + villa.lot[0] / KX;
    return { listing, lat, lng, exact: true, area: area3dAt(m.areas, lat, lng), villa };
  }
  const pin = (await getAddressForListing(slug))?.geo;
  const at = pin ? [pin.lat, pin.lng] : listing.geo;
  if (!at) return null;
  return { listing, lat: at[0], lng: at[1], exact: (pin ? pin.precision : listing.geo?.[2]) === 0, area: area3dAt(m.areas, at[0], at[1]) };
}
