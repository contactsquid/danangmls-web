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
 *     because the sheet has no Zh Title / Zh Text yet. Reported per page; on the
 *     grid pages (/zh/for-rent, /zh/for-sale and their facet pages) the share of
 *     listing-card TITLES that are English is gated: over 10% fails.
 * Exit 1 if any furniture English or off-locale link remains, a grid page's
 * English card-title share exceeds 10%, or a sampled page could not be audited.
 *
 * Only server-rendered HTML is audited (what a crawler gets from a plain GET).
 * Text a client component adds after hydration is not seen. <head> title and
 * meta descriptions, og/twitter title/description and <html lang> are audited;
 * JSON-LD and other scripts are not.
 *
 * No HTML parser dependency is available, so this uses a small tokenizer over
 * the server-rendered HTML (well-formed React output). Listing title/body
 * nodes are identified by the `data-listing-text` attribute that
 * ListingCard and ListingDetail put on them.
 */

import { POPULAR_BUILDINGS, buildingSlug } from '../lib/buildingDefs';
import { NEIGHBORHOODS } from '../lib/neighborhoods';
import { FOREIGN_APPROVED_BUILDINGS, FOREIGN_NOT_APPROVED } from '../lib/foreignEligibleBuildings';
import coords from '../lib/geo/coords.json';
import { readFileSync } from 'node:fs';

const BASE = (process.argv[2] || 'http://localhost:3111').replace(/\/$/, '');

// Proper names only. Generic English phrases must NOT go here: they would hide
// real furniture. Building/project names, Vietnamese ward and street names and
// agent names are loaded from the repo's own data in loadNameAllowlist().
const BRANDS: string[] = [
  'DanangMLS', 'danangmls.com', 'WhatsApp', 'Zalo', 'Facebook', 'YouTube', 'Google', 'MLS',
  'Telegram', 'Instagram', 'TikTok', 'Danang', // 'Danang' = logo wordmark
  // Language names in the switcher are shown in their own language.
  'English', 'Tiếng Việt',
  // The site operator's business name (About page copy).
  'Da Nang Homes',
  // Currency/unit codes shown verbatim next to Chinese units.
  'VND', 'USD', 'CNY',
  // Service providers named in the privacy policy (company/product names).
  'Vercel', 'Supabase', 'Cloudflare',
  // The standard loanword for browser cookies in Chinese privacy policies.
  'Cookie',
];
// Distinctive developer/project brands used on their own in zh copy (not generic words).
const BRAND_TOKENS: string[] = [
  'The Estuary', // former English project name of Tuyên Sơn high-rise, kept as a proper name ("原 The Estuary")
  'FPT', // FPT Corporation: "FPT 城开发区", "FPT 大学" in the Ngu Hanh Son district copy
];
// Extra building/project names that are English in the source data but are not
// in lib/buildingDefs.ts. Extend as the worklist shows them.
const EXTRA_BUILDINGS: string[] = ['Sun Cosmo', 'Monarchy'];
// Vietnamese place names kept in Latin script (ruling) that are not wards in lib/neighborhoods.ts.
const EXTRA_PLACES: string[] = ['Tuyên Sơn']; // Tuyên Sơn: Hai Chau riverside area, in the Masteri Rivera official name

const fold = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd').replace(/Đ/g, 'D');

function loadNameAllowlist(): { names: string[]; counts: Record<string, number> } {
  const wards = Object.values(NEIGHBORHOODS).flat();
  // Foreign-ownership building list: the badge tooltip and buyer guide name these
  // ("FPT Plaza 已获批…"). Names only: `search`/`officialName` hold generic words and
  // English descriptions. Distinctive brand tokens are listed by hand in BRAND_TOKENS.
  const foreign = [
    ...FOREIGN_APPROVED_BUILDINGS.map((b) => b.name),
    ...FOREIGN_NOT_APPROVED.map((b) => b.name),
    ...BRAND_TOKENS,
  ];
  const buildings = [...POPULAR_BUILDINGS.map((b) => b.name), ...foreign];
  // coords.json streets are keyed "District|street name" (already diacritic-free, lowercase).
  const streets = Object.keys((coords as { streets: Record<string, unknown> }).streets).map((k) => k.split('|')[1]);
  const buildingCoords = Object.keys((coords as { buildings: Record<string, unknown> }).buildings);
  const out = [...BRANDS, ...EXTRA_BUILDINGS, ...EXTRA_PLACES, ...buildings, ...buildingCoords, ...wards, ...streets];
  return { names: out, counts: { brands: BRANDS.length, buildings: buildings.length + buildingCoords.length + EXTRA_BUILDINGS.length, wards: wards.length, streets: streets.length } };
}

