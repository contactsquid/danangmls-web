import { pinPrice } from '../appPrice';

type Lang = 'en' | 'vi' | 'ko' | 'ru';

/** The price as a map pin label, in dong like the LotusMLS app: "17 M" / "6.9 B", vi "17 tr" / "6,9 tỷ".
 *  Null when the price has no number. (See lib/appPrice.ts.) */
export function shortPrice(price: string, lang: Lang): string | null {
  return pinPrice(price, lang);
}
