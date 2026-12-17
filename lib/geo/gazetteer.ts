import GAZETTEER from './gazetteer.json';
import COAST from './coast.json';
import { distanceM, type LatLng } from './geometry';

// Offline street -> ward lookup and coastline, both built by scripts/build-geo-gazetteer.ts
// (OpenStreetMap roads sampled against the pre-2025 GADM wards in areas.json).

export interface StreetArea { district: string; ward: string | null; touches: string[]; unlocated: number }

/**
 * Collapse the ward keys a street's sample points fall in (null = outside every ward,
 * ignored) into one area. Ward when one ward holds >= `share` of the samples, else the
 * district when one district does, else null (too few samples, or one name on roads in
 * different districts). `touches` lists every district holding >= 5% of the samples
 * (the main district first) and `unlocated` the share of samples outside every ward, since a long street can cross a district line.
 */
export function summarizeSamples(samples: (string | null)[], share = 0.85, min = 2): StreetArea | null {
  const wards = new Map<string, number>();
  const districts = new Map<string, number>();
  let total = 0;
  for (const w of samples) {
    if (!w) continue;
    total++;
    wards.set(w, (wards.get(w) ?? 0) + 1);
    const d = w.split('|')[0];
    districts.set(d, (districts.get(d) ?? 0) + 1);
  }
  if (total < min) return null;
  const top = (m: Map<string, number>) => [...m.entries()].sort((a, b) => b[1] - a[1])[0];
  const [district, dn] = top(districts);
  if (dn / total < share) return null;
  const [ward, wn] = top(wards);
  const touches = [...districts.entries()].filter(([, n]) => n / total >= 0.05).sort((a, b) => b[1] - a[1]).map(([d]) => d);
  const unlocated = Math.round((samples.length - total) / samples.length * 100) / 100;
  return { district, ward: wn / total >= share ? ward : null, touches, unlocated };
}

const STREETS = (GAZETTEER as unknown as { streets: Record<string, [string, string | null, string[], number]> }).streets;

/** The district/ward a street name sits in, or null if unknown or ambiguous. `streetKey` is normalizeName(name). */
export function streetArea(streetKey: string): StreetArea | null {
  const hit = Object.hasOwn(STREETS, streetKey) ? STREETS[streetKey] : null;
  return hit ? { district: hit[0], ward: hit[1], touches: hit[2], unlocated: hit[3] } : null;
}

// Coarse grid (~1.1 km cells) so a lookup only scans nearby coast points.
const CELL = 0.01;
const cellKey = (i: number, j: number) => `${i},${j}`;
const GRID = new Map<string, LatLng[]>();
for (const [lat, lng] of (COAST as unknown as { points: LatLng[] }).points) {
  const k = cellKey(Math.floor(lat / CELL), Math.floor(lng / CELL));
  (GRID.get(k) ?? GRID.set(k, []).get(k)!).push([lat, lng]);
}

/** Metres from a point to the nearest coast point (Infinity if there is no coast data). */
export function coastDistanceM(p: LatLng): number {
  const ci = Math.floor(p[0] / CELL), cj = Math.floor(p[1] / CELL);
  let best = Infinity;
  // Widen the ring of cells until the best hit can't be beaten by a farther ring.
  for (let r = 0; r <= 60; r++) {
    for (let i = ci - r; i <= ci + r; i++) for (let j = cj - r; j <= cj + r; j++) {
      if (Math.max(Math.abs(i - ci), Math.abs(j - cj)) !== r) continue;
      for (const q of GRID.get(cellKey(i, j)) ?? []) best = Math.min(best, distanceM(p, q));
    }
    if (best <= r * 1000) break;   // every unscanned cell is at least ~r * 1.07 km away
  }
  return best;
}
