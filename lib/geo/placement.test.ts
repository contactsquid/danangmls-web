import { test } from 'node:test';
import assert from 'node:assert/strict';
import { placeListing, beachDistanceM, PRECISION, type GeoCoords } from './placement';
import { coastDistanceM } from './gazetteer';
import { distanceM, pointInGeometry } from './geometry';
import { DISTRICT_BOUNDARIES } from '../districtBoundaries';
import { inWater, pointAllowed, wardAt } from './areas';

const coords: GeoCoords = {
  buildings: { 'Hiyori Garden Tower': [16.0694, 108.2345], 'Hyatt Regency': [16.01259, 108.26377] },
  wards:     { 'Son Tra|an hai bac': [16.0745, 108.2320] },
  streets:   {
    'Son Tra|ho nghinh':  [16.0680, 108.2450],
    // Deliberately outside Son Tra: must be rejected at placement time.
    'Son Tra|bach dang':  [16.0300, 108.1500],
  },
  misses: [],
};
const base = { slug: 'x-1', district: 'Son Tra', neighborhood: '', title: 'Nice flat', text: '' };

test('no district → not mapped', () => {
  assert.equal(placeListing({ ...base, district: '' }, coords), null);
  assert.equal(placeListing({ ...base, district: 'Not Provided' }, coords), null);
  assert.equal(placeListing({ ...base, district: 'Atlantis' }, coords), null);
});
test('building wins', () => {
  const p = placeListing({ ...base, text: 'Studio in Hiyori, Ho Nghinh Street' }, coords)!;
  assert.equal(p.geo[2], PRECISION.building);
  assert.equal(p.geoLabel, 'Hiyori Garden Tower');
  assert.ok(distanceM([p.geo[0], p.geo[1]], [16.06126, 108.23562]) <= 31);   // hand-pinned (Blake's address) beats the fixture
});
test('street next', () => {
  const p = placeListing({ ...base, text: 'House on Ho Nghinh Street' }, coords)!;
  assert.equal(p.geo[2], PRECISION.street);
  assert.equal(p.geoLabel, 'Ho Nghinh');
});
test('a street coordinate outside the district falls through', () => {
  const p = placeListing({ ...base, text: 'House on Bach Dang Street' }, coords)!;
  assert.equal(p.geo[2], PRECISION.district);
});
test('a street known only in another district is not borrowed', () => {
  const p = placeListing({ ...base, district: 'Hai Chau', text: 'House on Ho Nghinh Street' }, coords)!;
  assert.equal(p.geo[2], PRECISION.district);
});
test('ward next', () => {
  const p = placeListing({ ...base, neighborhood: 'An Hai Bac' }, coords)!;
  assert.equal(p.geo[2], PRECISION.ward);
  assert.equal(p.geoLabel, 'An Hai Bac');
});
test('district fallback is inside the district and stable', () => {
  const a = placeListing(base, coords)!;
  assert.equal(a.geo[2], PRECISION.district);
  assert.equal(a.geoLabel, '');
  assert.ok(pointInGeometry([a.geo[0], a.geo[1]], DISTRICT_BOUNDARIES['Son Tra']));
  assert.deepEqual(placeListing(base, coords), a);
});

test('district fallback clusters around where listings really are, not mountains or sea', () => {
  const withAnchors: GeoCoords = { ...coords, streets: { 'Son Tra|ho nghinh': [16.0680, 108.2450] }, wards: {} };
  for (let i = 0; i < 100; i++) {
    const p = placeListing({ ...base, slug: `d-${i}` }, withAnchors)!;
    assert.equal(p.geo[2], PRECISION.district);
    assert.ok(distanceM([p.geo[0], p.geo[1]], [16.0680, 108.2450]) <= 501, `d-${i} strayed`);
    assert.ok(pointInGeometry([p.geo[0], p.geo[1]], DISTRICT_BOUNDARIES['Son Tra']));
  }
});
test('with no known streets, district points stay off the Cham Islands', () => {
  const empty: GeoCoords = { buildings: {}, wards: {}, streets: {}, misses: [] };
  for (let i = 0; i < 100; i++) {
    const p = placeListing({ ...base, district: 'Hoi An', slug: `h-${i}` }, empty)!;
    assert.notEqual(wardAt([p.geo[0], p.geo[1]]), 'Hoi An|tan hiep', `h-${i}`);
  }
});

