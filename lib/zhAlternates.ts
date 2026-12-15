import { OG_DEFAULT_IMAGES } from './ogImage';

// Metadata `alternates` for a /zh page while Chinese is hidden (locales.ts zh live:false):
// a self canonical plus en + x-default only. No zh-Hans and no vi/ko/ru twins point at /zh
// until launch; Task 9 (go-live) adds zh-Hans here and in every other page's hreflang map.
const BASE = 'https://danangmls.com';

export function zhAlternates(zhPath: string, enPath: string) {
  const abs = (p: string) => (p.startsWith('http') ? p : p === '/' ? BASE : `${BASE}${p}`);
  return {
    canonical: abs(zhPath),
    languages: { en: abs(enPath), 'x-default': abs(enPath) },
  };
}

/** openGraph for a /zh page with no image of its own. A page-level openGraph REPLACES the
 *  root layout's (it is not merged), so setting only `locale` would drop og:image. */
export const ZH_OPEN_GRAPH = {
  siteName: 'DanangMLS',
  type: 'website' as const,
  locale: 'zh_CN',
  images: OG_DEFAULT_IMAGES,
};
