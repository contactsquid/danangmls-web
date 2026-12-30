// Areas built so far in the internal 3D map (project ~/projects/danang-game, scripts/build_data.py CFG).
// Client-safe. lat/lng are the walkable bounds: [south, north, west, east].
export const AREAS_3D: Record<string, { district: string[]; box: [number, number, number, number] }> = {
  'my-khe': { district: ['Son Tra', 'Ngu Hanh Son'], box: [16.0402, 16.0798, 108.2247, 108.2555] },
  'hoa-xuan': { district: ['Cam Le'], box: [15.9895, 16.0259, 108.2056, 108.2378] },
};

/** The 3D area a map pin falls in, or null when that part of the city isn't built yet. */
export function area3dAt(geo: readonly number[] | null | undefined): string | null {
  if (!geo) return null;
  const [lat, lng] = geo;
  for (const [id, { box: [s, n, w, e] }] of Object.entries(AREAS_3D)) {
    if (lat >= s && lat <= n && lng >= w && lng <= e) return id;
  }
  return null;
}

/** The area to open for a district filter (My Khe when the district has none yet). */
export const area3dForDistrict = (district: string): string =>
  Object.entries(AREAS_3D).find(([, a]) => a.district.includes(district))?.[0] ?? 'my-khe';
