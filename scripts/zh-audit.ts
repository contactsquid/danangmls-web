/**
 * Rendered-text audit for the /zh locale.
 *
 *   npx tsx scripts/zh-audit.ts [baseUrl]        (default http://localhost:3111)
 *
 * Fetches a fixed set of /zh pages, extracts the visible text nodes and
 * alt/title/placeholder/aria-label values, and reports:
 *   - furniture English: UI text still in English (a Task 7 worklist),
 *   - off-locale links: same-site links that leave /zh,
 *   - untranslated listing text: listing title/body that fell back to English
 *     because the sheet has no Zh Title / Zh Text yet. Reported, never fails.
 * Exit 1 if any furniture English or off-locale link remains.
 *
 * No HTML parser dependency is available, so this uses a small tokenizer over
 * the server-rendered HTML (well-formed React output). Listing title/body
 * nodes are identified by the `data-listing-text` attribute that
 * ListingCard and ListingDetail put on them.
 */

const BASE = (process.argv[2] || 'http://localhost:3111').replace(/\/$/, '');

// Proper names that are English in the source data and are not translated.
// Extend freely; matching is case-insensitive on whole words/phrases.
const ALLOWLIST: string[] = [
  'DanangMLS', 'danangmls.com', 'WhatsApp', 'Zalo', 'Facebook', 'YouTube', 'Google', 'MLS',
  'Telegram', 'Instagram', 'TikTok', 'Da Nang', 'Hoi An', 'Vietnam',
  // Buildings / projects (English in the source data)
  'Sun Cosmo', 'Monarchy', 'Sam Towers', 'Panoma', 'Hiyori', 'Masteri', 'Le Gia',
  'Vinhomes', 'Sun Ponte', 'Alphanam', 'Azura', 'Fusion Suites', 'Mikazuki',
  'Luxury Apartment', 'The Royal', 'Euro Village', 'Ocean View',
  'Sun Grand City', 'Danang Plaza',
];

// Same-site hrefs that legitimately stay outside /zh.
const OFF_LOCALE_OK = [/^\/account(\/|$|\?)/, /^\/api\//, /^\/_next\//];
const EXTERNAL_OK = /^(https?:\/\/(?!(www\.)?danangmls\.com)|tel:|mailto:|sms:|javascript:|#|data:)/i;

const SITE_HOSTS = /^https?:\/\/(www\.)?danangmls\.com/i;
const CJK = /[\u3400-\u9fff]/;
const ENGLISH = /[A-Za-z]{3,}(?:\s+[A-Za-z]{2,})+/;

interface TextNode { text: string; listing: boolean; where: string }
interface Link { href: string; inSwitcher: boolean }

const VOID = new Set(['area', 'base', 'br', 'col', 'embed', 'hr', 'img', 'input', 'link', 'meta', 'source', 'track', 'wbr']);

function decode(s: string): string {
  return s
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(parseInt(d, 10)))
    .replace(/&nbsp;/g, ' ').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
}

function parseAttrs(src: string): Record<string, string> {
  const out: Record<string, string> = {};
  const re = /([^\s=\/"'<>]+)(?:\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'>]+)))?/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) out[m[1].toLowerCase()] = decode(m[2] ?? m[3] ?? m[4] ?? '');
  return out;
}

function extract(html: string): { nodes: TextNode[]; links: Link[] } {
  // Drop non-visible blocks. <head> holds metadata and JSON-LD, none of it visible text.
  html = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|noscript)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<head\b[\s\S]*?<\/head\s*>/i, '');
  const nodes: TextNode[] = [];
  const links: Link[] = [];
  const stack: { tag: string; listing: boolean; switcher: boolean }[] = [];
  const tagRe = /<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|<![^>]*>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(html))) {
    if (m[4] !== undefined) {
      const text = decode(m[4]).replace(/\s+/g, ' ').trim();
      if (text) {
        const top = stack[stack.length - 1];
        nodes.push({ text, listing: !!top?.listing, where: 'text' });
      }
      continue;
    }
    if (m[2] === undefined) continue; // <!DOCTYPE ...>
    const closing = m[1] === '/';
    const tag = m[2].toLowerCase();
    if (closing) {
      for (let i = stack.length - 1; i >= 0; i--) {
        if (stack[i].tag === tag) { stack.length = i; break; }
      }
      continue;
    }
    const attrs = parseAttrs(m[3].replace(/\/\s*$/, ''));
    const parent = stack[stack.length - 1];
    const listing = !!parent?.listing || 'data-listing-text' in attrs;
    const switcher = !!parent?.switcher || attrs['data-lang-switcher'] !== undefined;
    for (const a of ['alt', 'title', 'placeholder', 'aria-label']) {
      const v = attrs[a]?.replace(/\s+/g, ' ').trim();
      if (v) nodes.push({ text: v, listing, where: a });
    }
    if (tag === 'a' && attrs.href !== undefined) {
      links.push({ href: attrs.href, inSwitcher: switcher || attrs.hreflang !== undefined });
    }
    if (!VOID.has(tag) && !/\/\s*>$/.test(m[0])) stack.push({ tag, listing, switcher });
  }
  return { nodes, links };
}

const allowRe = (extra: string[]) => {
  const words = [...ALLOWLIST, ...extra].filter(Boolean).sort((a, b) => b.length - a.length)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  return new RegExp(`(?<![A-Za-z])(?:${words.join('|')})(?![A-Za-z])`, 'gi');
};

