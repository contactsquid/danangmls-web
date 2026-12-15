import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveCombo, comboPath } from './districtCombos';
import { comboContentL, comboSeoBodyL } from './districtCombosI18n';
import { facetSeoBody } from './facetSeo';
import { facetContent, FOREIGN_FACET } from './facets';
import type { Listing } from './types';

test('resolves district + type and rejects non-district / non-sub', () => {
  const c = resolveCombo('hai-chau', 'apartment');
  assert.equal(c?.district, 'Hai Chau');
  assert.equal(comboPath('rent', c!), '/for-rent/hai-chau/apartment');
  assert.equal(resolveCombo('apartment', 'hai-chau'), null);
  assert.equal(resolveCombo('hai-chau', 'son-tra'), null);
});

test('localized paths', () => {
  const c = resolveCombo('hai-chau', 'apartment')!;
  assert.equal(comboPath('rent', c, 'vi'), '/vi/thue/hai-chau/can-ho');
  assert.equal(comboPath('sale', c, 'ru'), '/ru/for-sale/hai-chau/apartment');
});

test('zh combo paths', () => {
  const c = resolveCombo('hai-chau', 'apartment')!;
  assert.equal(comboPath('sale', c, 'zh'), '/zh/for-sale/hai-chau/apartment');
  assert.equal(comboPath('rent', c, 'zh'), '/zh/for-rent/hai-chau/apartment');
});

test('zh combo copy is Chinese and never counts land with 套', () => {
  const land = resolveCombo('hoa-vang', 'land')!;
  const L = { type: 'Land', district: 'Hoa Vang', price: '2,600,000,000 VND', bedrooms: '', title: '', text: '' } as unknown as Listing;
  const content = comboContentL('zh', 'sale', land, [L, L, L]);
  const body = comboSeoBodyL('zh', 'sale', land, [L, L, L]);
  assert.match(content.h1, /岘港和荣土地出售/);
  const all = [content.subtitle, content.description, ...body.intro, ...body.faq.flatMap(f => [f.q, f.a])].join('\n');
  assert.doesNotMatch(all, /套/);
});

test('zh facet bodies and headings are native Chinese', () => {
  const apt = { kind: 'type' as const, value: 'Apartment' };
  assert.match(facetSeoBody(apt, 'rent', 'zh')!.h2, /岘港/);
  assert.match(facetSeoBody(FOREIGN_FACET, 'sale', 'zh')!.h2, /外国人可购买/);
  assert.equal(facetSeoBody({ kind: 'district', value: 'Hai Chau' }, 'rent', 'zh'), null);
  assert.match(facetContent({ kind: 'district', value: 'Hai Chau' }, 'rent', 'zh', 12).h1, /海洲/);
  assert.match(facetContent({ kind: 'type', value: 'Land' }, 'sale', 'zh', 5).h1, /岘港土地出售/);
  assert.doesNotMatch(facetContent({ kind: 'type', value: 'Land' }, 'sale', 'zh', 5).subtitle, /套/);
});
