import { test } from 'node:test';
import assert from 'node:assert/strict';
import { sameHome } from './map3dHomes';

const homes = { 'a-1': { villa: 'v1' }, 'x-9': { villa: 'v2' }, 'b-2': { villa: 'v1' }, 'c-3': { villa: 'v1' } };

test('every listing of one home resolves to the same first slug', () => {
  for (const s of ['a-1', 'b-2', 'c-3']) assert.deepEqual(sameHome(homes, s), ['a-1', 'b-2', 'c-3']);
});
test('other homes and ordinary listings stay on their own', () => {
  assert.deepEqual(sameHome(homes, 'x-9'), ['x-9']);
  assert.deepEqual(sameHome(homes, 'plain'), ['plain']);
  assert.deepEqual(sameHome(homes, 'constructor'), ['constructor']);
});