test('"near <building>" is labelled near, not at', () => {
  const p = placeListing({ ...base, district: 'Ngu Hanh Son', text: 'Garden house near Hyatt Regency, quiet lane' }, coords)!;
  assert.equal(p.geo[2], PRECISION.nearBuilding);
  assert.equal(p.geoLabel, 'Hyatt Regency');
  assert.ok(distanceM([p.geo[0], p.geo[1]], [16.01259, 108.26377]) <= 301);
});
test('a building outside the listing\'s district is not used', () => {
  // Hyatt Regency is in Ngu Hanh Son; this listing says Son Tra.
  const p = placeListing({ ...base, text: 'Studio in Hyatt Regency' }, coords)!;
  assert.notEqual(p.geo[2], PRECISION.building);
  assert.notEqual(p.geo[2], PRECISION.nearBuilding);
});

// Blake, 2026-09-26: pins stay inside their ward and district, never on water.
test('a listing with a known ward is always placed inside that ward', () => {
  const real: GeoCoords = { buildings: {}, wards: {}, misses: [], streets: {
    // Nguyen Van Thoai runs along My An's edge; this point is in My An.
    'Ngu Hanh Son|nguyen van thoai': [16.0529, 108.2407],
  } };
  for (let i = 0; i < 60; i++) {
    const p = placeListing({ slug: `m-${i}`, district: 'Ngu Hanh Son', neighborhood: 'My An', title: '', text: i % 2 ? 'House on Nguyen Van Thoai Street' : '' }, real)!;
    assert.equal(wardAt([p.geo[0], p.geo[1]]), 'Ngu Hanh Son|my an', `m-${i}`);
    assert.equal(p.geoArea, 'Ngu Hanh Son|my an');
  }
});
test('a street point outside the listing\'s ward is not used; the pin goes in the ward', () => {
  const real: GeoCoords = { buildings: {}, wards: {}, misses: [], streets: { 'Ngu Hanh Son|nguyen van thoai': [16.0529, 108.2407] } };
  const p = placeListing({ slug: 'k-1', district: 'Ngu Hanh Son', neighborhood: 'Khue My', title: '', text: 'House on Nguyen Van Thoai Street' }, real)!;
  assert.equal(p.geo[2], PRECISION.ward);
  assert.equal(wardAt([p.geo[0], p.geo[1]]), 'Ngu Hanh Son|khue my');
});
test('no pin is ever on water or outside its district', () => {
  const riverside: GeoCoords = { buildings: {}, wards: {}, misses: [], streets: {
    'Son Tra|tran hung dao': [16.0650, 108.2300],   // runs along the Han River
    'Hai Chau|bach dang': [16.0700, 108.2245],      // the Hai Chau riverbank
  } };
  for (let i = 0; i < 150; i++) {
    for (const [district, text] of [['Son Tra', 'On Tran Hung Dao Street'], ['Hai Chau', 'On Bach Dang Street'], ['Ngu Hanh Son', '']]) {
      const p = placeListing({ slug: `w-${district}-${i}`, district, neighborhood: '', title: '', text }, riverside)!;
      const at: [number, number] = [p.geo[0], p.geo[1]];
      assert.equal(inWater(at), false, `${district} #${i} on water`);
      assert.ok(pointAllowed(at, district), `${district} #${i} outside district`);
    }
  }
});

// Blake, 2026-09-26: "Fusion" / "Fusion Resort" → Fusion Resort & Villas, Trường Sa.
test('Fusion listings are pinned at Fusion Resort & Villas on Truong Sa', () => {
  const empty: GeoCoords = { buildings: {}, wards: {}, streets: {}, misses: [] };
  for (const [title, text] of [['Luxury Pool Villa at Fusion Resort Da Nang', ''], ['Spacious 4-Bedroom Villa', 'Located in Fusion Villa Danang']]) {
    const p = placeListing({ slug: title, district: 'Ngu Hanh Son', neighborhood: '', title, text }, empty)!;
    assert.equal(p.geo[2], PRECISION.building);
    assert.equal(p.geoLabel, 'Fusion Resort & Villas');
    assert.ok(distanceM([p.geo[0], p.geo[1]], [15.97242, 108.28229]) <= 151);
  }
});
test('Fusion Suites (a different hotel, in Son Tra) is not the resort', () => {
  const empty: GeoCoords = { buildings: {}, wards: {}, streets: {}, misses: [] };
  const p = placeListing({ slug: 'fs', district: 'Son Tra', neighborhood: '', title: 'Studio near Fusion Suites', text: '' }, empty)!;
  assert.notEqual(p.geoLabel, 'Fusion Resort & Villas');
});

