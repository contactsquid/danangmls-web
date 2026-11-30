import { test } from 'node:test';
import assert from 'node:assert/strict';
import { shortPrice } from './shortPrice';

// Pins are in dong in every language, like the LotusMLS app (lib/appPrice.ts).
test('english, korean and russian use M / B', () => {
  for (const lang of ['en', 'ko', 'ru'] as const) {
    assert.equal(shortPrice('$650/month', lang), '17 M');
    assert.equal(shortPrice('$262,000', lang), '6.9 B');
  }
  assert.equal(shortPrice('$500-$550/month', 'en'), '13 M');   // a range pins at its low end
});
test('vietnamese uses tr / tỷ with a decimal comma', () => {
  assert.equal(shortPrice('$650/month', 'vi'), '17 tr');
  assert.equal(shortPrice('$262,000', 'vi'), '6,9 tỷ');
});
test('no number → null', () => {
  assert.equal(shortPrice('', 'en'), null);
  assert.equal(shortPrice('(Price not specified or is negotiable)', 'en'), null);
});
