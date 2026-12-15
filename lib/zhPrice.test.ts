import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zhRange, zhAmount } from './zhPrice';
import { translations } from './translations';
import { facetSeoZh } from './facetSeoZh';

test('zh price bands', () => {
  assert.equal(zhRange(500, 1200, 'rent'), '1300万–3150万越南盾/月（约¥3,350–¥8,040）');
  assert.equal(zhRange(500, 1200, 'rent', false), '1300万–3150万越南盾（约¥3,350–¥8,040）');
  assert.equal(zhRange(60000, 120000, 'sale'), '16亿–32亿越南盾（约¥40.2万–¥80.4万）');
  assert.equal(zhAmount(500, 'rent'), '1300万越南盾（约¥3,350）');
  assert.equal(zhAmount(300, 'rent'), '800万越南盾（约¥2,010）');
});

test('zh FAQ prices are the computed figures, same as the facet copy', () => {
  const zh = translations.zh;
  const rentFaq = zh.rentFaq.map(f => f.a).join('\n');
  const band = zhRange(500, 1200, 'rent', false);
  assert.ok(rentFaq.includes(band), 'rent FAQ uses the computed 500–1200 band');
  // The apartment facet quotes the same band (with /月); the figures must agree.
  const facet = facetSeoZh({ kind: 'type', value: 'Apartment' }, 'rent');
  assert.ok(JSON.stringify(facet).includes(zhRange(500, 1200, 'rent')));
  assert.ok(zh.saleFaq.map(f => f.a).join('\n').includes(zhRange(60000, 120000, 'sale')));
  // No hand-typed leftovers.
  assert.doesNotMatch(rentFaq, /3200万|¥8,000/);
});

test('zh UI strings have no space between digits and Chinese', () => {
  const zh = translations.zh;
  const strings = [
    ...zh.rentIntro, ...zh.saleIntro,
    ...zh.rentFaq.flatMap(f => [f.q, f.a]), ...zh.saleFaq.flatMap(f => [f.q, f.a]),
    zh.rentSubtitle(12), zh.saleSubtitle(7), zh.listingCount(5), zh.updated,
  ];
  for (const s of strings) assert.doesNotMatch(s, /\d [\p{Script=Han}]|[\p{Script=Han}] \d/u, s);
});