// Same-site hrefs that legitimately stay outside /zh.
const OFF_LOCALE_OK = [/^\/account(\/|$|\?)/, /^\/api\//, /^\/_next\//];
const EXTERNAL_OK = /^(https?:\/\/(?!(www\.)?danangmls\.com)|tel:|mailto:|sms:|javascript:|#|data:)/i;

const SITE_HOSTS = /^https?:\/\/(www\.)?danangmls\.com/i;
const CJK = /[\u3400-\u9fff]/;
const ENGLISH = /[A-Za-z]{3,}(?:\s+[A-Za-z]{2,})+/;

interface TextNode { text: string; listing: boolean; where: string; raw?: boolean; cardHref?: string }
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
  const headNodes: TextNode[] = [];
  const lang = /<html\b[^>]*?\blang="([^"]*)"/i.exec(html)?.[1];
  if (!lang || !/^zh/i.test(lang)) headNodes.push({ text: `<html lang="${lang ?? ''}"> is not zh`, listing: false, where: 'lang', raw: true });
  const head = /<head\b[\s\S]*?<\/head\s*>/i.exec(html)?.[0] ?? '';
  const t = /<title\b[^>]*>([\s\S]*?)<\/title>/i.exec(head)?.[1];
  if (t) headNodes.push({ text: decode(t).replace(/\s+/g, ' ').trim(), listing: false, where: 'title' });
  for (const mt of head.matchAll(/<meta\b((?:"[^"]*"|'[^']*'|[^>"'])*)>/gi)) {
    const a = parseAttrs(mt[1]);
    const key = (a.name || a.property || '').toLowerCase();
    if (['description', 'og:title', 'og:description', 'twitter:title', 'twitter:description'].includes(key) && a.content) {
      headNodes.push({ text: a.content.replace(/\s+/g, ' ').trim(), listing: false, where: `meta ${key}` });
    }
  }
  // Drop non-visible blocks. <head> is audited above; JSON-LD and scripts are not.
  html = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|noscript)\b[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<head\b[\s\S]*?<\/head\s*>/i, '');
  const nodes: TextNode[] = [];
  const links: Link[] = [];
  // cardHref: set inside a listing card's title link (<a data-listing-text href="/zh/listing/...">).
  const stack: { tag: string; listing: boolean; switcher: boolean; cardHref?: string }[] = [];
  const tagRe = /<(\/?)([a-zA-Z][\w:-]*)((?:"[^"]*"|'[^']*'|[^>"'])*)>|<![^>]*>|([^<]+)/g;
  let m: RegExpExecArray | null;
  while ((m = tagRe.exec(html))) {
    if (m[4] !== undefined) {
      const text = decode(m[4]).replace(/\s+/g, ' ').trim();
      if (text) {
        const top = stack[stack.length - 1];
        nodes.push({ text, listing: !!top?.listing, where: 'text', cardHref: top?.cardHref });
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
    const cardHref = tag === 'a' && 'data-listing-text' in attrs && /^\/zh\/listing\//.test(attrs.href ?? '')
      ? attrs.href : parent?.cardHref;
    if (!VOID.has(tag) && !/\/\s*>$/.test(m[0])) stack.push({ tag, listing, switcher, cardHref });
  }
  return { nodes: [...headNodes, ...nodes], links };
}

const allowRe = (names: string[]) => {
  const words = names.map(fold).filter((w) => w.length > 1).sort((a, b) => b.length - a.length)
    .map((w) => w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+'));
  return new RegExp(`(?<![A-Za-z])(?:${words.join('|')})(?![A-Za-z])`, 'gi');
};

const CJK_ADJACENT_LATIN = /[\u3400-\u9fff][\s]*[A-Za-z]{3,}|[A-Za-z]{3,}[\s]*[\u3400-\u9fff]/;

function isEnglish(text: string, allow: RegExp): boolean {
  // Fold diacritics so "Mỹ An" matches the "My An" allowlist entry.
  const stripped = fold(text)
    .replace(/https?:\/\/\S+|\b[\w.-]+@[\w.-]+\b|\b[\w-]+\.(?:com|net|vn|org|homes)\S*/gi, ' ')
    .replace(allow, ' ');
  if (ENGLISH.test(stripped)) return true;                      // prose: 2+ Latin words
  const words = stripped.match(/[A-Za-z]+/g) ?? [];
  // Short node: any remaining Latin word of 3+ letters ("Search", "Price").
  if (words.length <= 3 && words.some((w) => w.length >= 3)) return true;
  // A Latin word glued to Chinese ("出租 Studio").
  return CJK_ADJACENT_LATIN.test(stripped);
}

// Listing-card titles on a grid page: one entry per card title link, English when it has no
// Chinese at all and reads as English (a title made only of allowlisted names is not counted).
const MAX_EN_TITLE_SHARE = 0.10;
function cardTitles(html: string, allow: RegExp): { href: string; english: boolean }[] {
  const byHref = new Map<string, string>();
  for (const n of extract(html).nodes) {
    if (n.where !== 'text' || !n.cardHref) continue;
    byHref.set(n.cardHref, `${byHref.get(n.cardHref) ?? ''} ${n.text}`.trim());
  }
  return [...byHref].map(([href, text]) => ({ href, english: !CJK.test(text) && isEnglish(text, allow) }));
}
const isGridPage = (p: string) => /^\/zh\/for-(rent|sale)(\/|$)/.test(p);

async function get(path: string): Promise<string> {
  const res = await fetch(BASE + path, { redirect: 'follow' });
  if (!res.ok) throw new Error(`${path} -> HTTP ${res.status}`);
  const finalPath = new URL(res.url).pathname;
  const zhRequest = path === '/zh' || path.startsWith('/zh/');
  if (zhRequest && finalPath !== '/zh' && !finalPath.startsWith('/zh/')) throw new Error(`${path} redirected off-locale to ${finalPath}`);
  return res.text();
}

function firstMatch(html: string, re: RegExp): string | undefined {
  return re.exec(html)?.[1];
}

// Agent display names. Source of truth is the table the agents page reads
// (lib/agents.ts: Supabase view `agent_public`), fetched with the public anon
// key from the environment or the gitignored .env.local (never printed). The
// names rendered on /zh/agents and the agent profile are added too, as a
// fallback for when the REST read is unavailable.
function envVar(name: string): string | undefined {
  if (process.env[name]) return process.env[name];
  try {
    const m = new RegExp(`^${name}=(.*)$`, 'm').exec(readFileSync('.env.local', 'utf8'));
    return m?.[1].trim().replace(/^["']|["']$/g, '');
  } catch { return undefined; }
}

async function agentNamesFromSource(): Promise<string[]> {
  const url = envVar('NEXT_PUBLIC_SUPABASE_URL'); const key = envVar('NEXT_PUBLIC_SUPABASE_ANON_KEY');
  if (!url || !key) { console.log('WARN: no Supabase env; agent names only from rendered pages'); return []; }
  try {
    const res = await fetch(`${url}/rest/v1/agent_public?select=display_name&limit=1000`, { headers: { apikey: key, Authorization: `Bearer ${key}` } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    // display_name only. workplace/bio are free text (agent-entered user data): never allowlisted;
    // Task 7 marks them data-listing-text so they report as untranslated, not furniture.
    return ((await res.json()) as { display_name?: string }[]).map((r) => (r.display_name ?? '').trim()).filter(Boolean);
  } catch (e) { console.log(`WARN: agent_public read failed (${(e as Error).message})`); return []; }
}

// Rendered agent names: link text of every /zh/agent/<slug> anchor plus avatar alts.
function agentNamesRendered(html: string): string[] {
  const names = new Set<string>();
  for (const n of extract(html).nodes) if (n.where === 'text' && n.text.length < 60 && !CJK.test(n.text)) names.add(n.text);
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
  const sourceNames = await agentNamesFromSource();
  // Rendered fallback: text of directory cards only (anchors to profiles), not furniture.
  const cardNames = new Set<string>();
  for (const m of agentsHtml.matchAll(/<a\b[^>]*href="\/zh\/agent\/[^"]+"[^>]*>([\s\S]*?)<\/a>/g)) {
    for (const n of agentNamesRendered(m[1])) cardNames.add(n);
  }
  // The rendered fallback is used ONLY when the data source is unreachable: card text includes
  // UI labels, which would otherwise be allowlisted as 'names'.
  const names = sourceNames.length ? [...new Set(sourceNames)] : [...cardNames];

  // A building facet: the first popular-building page the rent grid links to (slugs from lib/buildingDefs.ts).
  const buildingSlugs = new Set(POPULAR_BUILDINGS.map((b) => buildingSlug(b.name)));
  const buildingHref = [...rentGrid.matchAll(/href="(\/zh\/for-rent\/([a-z0-9-]+))"/g)]
    .find((m) => buildingSlugs.has(m[2]))?.[1];
  if (!buildingHref) console.log('WARN: no building facet link found on /zh/for-rent (building facet NOT audited)');

  const pages: string[] = [
    '/zh', '/zh/for-rent', '/zh/for-sale',
    '/zh/for-rent/hai-chau', '/zh/for-rent/apartment', '/zh/for-rent/hai-chau/apartment',
    '/zh/for-sale/hai-chau', '/zh/for-sale/apartment', '/zh/for-sale/hai-chau/apartment',
    // One bedroom facet, one building facet, one foreign-buyer facet (lib/facets.ts slugs).
    '/zh/for-rent/2-bedrooms', ...(buildingHref ? [buildingHref] : []), '/zh/for-sale/foreign-buyer-eligible',
    ...(rentSlug ? [rentSlug] : []), ...(saleSlug ? [saleSlug] : []),
    '/zh/agents', ...(agentHref ? [agentHref] : []),
    '/zh/about', '/zh/knowledge', '/zh/contact', '/zh/privacy-policy', '/zh/terms',
  ];
  if (!rentSlug) console.log('WARN: no rental listing link found on /zh/for-rent');
  if (!saleSlug) console.log('WARN: no sale listing link found on /zh/for-sale');
  // Agent profile coverage is judged against English: a site with no agent profiles at all
  // (en /agents renders no /agent/ link) passes only if zh /agents shows the explicit empty
  // state (data-empty-state in AgentsDirectoryView). If en has profiles and zh has none, fail.
  const enAgentsHtml = await get('/agents');
  const enHasAgents = /href="\/agent\/[^"]+"/.test(enAgentsHtml);
  const zhEmptyState = /data-empty-state/.test(agentsHtml);
  let agentGap = false;
  if (agentHref) {
    // audited below
  } else if (enHasAgents) {
    agentGap = true;
    console.log('WARN: /agents lists agent profiles but /zh/agents renders none (profile page NOT audited)');
  } else if (zhEmptyState) {
    console.log('agent profile: N/A (site has 0 agents)');
  } else {
    agentGap = true;
    console.log('WARN: no agents on /agents or /zh/agents, and /zh/agents shows no empty state (data-empty-state)');
  }
  // A missing card/profile means that page was not audited: fail rather than pass silently.
  const coverageGap = !rentSlug || !saleSlug || agentGap || !buildingHref;

  const lists = loadNameAllowlist();
  const allow = allowRe([...lists.names, ...names]);

  // A listing WITHOUT a Zh Title, if the grids link one: its page shows the English fallback.
  const untitled = [...cardTitles(rentGrid, allow), ...cardTitles(saleGrid, allow)].find((c) => c.english)?.href;
  if (untitled) pages.splice(pages.indexOf('/zh/agents'), 0, untitled);
  const untitledNote = untitled
    ? `listing without zh_title: ${untitled}`
    : 'listing without zh_title: none linked from /zh/for-rent or /zh/for-sale (every server-rendered card title is Chinese)';
  console.log(`zh audit against ${BASE}`);
  console.log(untitledNote);
  console.log(`allowlist: agents ${names.length} (source ${sourceNames.length}, rendered cards ${cardNames.size}), ${Object.entries(lists.counts).map(([k, v]) => `${k} ${v}`).join(', ')}`);

  const rows: { page: string; furniture: number; links: number; listing: number; titles: string }[] = [];
  let fail = coverageGap;

  for (const page of pages) {
    let html: string;
    try { html = await get(page); } catch (e) {
      console.log(`\n=== ${page}\n  FETCH FAILED: ${(e as Error).message}`);
      rows.push({ page, furniture: -1, links: -1, listing: -1, titles: '-' });
      fail = true;
      continue;
    }
    const { nodes, links } = extract(html);
    const furniture: string[] = [];
    const listingEn: string[] = [];
    const seen = new Set<string>();
    // Listing text (translated or not) echoes into <title>/meta and attributes on listing pages:
    // a head/attribute node that contains any listing node's opening (>= 12 chars) is listing text.
    const listingProbe = nodes.filter((n) => n.listing && n.text.length >= 12).map((n) => n.text.slice(0, 30));
    for (const n of nodes) {
      if (!n.raw && !isEnglish(n.text, allow)) continue;
      if (!n.listing && n.where !== 'text' && listingProbe.some((p) => n.text.includes(p))) n.listing = true;
      // A listing node with any Chinese in it was translated (the Latin left
      // over is a street or building name); only all-English nodes fell back.
      if (n.listing && CJK.test(n.text)) continue;
      const key = `${n.listing}|${n.where}|${n.text}`;
      if (seen.has(key)) continue;
      seen.add(key);
      const label = n.where === 'text' ? n.text : n.raw ? n.text : `[${n.where}] ${n.text}`;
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
    let titles = '-';
    if (isGridPage(page)) {
      const cards = cardTitles(html, allow);
      const en = cards.filter((c) => c.english).length;
      const share = cards.length ? en / cards.length : 0;
      titles = cards.length ? `${en}/${cards.length} (${(share * 100).toFixed(1)}%)` : '0 cards';
      const over = share > MAX_EN_TITLE_SHARE;
      console.log(`  English card titles: ${titles}${over ? ` OVER ${MAX_EN_TITLE_SHARE * 100}%` : ''}`);
      if (over) fail = true;
      // The main hubs always have cards; 0 there means card detection broke, so the gate would be silent.
      if (!cards.length && /^\/zh\/for-(rent|sale)$/.test(page)) {
        console.log('  FAIL: no listing cards detected on a hub page (card markup changed?)');
        fail = true;
      }
    }
    rows.push({ page, furniture: furniture.length, links: off.length, listing: listingEn.length, titles });
    if (furniture.length || off.length) fail = true;
  }

  console.log('\n=== Totals');
  console.log('page\tfurniture\toff-locale\tuntranslated-listing\tEnglish-card-titles');
  for (const r of rows) console.log(`${r.page}\t${r.furniture}\t${r.links}\t${r.listing}\t${r.titles}`);
  const sum = (k: 'furniture' | 'links' | 'listing') => rows.reduce((a, r) => a + Math.max(0, r[k]), 0);
  console.log(`TOTAL\t${sum('furniture')}\t${sum('links')}\t${sum('listing')}`);
  console.log(fail ? '\nFAIL' : '\nPASS');
  process.exit(fail ? 1 : 0);
}

main().catch((e) => { console.error(e); process.exit(2); });
