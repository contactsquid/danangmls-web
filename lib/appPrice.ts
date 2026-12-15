// Listing prices in the same shape as the LotusMLS app (lotusmls-app src/format.ts, src/shortPrice.ts):
// the main price is always in dong, with a smaller reference price beside it (USD for en/vi,
// won for ko, rubles for ru). Listings store USD strings like "$500/month" or "$760-$950/month";
// everything here is converted from that. Keep the rates in step with ./price.
import { VND_RATE, KRW_RATE, RUB_RATE, CNY_RATE, cnyFormat, priceLow } from './price';
import type { Lang } from './translations';

const NBSP = ' ';

const commaDec = (n: number) => String(n).replace('.', ',');
const group = (n: number, sep: string) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, sep);

/** Korean reading of an amount in 억 (100M) and 만 (10k): 1,000만 / 52억 / 8억 5,000만. */
function koAmount(n: number): string {
  const totalMan = Math.round(n / 1e4);
  const eok = Math.floor(totalMan / 1e4), man = totalMan % 1e4;
  const parts = [eok ? `${group(eok, ',')}억` : '', man ? `${group(man, ',')}만` : ''].filter(Boolean);
  return parts.length ? parts.join(' ') : '0';
}

/** Chinese reading of a dong amount in 万 (10k) and 亿 (100M), no space or comma: 1300万 / 52亿 / 5.26亿. */
function zhAmount(vnd: number, rent: boolean): string {
  // Round in 万 first (rent to the nearest 50万), then pick the unit:
  // anything that rounds to 10000万 or more reads in 亿 (1.1亿, never 11000万 or 10000万).
  const wan = rent ? Math.round(vnd / 500000) * 50 : Math.round(vnd / 1e4);
  if (wan < 10_000) return `${wan}万`;
  if (vnd >= 1e9) return `${Math.round(vnd / 1e8)}亿`;
  return `${Math.round(vnd / 1e6) / 100}亿`;
}

/** Main price in dong: en "13 million", vi "12,5 triệu", ko "1,000만 동/월", ru "10 млн донгов/мес.". */
function mainFromUsd(usd: number, rent: boolean, lang: Lang): string {
  const vnd = usd * VND_RATE;
  const big = !rent && vnd >= 1e9;
  // Billions to one decimal; rent to the nearest half million; cheap sale to the nearest million.
  const b = Math.round(vnd / 1e8) / 10;
  const m = rent ? Math.round(vnd / 500000) / 2 : Math.round(vnd / 1e6);
  if (lang === 'ko') {
    const rounded = big ? Math.round(vnd / 1e8) * 1e8 : rent ? Math.round(vnd / 500000) * 500000 : Math.round(vnd / 1e6) * 1e6;
    return `${koAmount(rounded)} 동${rent ? '/월' : ''}`;
  }
  if (lang === 'zh') return `${zhAmount(vnd, rent)}越南盾${rent ? '/月' : ''}`;
  if (lang === 'ru') return `${commaDec(big ? b : m)}${NBSP}${big ? 'млрд' : 'млн'}${NBSP}донгов${rent ? '/мес.' : ''}`;
  if (big) return lang === 'vi' ? `${commaDec(b)} tỷ` : `${b} billion`;
  return lang === 'vi' ? `${commaDec(m)} triệu` : `${m} million`;
}

function koWon(krw: number): string {
  if (krw >= 1e8) return `${Math.round(krw / 1e7) / 10}억 원`;
  if (krw >= 1e4) return `${group(krw / 1e4, ',')}만 원`;
  return `${group(krw, ',')}원`;
}

function ruRub(rub: number): string {
  if (rub >= 1e6) return `${commaDec(Math.round(rub / 1e5) / 10)}${NBSP}млн${NBSP}₽`;
  const n = rub >= 1e4 ? Math.round(rub / 1000) * 1000 : Math.round(rub);
  return `${group(n, NBSP)}${NBSP}₽`;
}

