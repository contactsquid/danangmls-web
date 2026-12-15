// Price badge for a Video Tours card (components/VideoTours.tsx). Video tours are rentals and the
// stored price is the YouTube card's dollar text ("$1,075", "$1,075/month"). en/vi/ko/ru keep the
// dollar badge they have always shown ("$1,075" + the locale's /mo label); zh shows the same
// dong + yuan pair the listing cards use (lib/appPrice.ts).
import { mainPrice, refPrice } from './appPrice';
import type { Lang } from './translations';

export interface VideoTourPrice {
  /** Big badge text. */
  main: string;
  /** Small suffix inside the badge ("/mo", "/月"). */
  perMonth: string;
  /** Reference price under the badge (zh only); '' otherwise. */
  ref: string;
}

const PER_MONTH: Record<Lang, string> = { en: '/mo', vi: '/tháng', ko: '/월', ru: '/мес', zh: '/月' };

export function videoTourPrice(price: string | null | undefined, lang: Lang): VideoTourPrice | null {
  const amount = price?.match(/\$?\s*[\d,]+/)?.[0]?.replace(/^\$?\s*/, '$');
  if (!amount) return null;
  if (lang === 'zh') {
    const usd = `${amount}/month`;
    const main = mainPrice(usd, false, 'zh');
    if (main) return { main: main.replace(/\/月$/, ''), perMonth: '/月', ref: refPrice(usd, false, 'zh') };
  }
  return { main: amount, perMonth: PER_MONTH[lang] ?? '/mo', ref: '' };
}
