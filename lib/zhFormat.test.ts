import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mainPrice, refPrice, pinPrice } from './appPrice';
import { convertPrice, localizeType, localizeDistrict, CNY_RATE } from './price';
import { relativeTime } from './relativeTime';
import { DISTRICTS, districtCopy } from './districts';

test('zh main price in 万/亿 越南盾', () => {
  assert.equal(mainPrice('$380/month', false, 'zh'), '1000万越南盾/月');
  assert.equal(mainPrice('$500/month', false, 'zh'), '1300万越南盾/月');
  assert.equal(mainPrice('$198,000', true, 'zh'), '52亿越南盾');
  assert.equal(mainPrice('$20,000', true, 'zh'), '5.26亿越南盾');
  assert.equal(mainPrice('$1,000', true, 'zh'), '2630万越南盾');
  assert.equal(mainPrice('$380-$475/month', false, 'zh'), '1000万–1250万越南盾/月');
});
test('zh reference price in yuan', () => {
  assert.equal(CNY_RATE, 6.7);
  assert.equal(refPrice('$380/month', false, 'zh'), '≈ ¥2,550/月');
  assert.equal(refPrice('$500/month', false, 'zh'), '≈ ¥3,350/月');
  assert.equal(refPrice('$120,000', true, 'zh'), '≈ ¥80.4万');
  assert.equal(refPrice('$380-$475/month', false, 'zh'), '≈ ¥2,550–¥3,180/月');
});
test('zh convertPrice, types, districts, pins', () => {
  assert.equal(convertPrice('$380/month', 'zh'), '¥2,550/月');
  assert.equal(convertPrice('$262,000 for sale', 'zh'), '¥175.5万');
  assert.equal(localizeType('Apartment', 'zh'), '公寓');
  assert.equal(localizeType('Commercial', 'zh'), '商铺');
  assert.equal(localizeDistrict('Ngu Hanh Son', 'zh'), '五行山');
  assert.equal(localizeDistrict('hoa vang', 'zh'), '和荣');
  assert.equal(pinPrice('$500/month', 'zh'), '1300万');
});
test('zh district copy', () => {
  for (const [k, info] of Object.entries(DISTRICTS)) {
    const c = districtCopy(info, 'zh');
    assert.equal(c.name, localizeDistrict(k, 'zh'));
    assert.notEqual(c.description, info.description);
    assert.match(c.description, /[一-鿿]/);
  }
});
test('zh relative time', () => {
  const now = Date.parse('2026-12-15T12:00:00Z');
  const real = Date.now;
  Date.now = () => now;
  try {
    const ago = (ms: number) => relativeTime(new Date(now - ms).toISOString(), 'zh');
    const MIN = 60000, H = 3600000, D = 86400000;
    assert.equal(ago(10000), '刚刚');
    assert.equal(ago(5 * MIN), '15分钟前');
    assert.equal(ago(55 * MIN), '1小时前');
    assert.equal(ago(3 * H), '3小时前');
    assert.equal(ago(30 * H), '1天前');
    assert.equal(ago(15 * D), '2周前');
    assert.equal(ago(95 * D), '3个月前');
    assert.equal(ago(800 * D), '2年前');
  } finally { Date.now = real; }
});