// Blake, 2026-09-26: common complexes and landmarks, by verified address.
test('complexes pin at their address', () => {
  const empty: GeoCoords = { buildings: {}, wards: {}, streets: {}, misses: [] };
  const cases: [string, string, string, [number, number], number][] = [
    ['Ngu Hanh Son', 'Villa at Premier Village Resort', 'Premier Village', [16.04362, 108.24966], 151],
    ['Son Tra', '2BR Monarchy apartment, river view', 'Monarchy', [16.05484, 108.23297], 41],
    ['Son Tra', 'House in Euro Village', 'Euro Village', [16.05432, 108.23111], 201],
    ['Hai Chau', 'Luxury 2BR at SAM Towers with river view', 'Sam Towers', [16.08645, 108.22175], 41],
    ['Ngu Hanh Son', 'Sun Cosmo Residence 1BR', 'Panoma', [16.05106, 108.23614], 61],
    ['Hai Chau', 'Elysia Complex City apartment', 'Elysia', [16.03266, 108.23167], 81],
    ['Ngu Hanh Son', 'Pool villa in One River', 'One River', [15.99095, 108.26142], 401],
    ['Hai Chau', 'Vista Residence 2BR', 'Vista Residence', [16.03295, 108.22207], 41],
  ];
  for (const [district, title, label, at, within] of cases) {
    const p = placeListing({ slug: title, district, neighborhood: '', title, text: '' }, empty)!;
    assert.equal(p.geoLabel, label, title);
    assert.equal(p.geo[2], PRECISION.building, title);
    assert.ok(distanceM([p.geo[0], p.geo[1]], at) <= within, title);
  }
});
test('parks, malls and resorts are always "near" — nobody lives in Asia Park', () => {
  const empty: GeoCoords = { buildings: {}, wards: {}, streets: {}, misses: [] };
  const p = placeListing({ slug: 'ap', district: 'Hai Chau', neighborhood: '', title: 'Apartment by Asia Park', text: '' }, empty)!;
  assert.equal(p.geo[2], PRECISION.nearBuilding);
  assert.equal(p.geoLabel, 'Asia Park');
});

test('"sea vista" is not Vista Residence', () => {
  const empty: GeoCoords = { buildings: {}, wards: {}, streets: {}, misses: [] };
  const p = placeListing({ slug: 'sv', district: 'Hai Chau', neighborhood: '', title: 'Apartment with a sea vista', text: '' }, empty)!;
  assert.notEqual(p.geoLabel, 'Vista Residence');
});

test('Euro Village 2 (Hoa Xuan) is not the original Euro Village (Son Tra)', () => {
  const empty: GeoCoords = { buildings: {}, wards: {}, streets: {}, misses: [] };
  const at = (district: string, title: string) => placeListing({ slug: title, district, neighborhood: '', title, text: '' }, empty)!;
  const ev2 = at('Cam Le', 'Villa in Euro Village 2');
  assert.equal(ev2.geoLabel, 'Euro Village 2');
  assert.ok(distanceM([ev2.geo[0], ev2.geo[1]], [16.02394, 108.22569]) <= 201);
  // A Cam Le listing that just says "Euro Village" means the one in its district.
  assert.equal(at('Cam Le', '3-Bedroom Villa Near Euro Village in Hoa Xuan').geoLabel, 'Euro Village 2');
  // Plain "Euro Village" in Son Tra is still the original…
  assert.equal(at('Son Tra', 'Villa with 4 Bedrooms in Euro Village').geoLabel, 'Euro Village');
  // …but "Euro Village 2" never lands on the original.
  assert.notEqual(at('Son Tra', 'Luxury Villa Near Euro Village 2').geoLabel, 'Euro Village');
});

