import { test } from 'node:test';
import assert from 'node:assert/strict';
import { streetArea, summarizeSamples, coastDistanceM } from './gazetteer';

const rep = (k: string, n: number) => Array<string>(n).fill(k);
const PM = 'Son Tra|phuoc my', AHB = 'Son Tra|an hai bac', TT = 'Hai Chau|thach thang';

test('summarizeSamples returns the ward when one ward dominates', () => {
  assert.deepEqual(summarizeSamples([...rep(PM, 9), AHB]), { district: 'Son Tra', ward: PM });
});

test('summarizeSamples falls back to the district when wards split', () => {
  assert.deepEqual(summarizeSamples([...rep(PM, 5), ...rep(AHB, 5)]), { district: 'Son Tra', ward: null });
});

test('summarizeSamples is null when the name spans districts', () => {
  assert.equal(summarizeSamples([...rep(PM, 5), ...rep(TT, 5)]), null);
});

test('summarizeSamples needs enough samples and ignores nulls', () => {
  assert.equal(summarizeSamples([PM]), null);
  assert.equal(summarizeSamples([null, null, PM]), null);
  assert.deepEqual(summarizeSamples([null, PM, PM]), { district: 'Son Tra', ward: PM });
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
