// Approximate VND/USD rate (matches the AI enrichment pipeline's conversion)
export const VND_RATE = 26300;
// Fetched 2026-09-10. Hardcoded like VND_RATE rather than called live: a listing
// grid renders thousands of prices and must not depend on an FX request. Re-check
// these periodically — a stale rate shows a wrong number, not an error.
export const KRW_RATE = 1339;
export const RUB_RATE = 85;
// Fetched 2026-12-15.
export const CNY_RATE = 6.7;

export const VI_TYPES: Record<string, string> = {
  // Sentence case: these sit mid-sentence in titles ("Cho thuê căn hộ 3 phòng ngủ…").
  'Apartment': 'Căn hộ',
  'House':     'Nhà phố',
  'Land':      'Đất nền',
  'Villa':     'Biệt thự',
  'Commercial': 'Thương mại',
};

export const KO_TYPES: Record<string, string> = {
  'Apartment':  '아파트',
  'House':      '주택',
  'Land':       '토지',
  'Villa':      '빌라',
  'Commercial': '상가',
};

export const ZH_TYPES: Record<string, string> = {
  'Apartment':  '公寓',
  'House':      '住宅',
  'Villa':      '别墅',
  'Land':       '土地',
  'Commercial': '商铺',
  // Retired / free-text types still on older rows.
  'Building':   '整栋楼',
  'Townhouse':  '联排住宅',
  'Shophouse':  '商住楼',
  'Hotel':      '酒店',
  'Office':     '写字楼',
  'Retail':     '商铺',
};

export const RU_TYPES: Record<string, string> = {
  'Apartment':  'Квартира',
  'House':      'Дом',
  'Land':       'Участок',
  'Villa':      'Вилла',
  'Commercial': 'Коммерческая',
};

export const VI_DISTRICTS: Record<string, string> = {
  'Hai Chau':     'Hải Châu',
  'Thanh Khe':    'Thanh Khê',
  'Son Tra':      'Sơn Trà',
  'Ngu Hanh Son': 'Ngũ Hành Sơn',
  'Lien Chieu':   'Liên Chiểu',
  'Cam Le':       'Cẩm Lệ',
  'Hoi An':       'Hội An',
  'Hoa Vang':     'Hòa Vang',
};

// Korean and Russian read the district names transliterated. These are DISPLAY
// only — facet URLs come from facetSlug, which stays on the English slug.
export const KO_DISTRICTS: Record<string, string> = {
  'Hai Chau':     '하이쩌우',
  'Thanh Khe':    '탄케',
  'Son Tra':      '썬짜',
  'Ngu Hanh Son': '응우한선',
  'Lien Chieu':   '리엔찌에우',
  'Cam Le':       '깜레',
  'Hoi An':       '호이안',
  'Hoa Vang':     '호아방',
};

export const ZH_DISTRICTS: Record<string, string> = {
  'Hai Chau':     '海洲',
  'Thanh Khe':    '清溪',
  'Son Tra':      '山茶',
  'Ngu Hanh Son': '五行山',
  'Lien Chieu':   '莲沼',
  'Cam Le':       '锦丽',
  'Hoi An':       '会安',
  'Hoa Vang':     '和荣',
  // Sheet placeholder for a listing with no district.
  'Not Provided': '区域未提供',
};

export const RU_DISTRICTS: Record<string, string> = {
  'Hai Chau':     'Хайчау',
  'Thanh Khe':    'Тханькхе',
  'Son Tra':      'Шонча',
  'Ngu Hanh Son': 'Нгуханьшон',
  'Lien Chieu':   'Лиенчиеу',
  'Cam Le':       'Камле',
  'Hoi An':       'Хойан',
  'Hoa Vang':     'Хоаванг',
};

export function localizeType(type: string, lang: string): string {
  const map = lang === 'vi' ? VI_TYPES
            : lang === 'ko' ? KO_TYPES
            : lang === 'ru' ? RU_TYPES
            : lang === 'zh' ? ZH_TYPES
            : null;
  return map ? (map[type] ?? type) : type;
}

export function localizeDistrict(district: string, lang: string): string {
  const map = lang === 'vi' ? VI_DISTRICTS
            : lang === 'ko' ? KO_DISTRICTS
            : lang === 'ru' ? RU_DISTRICTS
            : lang === 'zh' ? ZH_DISTRICTS
            : null;
  if (!map) return district;
  // Try exact match first, then case-insensitive
  return map[district] ?? map[Object.keys(map).find(k => k.toLowerCase() === district.toLowerCase()) ?? ''] ?? district;
}