test("the poster's own map link pins the listing exactly, even across a district line", () => {
  const p = placeListing({ ...base, district: 'Hai Chau', mapPoint: [16.059041, 108.210305] }, coords);   // that point is in Thanh Khe
  assert.deepEqual(p?.geo, [16.05904, 108.21031, PRECISION.building]);
  assert.equal(p?.geoLabel, '');
});

test('a map link that is off the map (other city, sea) is ignored', () => {
  const hanoi = placeListing({ ...base, mapPoint: [21.0285, 105.8542] }, coords);
  assert.notDeepEqual(hanoi?.geo?.slice(0, 2), [21.0285, 105.8542]);
  const sea = placeListing({ ...base, mapPoint: [16.05, 108.45] }, coords);
  assert.notDeepEqual(sea?.geo?.slice(0, 2), [16.05, 108.45]);
});

test('beachDistanceM parses English and Vietnamese distance clues', () => {
  assert.equal(beachDistanceM('Located just 500 meters from My Khe Beach'), 500);
  assert.equal(beachDistanceM('5 minutes walk to the beach'), 400);
  assert.equal(beachDistanceM('cách biển 300m'), 300);
  assert.equal(beachDistanceM('10 phút đi bộ ra biển'), 800);
  assert.equal(beachDistanceM('2km to the airport'), null);
  assert.equal(beachDistanceM('10 km from the beach'), null);   // farther than 2 km = not near the beach
  assert.equal(beachDistanceM('1,500 m from the beach'), 1500);
  assert.equal(beachDistanceM('2.500 m from the beach'), null);
  assert.equal(beachDistanceM('1.5 km from the beach'), 1500);
  assert.equal(beachDistanceM('Walk 5 minutes to the beach'), 400);
  assert.equal(beachDistanceM('10 minutes walking distance to the beach'), 800);
  assert.equal(beachDistanceM('200m from My Khe'), 200);
  assert.equal(beachDistanceM('300 m to the sea.'), 300);
});
test('beachDistanceM ignores places that only start with a beach word', () => {
  for (const t of ['500m from the beach road', '500m from beachfront cafes', '300m to seafood street',
    '300m from the sea view hotel', '200m from My An market', '300m from Pham Van Dong street', '200m from My Khe beach road'])
    assert.equal(beachDistanceM(t), null, t);
});

const beachCase = { slug: 'coast-1', district: 'Son Tra', neighborhood: 'Phuoc My', title: 'Flat', text: '500 meters from My Khe Beach' };
test('"500 m from the beach" keeps a ward-level pin within 500 m of the coast', () => {
  for (const slug of ['coast-1', 'coast-2', 'coast-3', 'coast-4']) {
    const p = placeListing({ ...beachCase, slug })!;
    assert.equal(p.geo[2], PRECISION.ward);
    assert.ok(coastDistanceM([p.geo[0], p.geo[1]]) <= 500, `${slug}: ${coastDistanceM([p.geo[0], p.geo[1]])}`);
    assert.ok(pointAllowed([p.geo[0], p.geo[1]], 'Son Tra', 'Son Tra|phuoc my'));
  }
});
test('an inland ward drops the coast rule instead of failing', () => {
  const p = placeListing({ slug: 'coast-5', district: 'Hai Chau', neighborhood: 'Thach Thang', title: 'Flat', text: '200m from the beach' })!;
  assert.ok(p);
  assert.equal(p.geo[2], PRECISION.ward);
  assert.ok(pointAllowed([p.geo[0], p.geo[1]], 'Hai Chau', 'Hai Chau|thach thang'));
  assert.ok(coastDistanceM([p.geo[0], p.geo[1]]) > 200);   // the 200 m clue was considered and dropped
  const noClue = placeListing({ slug: 'coast-5', district: 'Hai Chau', neighborhood: 'Thach Thang', title: 'Flat', text: '' })!;
  assert.deepEqual(p.geo, noClue.geo);
});
test('GEO_LADDER=off ignores the beach clue', () => {
  const prev = process.env.GEO_LADDER;
  try {
    process.env.GEO_LADDER = 'off';
    const off = placeListing(beachCase)!;
    const noClue = placeListing({ ...beachCase, text: '' })!;
    assert.deepEqual(off.geo, noClue.geo);
  } finally { if (prev === undefined) delete process.env.GEO_LADDER; else process.env.GEO_LADDER = prev; }
});

