import { type Lang, viOrEn } from './translations';
// Per-listing extra notes. Surfaced as a highlighted callout on the listing
// detail page, above the main description. Keyed by listing slug.
//
// Use this for one-off, non-templated facts that don't fit the sheet schema
// (lease length flexibility, recent renovation, owner-furnished extras, etc.).
// For anything that applies broadly, extend the sheet schema instead.

export interface ListingNote {
  en: string;
  vi: string;
  zh?: string;   // optional; zh falls back to English
}

export const LISTING_NOTES: Record<string, ListingNote> = {
  'luxury-villa-with-private-pool-in-premier-village-rxyx5l': {
    en: 'Available for a 6-month lease — a flexible option, since most properties in Da Nang require a 12-month commitment.',
    vi: 'Nhận hợp đồng thuê 6 tháng, linh hoạt hơn so với mức 12 tháng mà phần lớn nhà cho thuê tại Đà Nẵng yêu cầu.',
    zh: '可以签 6 个月的租约。岘港大部分房子都要求至少租 12 个月，这套更灵活。',
  },
};

export function getListingNote(slug: string, langIn: Lang): string | null {
  const note = LISTING_NOTES[slug];
  if (!note) return null;
  if (langIn === 'zh') return note.zh ?? note.en;
  const lang = viOrEn(langIn);
  return lang === 'vi' ? note.vi : note.en;
}
