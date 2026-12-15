import { test } from 'node:test';
import assert from 'node:assert/strict';
import { localizedTitle, localizedText } from './price';
import { toGridListing } from './gridListing';
import type { Listing } from './types';

const sampleListing = {
  id: 'x', title: 'T', text: 'B', price: '', district: '', neighborhood: '',
  vi_title: '', vi_text: '', ko_title: '', ko_text: '', ru_title: '', ru_text: '',
  images: [], agent: '', contact: '', postUrl: '', mlsUrl: '',
} as unknown as Listing;

test('zh title/text with English fallback', () => {
  assert.equal(localizedTitle({ title: 'T', zh_title: '中' }, 'zh'), '中');
  assert.equal(localizedTitle({ title: 'T', zh_title: '' }, 'zh'), 'T');
  assert.equal(localizedText({ text: 'B', zh_text: '正文' }, 'zh'), '正文');
  assert.equal(localizedText({ text: 'B' }, 'zh'), 'B');
});

test('toGridListing blanks zh_text like ko_text', () => {
  assert.equal(toGridListing({ ...sampleListing, zh_text: 'x'.repeat(500) }).zh_text, '');
});
