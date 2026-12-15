import { test } from 'node:test';
import assert from 'node:assert/strict';
import { RENT_TYPES, SALE_TYPES, canonicalType, bedroomOptions, bathroomOptions, bedroomsDisplay, bedroomsDetail } from './propertyTypes';
import { translations, type Lang } from './translations';

test('one list of types for search and the add form', () => {
  assert.deepEqual([...RENT_TYPES], ['Apartment', 'Commercial', 'House', 'Villa']);
  assert.deepEqual([...SALE_TYPES], ['Apartment', 'Commercial', 'House', 'Land', 'Villa']);
});
test('scraped types map onto them (Blake, 2026-09-28)', () => {
  assert.equal(canonicalType('Townhouse', true), 'House');
  assert.equal(canonicalType('Shophouse', true), 'House');
  assert.equal(canonicalType('Hotel', true), 'Commercial');
  assert.equal(canonicalType('Hotel Building (Villa/House)', true), 'Commercial');
  assert.equal(canonicalType('Office', true), 'Commercial');
  assert.equal(canonicalType('Retail', false), 'Commercial');
  assert.equal(canonicalType('Studio', false), 'Apartment');
  assert.equal(canonicalType('Land', true), 'Land');
  assert.equal(canonicalType('Land', false), 'Commercial');    // renting land is commercial
  for (const t of ['Apartment', 'House', 'Villa', 'Commercial']) assert.equal(canonicalType(t, false), t);
  assert.equal(canonicalType('house', true), 'House');
});
test('bedroom choices depend on the type', () => {
  assert.equal(bedroomOptions('Apartment')[0], '0');               // Studio
  assert.equal(bedroomOptions('House')[0], '1');                   // no studio houses
  assert.equal(bedroomOptions('Villa')[0], '1');
  assert.equal(bedroomOptions('Commercial')[0], '0');              // 0 BR is normal
  assert.deepEqual(bedroomOptions('Land'), []);
  assert.equal(bedroomOptions('Apartment').at(-1), '10+');
  assert.equal(bathroomOptions('House')[0], '1');
  assert.equal(bathroomOptions('Commercial')[0], '0');
  assert.deepEqual(bathroomOptions('Land'), []);
});
test('what a listing card shows', () => {
  assert.deepEqual(bedroomsDisplay('Apartment', '0'), { studio: true });
  assert.deepEqual(bedroomsDisplay('Apartment', '2'), { count: '2' });
  assert.deepEqual(bedroomsDisplay('Commercial', '0'), { count: '0' });
  assert.equal(bedroomsDisplay('Land', '0'), null);
  assert.equal(bedroomsDisplay('Land', '3'), null);
  assert.equal(bedroomsDisplay('House', '0'), null);                // unknown, not a studio house
  assert.equal(bedroomsDisplay('Villa', ''), null);
  assert.deepEqual(bedroomsDisplay('House', '4'), { count: '4' });
});

test('listing-page Bedrooms tile: a studio reads as the studio label, never "0 Bedrooms" / "0间卧室"', () => {
  const tile = (type: string, beds: string, lang: Lang) => bedroomsDetail(type, beds, translations[lang], lang);
  assert.equal(tile('Apartment', '0', 'en'), 'Studio');
  assert.equal(tile('Apartment', '0', 'vi'), 'Studio');
  assert.equal(tile('Apartment', '0', 'ko'), '원룸');
  assert.equal(tile('Apartment', '0', 'ru'), 'Студия');
  assert.equal(tile('Apartment', '0', 'zh'), '开间');
  assert.equal(tile('Apartment', '2', 'en'), '2 Bedrooms');
  assert.equal(tile('Apartment', '2', 'zh'), '2间卧室');
  assert.equal(tile('House', '0', 'en'), null);                      // unknown count: no tile
  assert.equal(tile('Land', '3', 'zh'), null);
  assert.equal(tile('Commercial', '0', 'zh'), null);                 // no "0间卧室"
  assert.equal(tile('Commercial', '0', 'en'), '0 Bedrooms');         // same as the "0 BR" chip
  assert.equal(tile('House', '10+', 'zh'), '10+');                   // non-numeric kept as-is
});
