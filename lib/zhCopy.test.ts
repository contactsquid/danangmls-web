import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isValidElement, type ReactElement } from 'react';
import { cnyFormat, convertPrice, zhAltPrefix, localizedAltPrefix, firstImageAltPrefix, localizeType, localizeDistrict } from './price';
import { bedroomsLabel } from './propertyTypes';
import { mainPrice } from './appPrice';
import { enquiryFor } from './agentContact';
import { getListingNote } from './listingNotes';
import { renderDescription } from './descriptionFormat';
import { translations } from './translations';

test('zh rents of 1亿 and up read in 亿', () => {
  assert.equal(mainPrice('$4,200/month', false, 'zh'), '1.1亿越南盾/月');
  assert.equal(mainPrice('$1,700/month', false, 'zh'), '4450万越南盾/月');
  // Just under 1亿 dong rounds up to it: 1亿, never 10000万.
  assert.equal(mainPrice('$3,800/month', false, 'zh'), '1亿越南盾/月');
  assert.equal(mainPrice('$3,802', true, 'zh'), '9999万越南盾');
});

test('cnyFormat: comma-grouped under 1万, 万 up to 1亿, 亿 above', () => {
  assert.equal(cnyFormat(3350), '¥3,350');
  assert.equal(cnyFormat(804_000), '¥80.4万');
  assert.equal(cnyFormat(99_990_000), '¥9999万');
  assert.equal(cnyFormat(100_000_000), '¥1亿');
  assert.equal(cnyFormat(256_000_000), '¥2.6亿');
  // Rounded before the unit is chosen: never ¥10,000 or ¥10000万.
  assert.equal(cnyFormat(9_996), '¥1万');
  assert.equal(cnyFormat(99_999_600), '¥1亿');
});

test('convertPrice zh: ranges join with – and no spaces; no amount reads 价格面议', () => {
  assert.equal(convertPrice('$500-$1,000/month', 'zh'), '¥3,350–¥6,700/月');
  assert.equal(convertPrice('(Price not specified or is negotiable)', 'zh'), '价格面议');
  // Other locales unchanged.
  assert.equal(convertPrice('(Price not specified or is negotiable)', 'ko'), '(Price not specified or is negotiable)');
  assert.match(convertPrice('$500-$1,000/month', 'ru'), / - /);
});

test('zh alt text reads place → size → type → verb, never a placeholder district', () => {
  assert.equal(zhAltPrefix(3, 'House', 'Son Tra', false), '岘港山茶3室住宅出租');
  assert.equal(zhAltPrefix(0, 'Land', 'Cam Le', true), '岘港锦丽土地出售');
  assert.equal(zhAltPrefix(2, 'Apartment', 'Not Provided', false), '岘港2室公寓出租');
  assert.equal(localizedAltPrefix({ bedrooms: '3', type: 'House', district: 'Son Tra', forSale: false }, 'zh'), '岘港山茶3室住宅出租');
  assert.equal(firstImageAltPrefix({ bedrooms: 2, type: 'Apartment', district: 'Hai Chau', forSale: false, slug: 'x' }, 'zh'), '岘港公寓出租 – 海洲2室公寓');
  assert.equal(firstImageAltPrefix({ bedrooms: 0, type: 'Land', district: 'Cam Le', forSale: true, slug: 'x' }, 'zh'), '岘港土地出售 – 锦丽土地');
  // English untouched.
  assert.equal(localizedAltPrefix({ bedrooms: 3, type: 'House', district: 'Son Tra', forSale: false }, 'en'), '3-bedroom House for rent in Son Tra Da Nang');
});

test('zh types/districts cover older free-text rows', () => {
  assert.equal(localizeType('Building', 'zh'), '整栋楼');
  assert.equal(localizeDistrict('Not Provided', 'zh'), '区域未提供');
  assert.equal(localizeType('Building', 'ko'), 'Building');
});

test('bedroomsLabel: zh has no space and only a number takes 室', () => {
  const zh = translations.zh, en = translations.en;
  assert.equal(bedroomsLabel('House', '3', zh), '3室');
  assert.equal(bedroomsLabel('House', '13 rooms', zh), '13室');
  assert.equal(bedroomsLabel('House', 'ground-floor bedroom', zh), null);
  assert.equal(bedroomsLabel('Apartment', '0', zh), '开间');
  assert.equal(bedroomsLabel('Commercial', '0', zh), null);
  assert.equal(bedroomsLabel('Commercial', '0', en), `0 ${en.br}`);
  assert.equal(bedroomsLabel('House', '3', en), `3 ${en.br}`);
  assert.equal(bedroomsLabel('House', '13 rooms', en), `13 rooms ${en.br}`);
});

test('zh enquiry message is Chinese and carries the listing link', () => {
  const m = enquiryFor({ slug: 'a-b-c', bedrooms: '3', district: 'Son Tra' } as Parameters<typeof enquiryFor>[0], 'zh');
  assert.match(m, /^您好！我在 DanangMLS 上看到山茶的3室房源：\n/);
  assert.match(m, /danangmls\.com\/listing\/a-b-c/);
  assert.match(enquiryFor({ slug: 'x', bedrooms: '', district: 'Not Provided' } as Parameters<typeof enquiryFor>[0], 'zh'), /这条房源/);
});

test('listing note: zh has its own text, falls back to English', () => {
  const zh = getListingNote('luxury-villa-with-private-pool-in-premier-village-rxyx5l', 'zh');
  assert.match(zh ?? '', /6 个月/);
  assert.equal(getListingNote('no-such-slug', 'zh'), null);
});

test('description labels: zh 月租/租赁条件 with a full-width colon are bolded', () => {
  const out = renderDescription('月租：1300万越南盾\n租赁条件：押金一个月\nRent: $500');
  const strong = out.filter(isValidElement) as ReactElement<{ children: string }>[];
  assert.deepEqual(strong.map(n => n.props.children), ['月租：', '租赁条件：', 'Rent:']);
});