/** Reference price beside the dong one: USD for en/vi, won for ko, rubles for ru. */
function refFromUsd(usd: number, rent: boolean, lang: Lang): string {
  if (lang === 'ko') return `약 ${koWon(usd * KRW_RATE)}${rent ? '/월' : ''}`;
  if (lang === 'zh') return `≈ ${cnyFormat(usd * CNY_RATE)}${rent ? '/月' : ''}`;
  if (lang === 'ru') return `≈ ${ruRub(usd * RUB_RATE)}${rent ? '/мес.' : ''}`;
  return '$' + Math.round(usd).toLocaleString('en-US') + (rent ? '/mo' : '');
}

/** The dollar amounts in a price string: one for "$500/month", two for "$760-$950/month". */
function amounts(price: string): number[] {
  const m = price.match(/^\s*\$\s*([0-9,]+)(?:\s*[-–]\s*\$\s*([0-9,]+))?/);
  if (!m) return [];
  return [m[1], m[2]].filter(Boolean).map(s => parseInt(s.replace(/,/g, ''), 10)).filter(n => n > 0);
}

/** "13 million" + "16 million" -> "13 – 16 million" (drops the unit words both ends share). */
function joinRange(a: string, b: string): string {
  const x = a.split(' '), y = b.split(' ');
  let k = 0;
  while (k < x.length - 1 && k < y.length - 1 && x[x.length - 1 - k] === y[y.length - 1 - k]) k++;
  return `${k ? x.slice(0, x.length - k).join(' ') : a} – ${b}`;
}

/** Main price for a listing in dong; null when the price text has no dollar amount to convert. */
export function mainPrice(price: string | undefined, forSale: boolean, lang: Lang): string | null {
  const a = amounts(price || '');
  if (!a.length) return null;
  const rent = !forSale;
  const parts = a.map(n => mainFromUsd(n, rent, lang));
  if (lang === 'zh' && parts.length === 2 && parts[0] !== parts[1]) {
    // "1000万–1250万越南盾/月": the 越南盾 (and /月) tail appears once, after the second amount.
    return `${parts[0].slice(0, parts[0].indexOf('越南盾'))}–${parts[1]}`;
  }
  return parts.length === 2 && parts[0] !== parts[1] ? joinRange(parts[0], parts[1]) : parts[0];
}

/** Reference price (USD / won / rubles) for a listing; '' when there is nothing to convert. */
export function refPrice(price: string | undefined, forSale: boolean, lang: Lang): string {
  const a = amounts(price || '');
  if (!a.length) return '';
  const rent = !forSale;
  const parts = a.map(n => refFromUsd(n, rent, lang));
  if (parts.length === 2 && parts[0] !== parts[1]) {
    // "$760 - $950/mo": keep the suffix once.
    if (lang === 'zh') return `${parts[0].replace(/\/月$/, '')}–${parts[1].replace(/^≈ /, '')}`;
    const sfx = rent ? (lang === 'ko' ? '/월' : lang === 'ru' ? '/мес.' : '/mo') : '';
    return parts.map(p => (sfx && p.endsWith(sfx) ? p.slice(0, -sfx.length) : p)).join(' – ') + sfx;
  }
  return parts[0];
}

function compact(n: number, comma = false): string {
  const v = n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
  const s = String(v);
  return comma ? s.replace('.', ',') : s;
}

/** Map pin label, always in dong: vi "17 tr" / "6,9 tỷ"; zh "1700万" / "69亿"; en, ko and ru "17 M" / "6.9 B". Null when no price. */
export function pinPrice(price: string | undefined, lang: Lang): string | null {
  const usd = priceLow(price || '');
  if (!(usd > 0)) return null;
  const vnd = usd * VND_RATE;
  if (lang === 'zh') {
    // 1700万 / 650万 / 1.3亿 / 69亿: short form, no 越南盾 on a pin.
    const wan = vnd < 1e8 ? Math.round(Number(compact(vnd / 1e6)) * 100) : Infinity;
    return wan < 10_000 ? `${wan}万` : `${compact(vnd / 1e8)}亿`;
  }
  if (lang === 'vi') return vnd >= 1e9 ? `${compact(vnd / 1e9, true)} tỷ` : `${compact(vnd / 1e6, true)} tr`;
  return vnd >= 1e9 ? `${compact(vnd / 1e9)} B` : `${compact(vnd / 1e6)} M`;
}