/**
 * Builds the SEO alt-text prefix for listing photos, localized to the page language.
 * On /vi pages this yields e.g. "Cho thuê Nhà Phố 3 phòng ngủ tại Sơn Trà, Đà Nẵng";
 * the English output is byte-identical to the original inline array, so EN pages are unchanged.
 */
export function localizedAltPrefix(
  opts: { bedrooms?: number | string | null; type?: string | null; district?: string | null; forSale?: boolean },
  lang: string,
): string {
  const { bedrooms, type, district, forSale } = opts;
  // bedrooms can arrive as the string "0" (truthy!) for land/studio listings;
  // coerce and treat 0 / non-numeric as "no bedroom count" so we never emit
  // "0 phòng ngủ" / "0-bedroom".
  const bedCount = Number(bedrooms);
  const hasBeds  = Number.isFinite(bedCount) && bedCount > 0;
  if (lang === 'vi') {
    const verb  = forSale ? 'Bán' : 'Cho thuê';
    const t     = type ? localizeType(type, 'vi') : 'Bất động sản';
    const beds  = hasBeds ? ` ${bedCount} phòng ngủ` : '';
    const place = district ? `${localizeDistrict(district, 'vi')}, Đà Nẵng` : 'Đà Nẵng';
    return `${verb} ${t}${beds} tại ${place}`;
  }
  if (lang === 'zh') return zhAltPrefix(hasBeds ? bedCount : 0, type, district, forSale);
  return [
    hasBeds && `${bedCount}-bedroom`,
    type,
    forSale ? 'for sale' : 'for rent',
    district && `in ${district}`,
    'Da Nang',
  ].filter(Boolean).join(' ');
}

// First-photo lead keyphrases. House phrases rotate per listing (by slug) so the
// catalogue collectively targets all three high-volume variants without stuffing
// any single image. Apartments/land use one typed phrase. "Đà Nẵng"/"Da Nang"
// lives in the lead phrase only — the descriptive tail must NOT repeat it.
const VI_SALE_HOUSE_LEADS = ['Bán nhà Đà Nẵng', 'Nhà bán Đà Nẵng', 'Mua bán nhà Đà Nẵng'];
const VI_RENT_HOUSE_LEADS = ['Cho thuê nhà Đà Nẵng', 'Nhà cho thuê Đà Nẵng', 'Thuê nhà Đà Nẵng'];
const EN_SALE_HOUSE_LEADS = ['House for Sale in Da Nang', 'Da Nang House for Sale', 'Property for Sale in Da Nang'];
const EN_RENT_HOUSE_LEADS = ['House for Rent in Da Nang', 'Da Nang House for Rent', 'Home for Rent in Da Nang'];

const ZH_SALE_HOUSE_LEADS = ['岘港买房', '岘港房屋出售', '岘港住宅出售'];
const ZH_RENT_HOUSE_LEADS = ['岘港租房', '岘港房屋出租', '岘港住宅出租'];

/** zh alt prefix: "岘港山茶3室住宅出租". Chinese reads place → size → type → verb, no spaces. */
const zhDistrictOrEmpty = (d: string | null | undefined) =>
  d && !/^(not provided|n\/a|unknown|none)$/i.test(d.trim()) ? localizeDistrict(d, 'zh') : '';

export function zhAltPrefix(beds: number, type: string | null | undefined, district: string | null | undefined, forSale?: boolean): string {
  const place = `岘港${zhDistrictOrEmpty(district)}`;
  const t = type ? localizeType(type, 'zh') : '房产';
  return `${place}${beds > 0 ? `${beds}室` : ''}${t}${forSale ? '出售' : '出租'}`;
}

function slugRotate(slug: string, n: number): number {
  let h = 0;
  for (let i = 0; i < slug.length; i++) h = (Math.imul(h, 31) + slug.charCodeAt(i)) >>> 0;
  return h % n;
}

/**
 * Alt-text prefix for the FIRST listing photo — the image Google is most likely
 * to index for image search. Leads with a high-volume search keyphrase (which
 * already contains the city), then appends the specific listing detail without
 * repeating the city. Works for both 'vi' and 'en'; callers use it for the first
 * image only and fall back to localizedAltPrefix() for the rest.
 */
