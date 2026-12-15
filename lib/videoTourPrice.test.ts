import { test } from 'node:test';
import assert from 'node:assert/strict';
import { videoTourPrice } from './videoTourPrice';

test('video tour badge keeps the dollar form outside zh', () => {
  assert.deepEqual(videoTourPrice('$1,075', 'en'), { main: '$1,075', perMonth: '/mo', ref: '' });
  assert.deepEqual(videoTourPrice('$1,075/month', 'en'), { main: '$1,075', perMonth: '/mo', ref: '' });
  assert.deepEqual(videoTourPrice('$600', 'vi'), { main: '$600', perMonth: '/tháng', ref: '' });
  assert.deepEqual(videoTourPrice('$600', 'ko'), { main: '$600', perMonth: '/월', ref: '' });
  assert.deepEqual(videoTourPrice('$600', 'ru'), { main: '$600', perMonth: '/мес', ref: '' });
});

test('video tour badge in zh is dong in 万 with a yuan reference', () => {
  assert.deepEqual(videoTourPrice('$1,075', 'zh'), { main: '2850万越南盾', perMonth: '/月', ref: '≈ ¥7,200/月' });
  assert.deepEqual(videoTourPrice('$500/month', 'zh'), { main: '1300万越南盾', perMonth: '/月', ref: '≈ ¥3,350/月' });
});

test('video tour badge is null without an amount', () => {
  assert.equal(videoTourPrice(null, 'zh'), null);
  assert.equal(videoTourPrice('', 'en'), null);
  assert.equal(videoTourPrice('Contact', 'en'), null);
});
