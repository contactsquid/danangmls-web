import 'server-only';

import { facetUrl } from './facets';
import { priceLow } from './price';
import { getListings } from './sheets';

// "Live here?" card of the 3D map (Blake, 2027-01-01): typical asking rents around a spot.
// Only medians of whole groups leave the server, for spots snapped to a 500 m grid, so no single
// home's position or price can be read from it. The map itself never shows property pins.
const KX = 111320 * Math.cos((16.06 * Math.PI) / 180), KZ = 110574;
const STEP = 500, RADII = [800, 1200, 1800], MIN_GROUP = 8;
const GROUPS: [label: string, type: string, beds: string][] = [
  ['Studio', 'Apartment', '0'], ['1-bedroom apartment', 'Apartment', '1'], ['2-bedroom apartment', 'Apartment', '2'],
  ['2-bedroom house', 'House', '2'], ['3-bedroom house', 'House', '3'], ['4-bedroom house', 'House', '4'],
];

export interface SpotRents { title: string; rows: [string, string][]; note: string; link: string; label: string }

const round = (n: number) => (n < 1000 ? Math.round(n / 10) * 10 : Math.round(n / 50) * 50);

export async function rentsAround(x: number, z: number): Promise<SpotRents | null> {
  const cx = (Math.floor(x / STEP) + 0.5) * STEP, cz = (Math.floor(z / STEP) + 0.5) * STEP;
  const placed: { d: number; district: string; type: string; beds: string; usd: number }[] = [];
  for (const l of await getListings()) {
    // District-level positions (precision 3) say nothing about a neighborhood.
    if (!l.geo || l.geo[2] === 3) continue;
    const usd = priceLow(l.price);
    if (!/^\$/.test(l.price.trim()) || usd < 80 || usd > 20000) continue;
    placed.push({
      d: Math.hypot((l.geo[1] - 108.24) * KX - cx, -(l.geo[0] - 16.06) * KZ - cz),
      district: l.district, type: l.type === 'Villa' ? 'House' : l.type, beds: l.bedrooms, usd,
    });
  }
  if (!placed.length) return null;
  placed.sort((a, b) => a.d - b.d);

  // The district most nearby listings are in names the page the button opens.
  const votes = new Map<string, number>();
  for (const p of placed.slice(0, 15)) votes.set(p.district, (votes.get(p.district) ?? 0) + 1);
  const district = [...votes].sort((a, b) => b[1] - a[1])[0][0];
  const link = `https://danangmls.com${facetUrl('rent', 'en', { kind: 'district', value: district })}`;
  const label = `Homes for rent in ${district}`;

  let rows: [string, string][] = [], radius = RADII[0];
  for (radius of RADII) {
    const near = placed.filter(p => p.d <= radius);
    rows = GROUPS.flatMap(([name, type, beds]): [string, string][] => {
      const v = near.filter(p => p.type === type && p.beds === beds).map(p => p.usd).sort((a, b) => a - b);
      return v.length < MIN_GROUP ? [] : [[name, `$${round(v[v.length >> 1]).toLocaleString('en-US')}`]];
    });
    if (rows.length >= 3) break;
  }
  return {
    title: 'Typical rent per month nearby', rows, link, label,
    note: `Middle asking price of current rentals within about ${(radius / 1000).toFixed(1)} km.`,
  };
}
