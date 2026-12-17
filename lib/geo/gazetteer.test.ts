import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streetArea, summarizeSamples, coastDistanceM } from './gazetteer';

const rep = (k: string, n: number) => Array<string>(n).fill(k);
const PM = 'Son Tra|phuoc my', AHB = 'Son Tra|an hai bac', TT = 'Hai Chau|thach thang';

test('summarizeSamples returns the ward when one ward dominates', () => {
  assert.deepEqual(summarizeSamples([...rep(PM, 9), AHB]), { district: 'Son Tra', ward: PM, touches: ['Son Tra'], unlocated: 0 });
});

test('summarizeSamples falls back to the district when wards split', () => {
  assert.deepEqual(summarizeSamples([...rep(PM, 5), ...rep(AHB, 5)]), { district: 'Son Tra', ward: null, touches: ['Son Tra'], unlocated: 0 });
});

test('summarizeSamples is null when the name spans districts', () => {
  assert.equal(summarizeSamples([...rep(PM, 5), ...rep(TT, 5)]), null);
});

test('summarizeSamples needs enough samples and ignores nulls', () => {
  assert.equal(summarizeSamples([PM]), null);
  assert.equal(summarizeSamples([null, null, PM]), null);
  assert.deepEqual(summarizeSamples([null, PM, PM]), { district: 'Son Tra', ward: PM, touches: ['Son Tra'], unlocated: 0.33 });
});

test('summarizeSamples lists every district holding >= 5% of the samples', () => {
  const a = summarizeSamples([...rep(PM, 90), ...rep(TT, 6)], 0.85);
  assert.deepEqual(a, { district: 'Son Tra', ward: PM, touches: ['Son Tra', 'Hai Chau'], unlocated: 0 });
  assert.deepEqual(summarizeSamples([...rep(PM, 96), ...rep(TT, 4)])?.touches, ['Son Tra']);
});

test('Dien Bien Phu: Thanh Khe, with much of the street outside every ward', () => {
  const a = streetArea('dien bien phu');
  assert.ok(a?.touches.includes('Thanh Khe'));
  assert.ok((a?.unlocated ?? 0) >= 0.10, String(a?.unlocated));
});

test('summarizeSamples records the share of samples outside every ward', () => {
  assert.equal(summarizeSamples([...rep(PM, 6), null, null, null, null])?.unlocated, 0.4);
});

test('streetArea knows My Khe 1 and rejects unknown streets', () => {
  const a = streetArea('my khe 1');
  assert.equal(a?.district, 'Son Tra');
  assert.equal(a?.ward, 'Son Tra|phuoc my');
  assert.equal(streetArea('no such street'), null);
});

test('coastDistanceM is small on the beach and large downtown', () => {
  assert.ok(coastDistanceM([16.0636, 108.2470]) < 300);
  assert.ok(coastDistanceM([16.0678, 108.2208]) > 1500);
});
