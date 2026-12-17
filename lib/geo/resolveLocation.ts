import { POPULAR_BUILDINGS } from '../buildingDefs';
import { ALIASES, detectNeighborhood, NEIGHBORHOODS } from '../neighborhoods';
import { hasDistrict, inWater, wardAt } from './areas';
import { streetArea } from './gazetteer';
import { extractStreets, isNearMention, normalizeName } from './streets';
import { activeLandmarks } from './placement';
import { earliestNamed } from './landmarkMatch';
import { geoLadderOn } from './ladderSwitch';
import COORDS from './coords.json';
import { distanceM, type LatLng } from './geometry';

export type Clue = 'pin' | 'building' | 'street' | 'street-district' | 'ward' | 'ai';
export interface Resolved { district: string; neighborhood: string; clue: Clue }

export { geoLadderOn } from './ladderSwitch';

const BUILDING_COORDS = (COORDS as unknown as { buildings: Record<string, LatLng> }).buildings;

/** A ward key ("Son Tra|phuoc my") as its district and display name ("Phuoc My", or '' if NEIGHBORHOODS lacks it). */
function fromWardKey(key: string): { district: string; neighborhood: string } {
  const at = key.indexOf('|');
  const district = key.slice(0, at), name = key.slice(at + 1);
  const neighborhood = (NEIGHBORHOODS[district] ?? []).find(w => normalizeName(w) === name) ?? '';
  return { district, neighborhood };
}

/** The non-"near", non-"view of" building (hand-pinned landmark or popular building) named EARLIEST in the text. */
function buildingPoint(hay: string, landmarksOnly = false): { at: LatLng; spreadM: number; district?: string } | null {
  const candidates: { pattern: RegExp; at: LatLng; spreadM: number; district?: string }[] = [
    ...activeLandmarks().filter(m => !m.near),
    ...(landmarksOnly ? [] : POPULAR_BUILDINGS.filter(b => BUILDING_COORDS[b.name]).map(b => ({ pattern: b.pattern, at: BUILDING_COORDS[b.name], spreadM: 30 }))),
  ];
  return earliestNamed(hay, candidates, c => !!wardAt(c.at) || (!!c.district && !inWater(c.at)));
}

/** A building's district and ward: its GADM ward, or (off the ward map) its filing district with no ward. */
function buildingArea(b: { at: LatLng; district?: string }, l: { title: string; text: string }) {
  const w = wardAt(b.at);
  return w ? withWard(fromWardKey(w), l) : { district: b.district!, neighborhood: '' };
}

/** When the GADM ward has no NEIGHBORHOODS entry, fall back to a ward the text names in that district. */
function withWard(r: { district: string; neighborhood: string }, l: { title: string; text: string }) {
  return r.neighborhood ? r : { ...r, neighborhood: detectNeighborhood(l.text, l.title, r.district, { skipNear: true }) };
}

const fold = (s: string) => normalizeName(s);
const escapeRe = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** True when the text names `district` or one of its wards (not as a "near X" mention). */
function textCorroborates(hay: string, district: string): boolean {
  const folded = fold(hay);
  const needles = [district, ...(NEIGHBORHOODS[district] ?? []), ...Object.keys(ALIASES[district] ?? {})].map(fold);
  for (const n of needles) {
    const re = new RegExp(`(^|[^a-z0-9])${escapeRe(n)}($|[^a-z0-9])`, 'g');
    for (let m = re.exec(folded); m; m = re.exec(folded)) {
      if (!isNearMention(folded, m.index + m[1].length)) return true;
    }
  }
  return false;
}

/**
 * A listing's district and ward from its strongest clue: the poster's map pin, then a
 * named building, then a street, then a ward name, and only then the AI's district.
 */
export function resolveLocation(l: { title: string; text: string; district: string; mapPoint?: LatLng | null }): Resolved {
  const hay = `${l.title} ${l.text}`;

  // A confirmed building outranks a pin that is farther than its grounds (+200 m) from it; a pin inside that
  // radius may be the exact unit inside the compound, so it is kept.
  if (geoLadderOn()) {
    const lm = buildingPoint(hay, true);
    const pin: LatLng | null = l.mapPoint ? [Math.round(l.mapPoint[0] * 1e5) / 1e5, Math.round(l.mapPoint[1] * 1e5) / 1e5] : null;
    const pinNear = !!pin && !!lm && distanceM(pin, lm.at) <= lm.spreadM + 200;
    if (lm && !(pin && !inWater(pin) && wardAt(pin) && pinNear)) {
      return { ...buildingArea(lm, l), clue: 'building' };
    }
  }

  if (l.mapPoint && !inWater(l.mapPoint)) {
    const w = wardAt(l.mapPoint);
    if (w) return { ...withWard(fromWardKey(w), l), clue: 'pin' };
  }

  const bp = buildingPoint(hay);
  if (bp) return { ...buildingArea(bp, l), clue: 'building' };

  let district = l.district;
  let clue: Clue = 'ai';
  for (const s of extractStreets(hay)) {
    if (isNearMention(hay, s.index)) continue;
    const area = streetArea(s.key);
    if (!area) continue;
    // Keep the AI's district when the street touches it, much of the street lies in GADM gaps, or the text itself backs it up.
    if (hasDistrict(l.district) && (area.touches.includes(l.district) || area.unlocated >= 0.10 || textCorroborates(hay, l.district))) {
      if (area.ward && area.ward.startsWith(`${l.district}|`)) return { ...withWard(fromWardKey(area.ward), l), clue: 'street' };
      break;
    }
    // OSM holds some Da Nang street names only under a Hoi An namesake: never move INTO Hoi An without the text saying so.
    const intoHoiAn = (area.ward ? fromWardKey(area.ward).district : area.district) === 'Hoi An' && l.district !== 'Hoi An' && hasDistrict(l.district);
    if (intoHoiAn && !textCorroborates(hay, 'Hoi An')) continue;
    if (area.ward) return { ...withWard(fromWardKey(area.ward), l), clue: 'street' };
    district = area.district;
    clue = 'street-district';
    break;
  }

  const neighborhood = detectNeighborhood(l.text, l.title, district, { skipNear: true });
  if (neighborhood) return { district, neighborhood, clue: clue === 'ai' ? 'ward' : clue };
  return { district, neighborhood: '', clue };
}