export function firstImageAltPrefix(
  opts: { bedrooms?: number | string | null; type?: string | null; district?: string | null; forSale?: boolean; slug?: string },
  lang: string,
): string {
  const { bedrooms, type, district, forSale, slug = '' } = opts;
  const t = (type || '').toLowerCase();
  const isHouse = t === 'house' || t === 'villa';
  // Villas are frequently typed as "House" in the sheet, so also detect by the
  // slug (derived from the title) to label the descriptive tail Villa/Biệt Thự.
  const isVilla = t === 'villa' || /(^|-)villas?(-|$)/i.test(slug);
  const bedCount = Number(bedrooms);
  const hasBeds  = Number.isFinite(bedCount) && bedCount > 0;

  if (lang === 'vi') {
    let lead: string;
    if (forSale) {
      if (isHouse)                lead = VI_SALE_HOUSE_LEADS[slugRotate(slug, VI_SALE_HOUSE_LEADS.length)];
      else if (t === 'apartment') lead = 'Bán căn hộ Đà Nẵng';
      else if (t === 'land')      lead = 'Bán đất Đà Nẵng';
      else                        lead = 'Mua bán nhà đất Đà Nẵng';
    } else {
      if (isHouse)                lead = VI_RENT_HOUSE_LEADS[slugRotate(slug, VI_RENT_HOUSE_LEADS.length)];
      else if (t === 'apartment') lead = 'Cho thuê căn hộ Đà Nẵng';
      else if (t === 'land')      lead = 'Cho thuê đất Đà Nẵng';
      else                        lead = 'Cho thuê nhà Đà Nẵng';
    }
    const typeVi = isVilla ? 'Biệt Thự' : (type ? localizeType(type, 'vi') : 'Bất động sản');
    const beds   = hasBeds ? ` ${bedCount} phòng ngủ` : '';
    const place  = district ? ` tại ${localizeDistrict(district, 'vi')}` : ''; // no ", Đà Nẵng" — lead has it
    return `${lead} – ${typeVi}${beds}${place}`;
  }

  if (lang === 'zh') {
    let lead: string;
    if (forSale) {
      if (isHouse)                lead = ZH_SALE_HOUSE_LEADS[slugRotate(slug, ZH_SALE_HOUSE_LEADS.length)];
      else if (t === 'apartment') lead = '岘港公寓出售';
      else if (t === 'land')      lead = '岘港土地出售';
      else                        lead = '岘港房产出售';
    } else {
      if (isHouse)                lead = ZH_RENT_HOUSE_LEADS[slugRotate(slug, ZH_RENT_HOUSE_LEADS.length)];
      else if (t === 'apartment') lead = '岘港公寓出租';
      else if (t === 'land')      lead = '岘港土地出租';
      else                        lead = '岘港房屋出租';
    }
    const typeZh = isVilla ? '别墅' : (type ? localizeType(type, 'zh') : '房产');
    const place  = zhDistrictOrEmpty(district);
    return `${lead} – ${place}${hasBeds ? `${bedCount}室` : ''}${typeZh}`;
  }

  // English
  let lead: string;
  if (forSale) {
    if (isHouse)                lead = EN_SALE_HOUSE_LEADS[slugRotate(slug, EN_SALE_HOUSE_LEADS.length)];
    else if (t === 'apartment') lead = 'Apartments for Sale in Da Nang';
    else if (t === 'land')      lead = 'Land for Sale in Da Nang';
    else                        lead = 'Property for Sale in Da Nang';
  } else {
    if (isHouse)                lead = EN_RENT_HOUSE_LEADS[slugRotate(slug, EN_RENT_HOUSE_LEADS.length)];
    else if (t === 'apartment') lead = 'Apartments for Rent in Da Nang';
    else if (t === 'land')      lead = 'Land for Rent in Da Nang';
    else                        lead = 'Home for Rent in Da Nang';
  }
  const beds   = hasBeds ? `${bedCount}-bedroom ` : '';
  const typeEn = isVilla ? 'Villa' : (type || 'property');
  const place  = district ? ` in ${district}` : ''; // no "Da Nang" — lead has it
  return `${lead} – ${beds}${typeEn}${place}`;
}

