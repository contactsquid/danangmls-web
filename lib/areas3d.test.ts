import test from 'node:test';
import assert from 'node:assert/strict';
import { area3dAt, area3dForDistrict } from './areas3d';

test('pins map to the built area they fall in', () => {
  assert.equal(area3dAt([16.01391, 108.22684, 2]), 'hoa-xuan');
  assert.equal(area3dAt([16.0625, 108.2450, 1]), 'my-khe');
  assert.equal(area3dAt([16.07, 108.15, 3]), null);
  assert.equal(area3dAt(undefined), null);
});

test('district filter picks its area, else My Khe', () => {
  assert.equal(area3dForDistrict('Cam Le'), 'hoa-xuan');
  assert.equal(area3dForDistrict('Son Tra'), 'my-khe');
  assert.equal(area3dForDistrict(''), 'my-khe');
});
