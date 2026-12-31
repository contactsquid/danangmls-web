import { test } from 'node:test';
import assert from 'node:assert/strict';
import { houseAndStreet, sameAddress } from './addressSearch';

const A = '28 Nguyen Quang Dieu, Hoa Xuan, Cam Le, Da Nang';
test('finds a property by its full house number and street', () => {
  for (const q of ['28 Nguyen Quang Dieu', '28 nguyễn quang diêu', '28 Đường Nguyễn Quang Diêu, Đà Nẵng', 'số 28 Nguyen Quang Dieu street', ' 28  NGUYEN QUANG DIEU , Cam Le']) assert.equal(sameAddress(q, A), true, q);
});
test('never matches part of an address', () => {
  for (const q of ['', '28', '2 Nguyen Quang Dieu', '28 Nguyen', '28 Nguyen Quang', 'Nguyen Quang Dieu', '28 N', '%', '28 %', '128 Nguyen Quang Dieu', '28/1 Nguyen Quang Dieu']) assert.equal(sameAddress(q, A), false, q);
});
test('keeps alley numbers and letters', () => {
  assert.equal(houseAndStreet('K12/5A Núi Thành'), 'k12/5a nui thanh');
  assert.equal(sameAddress('12b Tran Phu', '12B Trần Phú, Hải Châu'), true);
  assert.equal(sameAddress('12 Tran Phu', '12B Trần Phú, Hải Châu'), false);
});