function vndFormat(vnd: number): string {
  if (vnd >= 1_000_000_000) {
    const ty = vnd / 1_000_000_000;
    return `${ty % 1 === 0 ? ty : ty.toFixed(1).replace('.', ',')} tỷ ₫`;   // Vietnamese decimal comma: 2,5 tỷ
  }
  if (vnd >= 1_000_000) {
    const trieu = vnd / 1_000_000;
    return `${trieu % 1 === 0 ? trieu : trieu.toFixed(1).replace('.', ',')} triệu ₫`;
  }
  return `${vnd.toLocaleString('vi-VN')} ₫`;
}

function parseDollars(s: string): number {
  return parseInt(s.replace(/,/g, ''), 10);
}

function viSuffix(rest: string): string {
  if (/month/i.test(rest)) return '/tháng';
  if (/for sale/i.test(rest)) return '';
  return '';
}

function formatAsUSD(vnd: number): string {
  const usd = Math.round(vnd / VND_RATE);
  return `$${usd.toLocaleString('en-US')}`;
}

/**
 * Extracts a price from free-text listing descriptions when the Price column is empty.
 * Handles VND amounts common in for-sale posts ("X billion VND", "X tỷ", raw 9-digit numbers)
 * and USD/month amounts in rental posts. Returns a "$XXX,XXX" or "$XXX/month" string,
 * or empty string if no extractable price is found.
 */
export function extractPriceFromText(text: string, forSale: boolean): string {
  if (!text) return '';

  if (forSale) {
    // "5.45 billion VND" / "7 Billion VND" / "8.85 billion"
    const billionMatch = text.match(/(\d+(?:[.,]\d+)?)\s*[Bb]illion/);
    if (billionMatch) {
      const vnd = parseFloat(billionMatch[1].replace(',', '.')) * 1_000_000_000;
      return formatAsUSD(vnd);
    }
    // "4.8 tỷ" / "4,8 tỷ"
    const tyMatch = text.match(/(\d+(?:[.,]\d+)?)\s*tỷ/);
    if (tyMatch) {
      const vnd = parseFloat(tyMatch[1].replace(',', '.')) * 1_000_000_000;
      return formatAsUSD(vnd);
    }
    // "4,400,000,000 VND" — raw VND number followed by currency marker
    const rawMatch = text.match(/(\d[\d,]*\d)\s*(?:VND|₫)/);
    if (rawMatch) {
      const vnd = parseFloat(rawMatch[1].replace(/,/g, ''));
      if (vnd >= 100_000_000) return formatAsUSD(vnd);
    }
  } else {
    // Rental: "$500/month" or "$500 per month" embedded in text
    const usdMatch = text.match(/\$\s*(\d[\d,]*)\s*(?:\/\s*month|per\s+month)/i);
    if (usdMatch) {
      return `$${parseInt(usdMatch[1].replace(/,/g, ''), 10).toLocaleString('en-US')}/month`;
    }
  }

  return '';
}

// Korean reads large sums in 만 (10k) and 억 (100M); a raw 669,500 is hard to scan.
function krwFormat(krw: number): string {
  if (krw >= 100_000_000) {
    const eok = krw / 100_000_000;
    return `${eok % 1 === 0 ? eok : eok.toFixed(1)}억 원`;
  }
  if (krw >= 10_000) {
    const man = Math.round(krw / 10_000);
    return `${man.toLocaleString('ko-KR')}만 원`;
  }
  return `${Math.round(krw).toLocaleString('ko-KR')}원`;
}

// Chinese reads yuan in 万 (10k): ¥80.4万 / ¥3,350. No space before the unit.
export function cnyFormat(cny: number): string {
  // Round first, then pick the unit, so ¥9,996 reads ¥1万 (not ¥10,000) and
  // ¥99,999,600 reads ¥1亿 (not ¥10000万).
  const yuan = Math.round(cny / 10) * 10;
  const wan = Math.round(cny / 1000) / 10;
  if (wan >= 10_000) return `¥${Math.round(cny / 10_000_000) / 10}亿`;
  if (yuan >= 10_000) return `¥${wan}万`;
  return `¥${yuan.toLocaleString('en-US')}`;
}

function rubFormat(rub: number): string {
  if (rub >= 1_000_000) {
    const mln = rub / 1_000_000;
    return `${mln % 1 === 0 ? mln : mln.toFixed(1)} млн ₽`;
  }
  // Round to the nearest 1,000: a rent range is an estimate, and "59 755 ₽" reads
  // as false precision next to the Vietnamese (18.5 triệu) and Korean (94만) forms.
  const n = rub >= 10_000 ? Math.round(rub / 1000) * 1000 : Math.round(rub);
  // ru-RU groups with a non-breaking space, which is what a Russian reader expects
  return `${n.toLocaleString('ru-RU')} ₽`;
}

