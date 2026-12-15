import { OG_DEFAULT_IMAGES } from './ogImage';

const BASE = 'https://danangmls.com';
const abs = (p: string) => (p.startsWith('http') ? p : p === '/' ? BASE : `${BASE}${p}`);
const under = (prefix: string, enPath: string) => (enPath === '/' ? prefix : `${prefix}${enPath}`);

/** Full hreflang set (en, vi, ko, ru, zh-Hans + x-default) for a page that has a twin in every
 *  language under the same English-path words (home, for-rent, for-sale, listing). `viPath` is the
 *  Vietnamese twin, whose path words differ. Every language's page uses this one map, so the
 *  return links Google requires always match. */
export function fullAlternates(canonicalPath: string, enPath: string, viPath: string) {
  return {
    canonical: abs(canonicalPath),
    languages: {
      en: abs(enPath),
      vi: abs(viPath),
      ko: abs(under('/ko', enPath)),
      ru: abs(under('/ru', enPath)),
      'zh-Hans': abs(under('/zh', enPath)),
      'x-default': abs(enPath),
    },
  };
}

/** Metadata `alternates` for a /zh page (self canonical + the full twin set). */
export function zhAlternates(zhPath: string, enPath: string, viPath?: string) {
  if (viPath) return fullAlternates(zhPath, enPath, viPath);
  return {
    canonical: abs(zhPath),
    languages: { en: abs(enPath), 'zh-Hans': abs(zhPath), 'x-default': abs(enPath) },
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
