import 'server-only';

import { createHmac, timingSafeEqual } from 'node:crypto';
import { getAddressForListing } from './addresses';
import { createAdminClient } from './supabase/server';
import { getOwnProfile } from './agents';
import { getForSaleListings, getListings } from './sheets';
import { sameHome } from './map3dHomes';
import type { Listing } from './types';

// The public 3D map (Blake, 2026-12-31). Anyone may explore it; it holds NO property pins.
// A home is only ever shown through its private link (?home=<slug>&k=<key>), which only admins can create.
// Map files are public; the manifest (villa positions, tour links) sits in the PRIVATE bucket internal-3d and
// is read here on the server. Both are written by ~/projects/danang-game/scripts/publish.sh.
type Box = [west: number, east: number, north: number, south: number]; // meters from 16.060,108.240 (x east, z south)
interface Manifest {
  html: string;
  secret: string; // signs the private home links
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

const linkKey = async (slug: string): Promise<string> =>
  createHmac('sha256', (await map3dManifest()).secret).update(slug).digest('base64url').slice(0, 16);
export async function validHomeKey(slug: string, k: string): Promise<boolean> {
  const got = Buffer.from(k), want = Buffer.from(await linkKey(slug));
  return got.length === want.length && timingSafeEqual(got, want);
}
/** A visitor's IP address as a keyed hash, so unique visitors can be counted without storing addresses. */
export const mapVisitor = async (ip: string): Promise<string> =>
  createHmac('sha256', (await map3dManifest()).secret).update(`visit:${ip}`).digest('base64url').slice(0, 22);
/** The private link for a listing. All listings of one modeled home get the same link. */
export async function homeLink(slug: string): Promise<string> {
  const [first] = sameHome((await map3dManifest()).homes, slug);
  return `https://danangmls.com/3d-map?home=${encodeURIComponent(first)}&k=${await linkKey(first)}`;
}

export interface Home3d { listing: Listing; lat: number; lng: number; exact: boolean; area: string | null; villa?: { villa: string; lot: [number, number, number]; tour: string } }
/** Where a live listing stands on the map. exact = a modeled villa, or a real Google Maps pin (Blake's post, or the agent's own link). */
export async function home3d(slug: string): Promise<Home3d | null> {
  const [rent, sale, m] = await Promise.all([getListings(), getForSaleListings(), map3dManifest()]);
  // A modeled home stays on the map while any of its listings is live, so a link already sent outlives one expired post.
  let listing: Listing | undefined;
  for (const s of [slug, ...sameHome(m.homes, slug)]) if ((listing = rent.find(l => l.slug === s) ?? sale.find(l => l.slug === s))) break;
  if (!listing) return null;
  const villa = Object.hasOwn(m.homes, slug) ? m.homes[slug] : undefined;
  if (villa) {
    const lat = 16.06 - villa.lot[1] / KZ, lng = 108.24 + villa.lot[0] / KX;
    return { listing, lat, lng, exact: true, area: area3dAt(m.areas, lat, lng), villa };
  }
  const pin = (await getAddressForListing(slug))?.geo;
  const at = pin ? [pin.lat, pin.lng] : listing.geo;
  if (!at) return null;
  return { listing, lat: at[0], lng: at[1], exact: (pin ? pin.precision : listing.geo?.[2]) === 0, area: area3dAt(m.areas, at[0], at[1]) };
}
