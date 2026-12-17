import { POPULAR_BUILDINGS } from '../buildingDefs';
import { detectNeighborhood, NEIGHBORHOODS } from '../neighborhoods';
import { inWater, wardAt } from './areas';
import { streetArea } from './gazetteer';
import { extractStreets, isNearMention, normalizeName } from './streets';
import { MAP_LANDMARKS } from './placement';
import COORDS from './coords.json';
import type { LatLng } from './geometry';

export type Clue = 'pin' | 'building' | 'street' | 'street-district' | 'ward' | 'ai';
export interface Resolved { district: string; neighborhood: string; clue: Clue }

/** GEO_LADDER=off restores the old behavior (sheet district + first ward mentioned). */
export function geoLadderOn(): boolean { return process.env.GEO_LADDER !== 'off'; }

const BUILDING_COORDS = (COORDS as unknown as { buildings: Record<string, LatLng> }).buildings;

/** A ward key ("Son Tra|phuoc my") as its district and display name ("Phuoc My"). */
function fromWardKey(key: string): { district: string; neighborhood: string } {
  const at = key.indexOf('|');
  const district = key.slice(0, at), name = key.slice(at + 1);
  const neighborhood = (NEIGHBORHOODS[district] ?? []).find(w => normalizeName(w) === name) ?? '';
  return { district, neighborhood };
}

/** The first non-"near" building (hand-pinned landmark or popular building) the text names. */
function buildingPoint(hay: string): LatLng | null {
  const candidates: { pattern: RegExp; at: LatLng }[] = [
    ...MAP_LANDMARKS.filter(m => !m.near),
    ...POPULAR_BUILDINGS.filter(b => BUILDING_COORDS[b.name]).map(b => ({ pattern: b.pattern, at: BUILDING_COORDS[b.name] })),
  ];
  for (const c of candidates) {
    const idx = hay.search(c.pattern);
    if (idx < 0 || isNearMention(hay, idx)) continue;
    if (wardAt(c.at)) return c.at;
  }
  return null;
}

/**
 * A listing's district and ward from its strongest clue: the poster's map pin, then a
 * named building, then a street, then a ward name, and only then the AI's district.
 */
export function resolveLocation(l: { title: string; text: string; district: string; mapPoint?: LatLng | null }): Resolved {
  const hay = `${l.title} ${l.text}`;

  if (l.mapPoint && !inWater(l.mapPoint)) {
    const w = wardAt(l.mapPoint);
    if (w) return { ...fromWardKey(w), clue: 'pin' };
  }

  const bp = buildingPoint(hay);
  if (bp) return { ...fromWardKey(wardAt(bp)!), clue: 'building' };

  let district = l.district;
  let clue: Clue = 'ai';
  for (const s of extractStreets(hay)) {
    if (isNearMention(hay, s.index)) continue;
    const area = streetArea(s.key);
    if (!area) continue;
    if (area.ward) return { ...fromWardKey(area.ward), clue: 'street' };
    district = area.district;
    clue = 'street-district';
    break;
  }

  const neighborhood = detectNeighborhood(l.text, l.title, district, { skipNear: true });
  if (neighborhood) return { district, neighborhood, clue: clue === 'ai' ? 'ward' : clue };
  return { district, neighborhood: '', clue };
}

