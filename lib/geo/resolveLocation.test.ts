import { test } from 'node:test';
import assert from 'node:assert/strict';
import { resolveLocation, geoLadderOn } from './resolveLocation';
import { streetArea } from './gazetteer';

const MK1 = streetArea('my khe 1')!;
const MK1_WARD = 'Phuoc My';

test('street clue beats the AI district (the 1sjatf post)', () => {
  const r = resolveLocation({
    title: 'Modern Penthouse with Large Balcony Near My Khe Beach',
    text: 'This brand-new penthouse apartment on My Khe 1 Street offers 55 sqm ... Located just 500 meters from My Khe Beach',
    district: 'Ngu Hanh Son',
  });
  assert.equal(MK1.district, 'Son Tra');
  assert.deepEqual(r, { district: 'Son Tra', neighborhood: MK1_WARD, clue: 'street' });
});

test('a street that is only "near" is ignored', () => {
  const r = resolveLocation({ title: 'House', text: 'House near My Khe 1 Street, in Khue My', district: 'Ngu Hanh Son' });
  assert.deepEqual(r, { district: 'Ngu Hanh Son', neighborhood: 'Khue My', clue: 'ward' });
});

test('Vietnamese-only street mention', () => {
  const r = resolveLocation({ title: 'Cho thue', text: 'Căn hộ đường Mỹ Khê 1', district: 'Hai Chau' });
  assert.equal(r.district, 'Son Tra');
});

test('Not Provided district is fixed by a street', () => {
  const r = resolveLocation({ title: 'Penthouse', text: 'Penthouse on My Khe 1 Street', district: 'Not Provided' });
  assert.equal(r.district, 'Son Tra');
});

test('building beats street', () => {
  const r = resolveLocation({ title: 'Flat', text: 'Apartment in Newtown Diamond on Hoang Sa Street', district: 'Son Tra' });
  assert.equal(r.district, 'Ngu Hanh Son');
  assert.equal(r.clue, 'building');
});

test('map pin beats everything', () => {
  const r = resolveLocation({ title: 'Flat', text: 'on My Khe 1 Street', district: 'Hai Chau', mapPoint: [15.98031, 108.27581] });
  assert.equal(r.district, 'Ngu Hanh Son');
  assert.equal(r.clue, 'pin');
});

test('nothing usable falls back to the AI district', () => {
  assert.deepEqual(resolveLocation({ title: 'Flat', text: 'Nice apartment', district: 'Hai Chau' }),
    { district: 'Hai Chau', neighborhood: '', clue: 'ai' });
});

test('a ward mentioned outside the decided district is ignored', () => {
  const r = resolveLocation({ title: 'Flat', text: 'on My Khe 1 Street, 5 minutes to My An', district: 'Ngu Hanh Son' });
  assert.equal(r.district, 'Son Tra');
  assert.notEqual(r.neighborhood, 'My An');
});

test('geoLadderOn follows GEO_LADDER', () => {
  const old = process.env.GEO_LADDER;
  try {
    process.env.GEO_LADDER = 'off'; assert.equal(geoLadderOn(), false);
    delete process.env.GEO_LADDER; assert.equal(geoLadderOn(), true);
  } finally {
    if (old === undefined) delete process.env.GEO_LADDER; else process.env.GEO_LADDER = old;
  }
});

for (const text of ['Garden house near Hyatt Regency', 'Villa with a view of the Hyatt Regency', 'Apartment with river view toward the Song Han bridge']) {
  test(`loose building mention does not override the district: ${text}`, () => {
    const r = resolveLocation({ title: 'Listing', text, district: 'Hai Chau' });
    assert.equal(r.district, 'Hai Chau');
    assert.notEqual(r.clue, 'building');
  });
}

test('the building named earliest wins', () => {
  const a = resolveLocation({ title: 'Flat', text: 'Newtown Diamond, and Hiyori Garden Tower', district: 'Hai Chau' });
  const b = resolveLocation({ title: 'Flat', text: 'Hiyori Garden Tower, and Newtown Diamond', district: 'Hai Chau' });
  assert.equal(a.clue, 'building');
  assert.equal(a.district, 'Ngu Hanh Son');
  assert.equal(b.clue, 'building');
  assert.equal(b.district, 'Son Tra');
});