function koSuffix(rest: string): string { return /month/i.test(rest) ? '/월' : ''; }
function zhSuffix(rest: string): string { return /month/i.test(rest) ? '/月' : ''; }
function ruSuffix(rest: string): string { return /month/i.test(rest) ? '/мес.' : ''; }

/** Rewrites a "$500/month" or "$262,000 for sale" price into the page language's
 *  currency. English is returned untouched. Ranges keep their range shape. */
export function convertPrice(price: string, lang: string): string {
  if (!price) return price;
  const cfg = lang === 'vi' ? { rate: VND_RATE, fmt: vndFormat, sfx: viSuffix }
            : lang === 'ko' ? { rate: KRW_RATE, fmt: krwFormat, sfx: koSuffix }
            : lang === 'ru' ? { rate: RUB_RATE, fmt: rubFormat, sfx: ruSuffix }
            : lang === 'zh' ? { rate: CNY_RATE, fmt: cnyFormat, sfx: zhSuffix }
            : null;
  if (!cfg) return price;

  const range = price.match(/^\$([0-9,]+)\s*-\s*\$([0-9,]+)(.*)/);
  if (range) {
    // zh ranges join with an en dash and no spaces (¥3,350–¥6,700/月).
    const sep = lang === 'zh' ? '–' : ' - ';
    return `${cfg.fmt(parseDollars(range[1]) * cfg.rate)}${sep}${cfg.fmt(parseDollars(range[2]) * cfg.rate)}${cfg.sfx(range[3])}`;
  }
  const single = price.match(/^\$([0-9,]+)(.*)/);
  if (single) {
    return `${cfg.fmt(parseDollars(single[1]) * cfg.rate)}${cfg.sfx(single[2])}`;
  }
  // Free-text price with no amount at all ("(Price not specified or is negotiable)").
  if (lang === 'zh' && !/\d/.test(price)) return '价格面议';
  return price;
}

export function convertPriceToVND(price: string): string {
  if (!price) return price;

  // Range: "$500-$550/month"
  const rangeMatch = price.match(/^\$([0-9,]+)\s*-\s*\$([0-9,]+)(.*)/);
  if (rangeMatch) {
    const lo = parseDollars(rangeMatch[1]) * VND_RATE;
    const hi = parseDollars(rangeMatch[2]) * VND_RATE;
    return `${vndFormat(lo)} - ${vndFormat(hi)}${viSuffix(rangeMatch[3])}`;
  }

  // Single: "$500/month" or "$262,000 for sale"
  const singleMatch = price.match(/^\$([0-9,]+)(.*)/);
  if (singleMatch) {
    const amount = parseDollars(singleMatch[1]) * VND_RATE;
    return `${vndFormat(amount)}${viSuffix(singleMatch[2])}`;
  }

  return price;
}

// A listing's title/body in the requested language, falling back to English when
// that language has not been written yet. Every locale except English degrades
// gracefully: a Korean visitor gets Korean where we have it and English where we
// do not, rather than a blank card.
export function localizedTitle(l: { title: string; vi_title?: string; ko_title?: string; ru_title?: string; zh_title?: string }, lang: string): string {
  if (lang === 'vi') return l.vi_title || l.title;
  if (lang === 'ko') return l.ko_title || l.title;
  if (lang === 'ru') return l.ru_title || l.title;
  if (lang === 'zh') return l.zh_title || l.title;
  return l.title;
}

export function localizedText(l: { text: string; vi_text?: string; ko_text?: string; ru_text?: string; zh_text?: string }, lang: string): string {
  if (lang === 'vi') return l.vi_text || l.text;
  if (lang === 'ko') return l.ko_text || l.text;
  if (lang === 'ru') return l.ru_text || l.text;
  if (lang === 'zh') return l.zh_text || l.text;
  return l.text;
}

/** The number to filter and sort a price by: the FIRST amount in it. A range like
 *  "$760-$950/month" is its low end, 760 (Blake, 2026-09-26). Stripping every
 *  non-digit instead glued the two ends into 760950, so all ~600 range-priced
 *  listings landed in the top price bracket. 0 when there is no number. */
export function priceLow(price: string): number {
  const m = price.match(/\d[\d,]*(?:\.\d+)?/);
  return m ? parseFloat(m[0].replace(/,/g, '')) : 0;
}