test('confirmed building beats a far agent pin', () => {
  const t = { ...base, title: 'Studio', text: 'Studio at Sun Ponte with Dragon Bridge view', mapPoint: [16.04522, 108.22225] as [number, number] };
  const p = placeListing(t, coords)!;
  assert.equal(p.geo[2], PRECISION.building);
  assert.ok(distanceM([p.geo[0], p.geo[1]], [16.05817, 108.23076]) <= 60);
});
test('a pin inside a compound landmark is kept', () => {
  const pin = offsetFrom([16.04362, 108.24966], 50);
  const p = placeListing({ ...base, text: 'Villa in Premier Village', mapPoint: pin }, coords)!;
  assert.deepEqual([p.geo[0], p.geo[1]], [Math.round(pin[0] * 1e5) / 1e5, Math.round(pin[1] * 1e5) / 1e5]);
});
function offsetFrom([lat, lng]: [number, number], m: number): [number, number] { return [lat, lng + m / 111320 / Math.cos(lat * Math.PI / 180)]; }
test('Vinhomes Hai Van Bay pins are always on land in a ward', () => {
  for (let i = 0; i < 30; i++) {
    const p = placeListing({ ...base, slug: `vhvb-${i}`, district: 'Lien Chieu', text: 'Vinhomes Hai Van Bay villa' }, coords)!;
    const pt: [number, number] = [p.geo[0], p.geo[1]];
    assert.ok(wardAt(pt), `slug ${i}`); assert.ok(!inWater(pt), `slug ${i}`);
  }
});
test('GEO_LADDER=off keeps the agent pin over a confirmed building', () => {
  const prev = process.env.GEO_LADDER;
  try {
    process.env.GEO_LADDER = 'off';
    const p = placeListing({ ...base, text: 'Studio at Sun Ponte', mapPoint: [16.04522, 108.22225] }, coords)!;
    assert.deepEqual([p.geo[0], p.geo[1]], [16.04522, 108.22225]);
  } finally { if (prev === undefined) delete process.env.GEO_LADDER; else process.env.GEO_LADDER = prev; }
});

test('a "view of" / "near" mention of a confirmed building never moves the pin out of the listing district', () => {
  const a = placeListing({ ...base, district: 'Son Tra', text: 'Apartment in Son Tra with views of Hai Van Bay' }, coords);
  assert.ok(a && pointAllowed([a.geo[0], a.geo[1]], 'Son Tra'));
  assert.notEqual(a!.geoArea, 'Lien Chieu|hoa hiep bac');
  const b = placeListing({ ...base, district: 'Hai Chau', text: 'House near Sun Symphony' }, coords);
  assert.ok(b && pointAllowed([b.geo[0], b.geo[1]], 'Hai Chau'));
});
test('GEO_LADDER=off ignores the confirmed-building landmarks entirely', () => {
  const prev = process.env.GEO_LADDER;
  try {
    process.env.GEO_LADDER = 'off';
    const p = placeListing({ ...base, district: 'Ngu Hanh Son', text: 'Apartment in Masteri' }, coords)!;
    assert.notEqual(p.geoLabel, 'Masteri Rivera');
    assert.notEqual(p.geoArea, 'Hai Chau|hoa cuong nam');
    assert.ok(pointAllowed([p.geo[0], p.geo[1]], 'Ngu Hanh Son'));
  } finally { if (prev === undefined) delete process.env.GEO_LADDER; else process.env.GEO_LADDER = prev; }
});

test('Ngoc Duong Riverside pins sit at the project in Dien Ban, off the ward map, never in water', () => {
  for (let i = 0; i < 20; i++) {
    const p = placeListing({ ...base, slug: `ndr-${i}`, district: 'Ngu Hanh Son', title: 'Prime Riverside Land Plot for Sale in Ngoc Duong' }, coords)!;
    const pt: [number, number] = [p.geo[0], p.geo[1]];
    assert.ok(distanceM(pt, [15.95339, 108.28748]) <= 320, `slug ${i}`); assert.ok(!inWater(pt), `slug ${i}`);
    assert.equal(p.geo[2], PRECISION.building); assert.equal(p.geoLabel, 'Ngoc Duong Riverside');
  }
});