test('a street touching the AI district does not move the listing (Dien Bien Phu)', () => {
  const r = resolveLocation({ title: 'House', text: 'House in an alley off Dien Bien Phu Street', district: 'Hai Chau' });
  assert.equal(r.district, 'Hai Chau');
});

test('a ward named in the text corroborates the AI district over a single-match street', () => {
  const r = resolveLocation({ title: 'Apartment', text: 'Apartment in the popular My An neighborhood on Duong Thi Xuan Quy Street', district: 'Ngu Hanh Son' });
  assert.equal(r.district, 'Ngu Hanh Son');
  assert.equal(r.neighborhood, 'My An');
});

test('the district named in the text corroborates the AI district (Phu Loc 20)', () => {
  const r = resolveLocation({ title: 'House', text: 'House for rent on Phu Loc 20 Street in Thanh Khe District', district: 'Thanh Khe' });
  assert.equal(r.district, 'Thanh Khe');
});

test('a Not Provided district is still overridden by the street', () => {
  const r = resolveLocation({ title: 'House', text: 'House on My Khe 1 Street', district: 'Not Provided' });
  assert.equal(r.district, 'Son Tra');
});

test('a near mention of the sheet district does not corroborate it', () => {
  const r = resolveLocation({ title: 'House', text: 'House on My Khe 1 Street, near Ngu Hanh Son', district: 'Ngu Hanh Son' });
  assert.equal(r.district, 'Son Tra');
});

test('Dien Bien Phu with no sheet district still resolves to Thanh Khe', () => {
  const r = resolveLocation({ title: 'House', text: 'House in an alley off Dien Bien Phu Street', district: 'Not Provided' });
  assert.equal(r.district, 'Thanh Khe');
});

test('"convenient access to" a street does not move the listing', () => {
  const r = resolveLocation({ title: 'House', text: 'House in Hai Chau with convenient access to An Thuong 4 Street', district: 'Hai Chau' });
  assert.equal(r.district, 'Hai Chau');
});
test('a street never pulls a Da Nang listing into Hoi An without Hoi An in the text', () => {
  const r = resolveLocation({ title: 'House', text: 'Beachfront house for sale in My Khe on Duong Thi Xuan Quy Street', district: 'Ngu Hanh Son' });
  assert.equal(r.district, 'Ngu Hanh Son');
});

test('confirmed building outranks a far agent pin and the AI district', () => {
  const r = resolveLocation({ title: 'Flat', text: 'Studio at Sun Ponte with Dragon Bridge view', district: 'Hai Chau', mapPoint: [16.04522, 108.22225] });
  assert.equal(r.district, 'Son Tra'); assert.equal(r.clue, 'building');
  const m = resolveLocation({ title: 'Flat', text: 'Apartment in Masteri, 2 bedrooms', district: 'Ngu Hanh Son' });
  assert.equal(m.district, 'Hai Chau'); assert.equal(m.neighborhood, 'Hoa Cuong Nam');
  assert.equal(resolveLocation({ title: 'Flat', text: 'Villa near Crowne Plaza', district: 'Son Tra' }).district, 'Son Tra');
  assert.equal(resolveLocation({ title: 'Flat', text: 'Townhouse in Vinhomes Hai Van Bay', district: 'Son Tra' }).district, 'Lien Chieu');
});

test('Ngoc Duong Riverside (Dien Ban, off the ward map) files under Ngu Hanh Son with no ward', () => {
  for (const district of ['Cam Le', 'Hoi An', 'Not Provided', 'Ngu Hanh Son']) {
    const r = resolveLocation({ title: 'Prime Land in Ngoc Duong Riverside for Sale', text: '', district });
    assert.equal(r.district, 'Ngu Hanh Son', district); assert.equal(r.neighborhood, ''); assert.equal(r.clue, 'building');
  }
  assert.equal(resolveLocation({ title: 'Villa', text: 'Villa in Hoi An, 10 minutes to Ngoc Duong Riverside', district: 'Hoi An' }).district, 'Hoi An');
});
