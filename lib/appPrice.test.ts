import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mainPrice, refPrice, pinPrice } from './appPrice';

// Same expectations as lotusmls-app src/format.test.ts and src/shortPrice.test.ts.
test('main price in dong', () => {
  assert.equal(mainPrice('$500/month', false, 'en'), '13 million');
  assert.equal(mainPrice('$475/month', false, 'vi'), '12,5 triệu');
  assert.equal(mainPrice('$120,000 for sale', true, 'en'), '3.2 billion');
  assert.equal(mainPrice('$120,000', true, 'vi'), '3,2 tỷ');
  assert.equal(mainPrice('$20,000', true, 'en'), '526 million');
  assert.equal(mainPrice('$380/month', false, 'ko'), '1,000만 동/월');
  assert.equal(mainPrice('$198,000', true, 'ko'), '52억 동');
  assert.equal(mainPrice('$380/month', false, 'ru'), '10 млн донгов/мес.');
  assert.equal(mainPrice('', false, 'en'), null);
});
test('reference price', () => {
  assert.equal(refPrice('$500/month', false, 'en'), '$500/mo');
  assert.equal(refPrice('$120,000', true, 'vi'), '$120,000');
  assert.equal(refPrice('$380/month', false, 'ko'), '약 51만 원/월');
  assert.equal(refPrice('$380/month', false, 'ru'), '≈ 32 000 ₽/мес.');
});
test('ranges', () => {
  assert.equal(mainPrice('$500-$600/month', false, 'en'), '13 – 16 million');
  assert.equal(refPrice('$500-$600/month', false, 'en'), '$500 – $600/mo');
  assert.equal(mainPrice('$380-$475/month', false, 'ko'), '1,000만 – 1,250만 동/월');
});
test('pin labels', () => {
  assert.equal(pinPrice('$500/month', 'vi'), '13 tr');
  assert.equal(pinPrice('$500/month', 'en'), '13 M');
  assert.equal(pinPrice('$262,000', 'en'), '6.9 B');
  assert.equal(pinPrice('$262,000', 'vi'), '6,9 tỷ');
  assert.equal(pinPrice('$262,000', 'ko'), '6.9 B');
  assert.equal(pinPrice('', 'en'), null);
});
test('zh map pin in 万 / 亿', () => {
  assert.equal(pinPrice('$650/month', 'zh'), '1700万');
  assert.equal(pinPrice('$500/month', 'zh'), '1300万');
  assert.equal(pinPrice('$250/month', 'zh'), '660万');
  assert.equal(pinPrice('$262,000', 'zh'), '69亿');
  assert.equal(pinPrice('$5,000', 'zh'), '1.3亿');
  assert.equal(pinPrice('', 'zh'), null);
});
