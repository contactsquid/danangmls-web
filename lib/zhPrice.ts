// USD price bands written the Chinese way for copy (FAQ answers, facet blurbs): dong in 万/亿
// as the main figure, yuan as the reference. Built from the same helpers as the listing cards
// (lib/appPrice.ts, lib/price.ts), so the copy follows VND_RATE / CNY_RATE changes.
import { mainPrice } from './appPrice';
import { CNY_RATE, cnyFormat } from './price';

type Mode = 'rent' | 'sale';

const usdText = (lo: number, hi: number | null, mode: Mode) =>
  `$${lo}${hi ? ` - $${hi}` : ''}${mode === 'rent' ? '/month' : ''}`;

/** zhRange(500, 1200, 'rent') -> "1300万–3150万越南盾/月（约¥3,350–¥8,040）".
 *  perMonth=false drops the "/月" for sentences that already say 月租. */
export function zhRange(lo: number, hi: number, mode: Mode, perMonth = true): string {
  const vnd = mainPrice(usdText(lo, hi, mode), mode === 'sale', 'zh') ?? '';
  const main = perMonth ? vnd : vnd.replace(/\/月$/, '');
  return `${main}（约${cnyFormat(lo * CNY_RATE)}–${cnyFormat(hi * CNY_RATE)}）`;
}

/** zhAmount(500, 'rent') -> "1300万越南盾（约¥3,350）": one figure, no "/月". */
export function zhAmount(usd: number, mode: Mode): string {
  const vnd = (mainPrice(usdText(usd, null, mode), mode === 'sale', 'zh') ?? '').replace(/\/月$/, '');
  return `${vnd}（约${cnyFormat(usd * CNY_RATE)}）`;
}