function isEnglish(text: string, allow: RegExp): boolean {
  const stripped = text
    .replace(allow, ' ')
    .replace(/https?:\/\/\S+|\b[\w.-]+@[\w.-]+\b|\b[\w-]+\.(?:com|net|vn|org)\S*/gi, ' ');
  return ENGLISH.test(stripped);
}

async function get(path: string): Promise<string> {
  const res = await fetch(BASE + path, { redirect: 'follow' });
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
  return res.text();
}

function firstMatch(html: string, re: RegExp): string | undefined {
  return re.exec(html)?.[1];
}

// Agent display names come from the rendered directory cards
// (components/AgentsDirectoryView.tsx: <p class="font-semibold text-slate-900 truncate">).
function agentNames(html: string): string[] {
  const names = new Set<string>();
  const re = /<p class="font-semibold text-slate-900 truncate">([^<]+)<\/p>/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(html))) names.add(decode(m[1]).trim());
  return [...names];
}

async function main() {
  // Slugs come from the first card links on the grid pages.
  const rentGrid = await get('/zh/for-rent');
  const saleGrid = await get('/zh/for-sale');
  const rentSlug = firstMatch(rentGrid, /href="(\/zh\/listing\/[^"]+)"/);
  const saleSlug = firstMatch(saleGrid, /href="(\/zh\/listing\/[^"]+)"/);
  const agentsHtml = await get('/zh/agents');
  const agentHref = firstMatch(agentsHtml, /href="(\/zh\/agent\/[^"]+)"/);
  const names = agentNames(agentsHtml);

  const pages: string[] = [
    '/zh', '/zh/for-rent', '/zh/for-sale',
    '/zh/for-rent/hai-chau', '/zh/for-rent/apartment', '/zh/for-rent/hai-chau/apartment',
    ...(rentSlug ? [rentSlug] : []), ...(saleSlug ? [saleSlug] : []),
    '/zh/agents', ...(agentHref ? [agentHref] : []),
    '/zh/about', '/zh/knowledge', '/zh/contact', '/zh/privacy-policy', '/zh/terms',
  ];
  if (!rentSlug) console.log('WARN: no rental listing link found on /zh/for-rent');
  if (!saleSlug) console.log('WARN: no sale listing link found on /zh/for-sale');
  // A missing agent card/profile means that page was not audited: fail rather than pass silently.
  let coverageGap = !rentSlug || !saleSlug || !agentHref;
  if (!agentHref) console.log('WARN: no agent profile link found on /zh/agents (no agents rendered; profile page NOT audited)');

  const allow = allowRe(names);
  console.log(`zh audit against ${BASE}`);
  console.log(`agent names allowlisted from /zh/agents: ${names.length}`);

  const rows: { page: string; furniture: number; links: number; listing: number }[] = [];
  let fail = coverageGap;

  for (const page of pages) {
    let html: string;
    try { html = await get(page); } catch (e) {
      console.log(`\n=== ${page}\n  FETCH FAILED: ${(e as Error).message}`);
      rows.push({ page, furniture: -1, links: -1, listing: -1 });
      fail = true;
      continue;
    }
    const { nodes, links } = extract(html);
    const furniture: string[] = [];
    const listingEn: string[] = [];
    const seen = new Set<string>();
    for (const n of nodes) {
      if (!isEnglish(n.text, allow)) continue;
      // A listing node with any Chinese in it was translated (the Latin left
      // over is a street or building name); only all-English nodes fell back.
      if (n.listing && CJK.test(n.text)) continue;
      const key = `${n.listing}|${n.where}|${n.text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const label = n.where === 'text' ? n.text : `[${n.where}] ${n.text}`;
      (n.listing ? listingEn : furniture).push(label);
    }
    const off: string[] = [];
    const offSeen = new Set<string>();
    for (const l of links) {
      let href = l.href;
      if (EXTERNAL_OK.test(href)) continue;
      href = href.replace(SITE_HOSTS, '') || '/';
      if (!href.startsWith('/') || href.startsWith('//')) continue;
      if (/^\/zh(\/|$|\?|#)/.test(href)) continue;
      if (OFF_LOCALE_OK.some((re) => re.test(href))) continue;
      if (l.inSwitcher) continue;
      if (offSeen.has(href)) continue;
      offSeen.add(href);
      off.push(href);
    }
    console.log(`\n=== ${page}`);
    console.log(`  furniture English: ${furniture.length}`);
    furniture.slice(0, 10).forEach((s) => console.log(`    - ${s.slice(0, 140)}`));
    console.log(`  off-locale links: ${off.length}`);
    off.slice(0, 10).forEach((s) => console.log(`    - ${s}`));
    console.log(`  untranslated listing text: ${listingEn.length}`);
    listingEn.slice(0, 3).forEach((s) => console.log(`    - ${s.slice(0, 100)}`));
    rows.push({ page, furniture: furniture.length, links: off.length, listing: listingEn.length });
    if (furniture.length || off.length) fail = true;
  }

  console.log('\n=== Totals');
  console.log('page\tfurniture\toff-locale\tuntranslated-listing');
  for (const r of rows) console.log(`${r.page}\t${r.furniture}\t${r.links}\t${r.listing}`);
  const sum = (k: 'furniture' | 'links' | 'listing') => rows.reduce((a, r) => a + Math.max(0, r[k]), 0);
  console.log(`TOTAL\t${sum('furniture')}\t${sum('links')}\t${sum('listing')}`);
  console.log(fail ? '\nFAIL' : '\nPASS');
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(2); });
