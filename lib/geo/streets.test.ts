import { test } from 'node:test';
import assert from 'node:assert/strict';
import { extractStreet, extractStreets, isNearMention, normalizeName } from './streets';

test('english "X Street"', () => {
  assert.deepEqual(extractStreet('Beautiful house on Nguyen Van Thoai Street, near beach'),
    { name: 'Nguyen Van Thoai', key: 'nguyen van thoai' });
});
test('leading stop words are stripped', () => {
  assert.deepEqual(extractStreet('Located Near Tran Cao Van St. in Thanh Khe'),
    { name: 'Tran Cao Van', key: 'tran cao van' });
});
test('numbered streets keep their number', () => {
  assert.deepEqual(extractStreet('Apartment at An Thuong 2 Street'),
    { name: 'An Thuong 2', key: 'an thuong 2' });
});
test('vietnamese "đường X"', () => {
  assert.deepEqual(extractStreet('Nhà mặt tiền đường Lê Duẩn giá tốt'),
    { name: 'Lê Duẩn', key: 'le duan' });
});
test('a street whose name starts with Duong is not mistaken for the prefix', () => {
  assert.equal(extractStreet('Near Duong Thi Xuan Quy Street')?.key, 'duong thi xuan quy');
});
test('junk is rejected', () => {
  assert.equal(extractStreet('Main Street vibes'), null);
  assert.equal(extractStreet('Price Street'), null);
  assert.equal(extractStreet('Quiet alley close to the beach'), null);
});
test('normalizeName folds diacritics and đ', () => {
  assert.equal(normalizeName('  Đống  Đa '), 'dong da');
});

test('lowercase "street" / "st" / "road" suffix still counts', () => {
  assert.deepEqual(extractStreet('House on Nguyen Van Thoai street, near beach'),
    { name: 'Nguyen Van Thoai', key: 'nguyen van thoai' });
  assert.equal(extractStreet('Near Tran Cao Van st in Thanh Khe')?.key, 'tran cao van');
  assert.equal(extractStreet('Located on Le Duan road')?.key, 'le duan');
  assert.equal(extractStreet('Quiet main street vibes'), null);
});

test('extractStreets returns every mention in position order', () => {
  const t = 'Apartment on My Khe 1 Street, near Ho Nghinh Street';
  const s = extractStreets(t);
  assert.deepEqual(s.map(x => x.key), ['my khe 1', 'ho nghinh']);
  assert.ok(s[0].index < s[1].index);
  assert.equal(t.slice(s[1].index, s[1].index + 9), 'Ho Nghinh');
});

test('extractStreets keeps trailing digits and reads Vietnamese', () => {
  assert.equal(extractStreets('on My Khe 10 Street')[0].key, 'my khe 10');
  assert.equal(extractStreets('on My Khe 1 Street')[0].key, 'my khe 1');
  assert.equal(extractStreets('Căn hộ đường Mỹ Khê 1, Sơn Trà')[0].key, 'my khe 1');
});

test('isNearMention looks at the 40 chars before the index', () => {
  assert.equal(isNearMention('House near Ho Nghinh Street', 'House near '.length), true);
  assert.equal(isNearMention('House on Ho Nghinh Street', 'House on '.length), false);
  assert.equal(isNearMention('500m from Vo Nguyen Giap Street', 9), true);
});

test('isNearMention accepts "min" distance phrases', () => {
  assert.equal(isNearMention('5 min to the beach', '5 min to the '.length), true);
  assert.equal(isNearMention('10 mins from Han Market', '10 mins from '.length), true);
});

test('"access to", "parallel to", "drive to" phrases mean nearby', () => {
  for (const [t, name] of [
    ['Apartment with easy access to Vo Van Kiet Street', 'Vo'],
    ['Villa parallel to Nguyen Sinh Sac Street', 'Nguyen'],
    ['Alley that connects to Nguyen Khac Vien Street', 'Nguyen'],
    ['Only 5 minutes drive to An Thuong 4 Street', 'An'],
  ] as const) {
    assert.equal(isNearMention(t, t.indexOf(name, t.indexOf('to ') > 0 ? 8 : 0)), true, t);
  }
});
test('"within" is near only when a distance follows', () => {
  const a = 'Apartment located within Sam Towers';
  assert.equal(isNearMention(a, a.indexOf('Sam')), false);
  const b = 'within 500m of Vo Nguyen Giap Street';
  assert.equal(isNearMention(b, b.indexOf('Vo')), true);
});
test('near/view words need a leading word boundary', () => {
  const t = 'a quick review Monarchy apartment';
  assert.equal(isNearMention(t, t.indexOf('Monarchy')), false);
});
