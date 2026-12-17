import https from 'node:https';
import { createGunzip, createInflate, createBrotliDecompress } from 'node:zlib';
import { Listing } from './types';
import { detectNeighborhood } from './neighborhoods';
import { extractPriceFromText } from './price';
import { normalizeVnPhone } from './agentContact';
import { placeListing } from './geo/placement';
import { resolveLocation, geoLadderOn } from './geo/resolveLocation';
import { stripPromptEcho } from './promptEcho';
import { stripAgentPhones } from './agentPhones';
import { canonicalType, RENT_TYPES, SALE_TYPES } from './propertyTypes';
import { isForeignEligible, detectForeignApprovedBuilding, isFromForeignEligibleGroup, passesForeignOwnershipRules, namesNotApprovedBuilding } from './foreignEligibleBuildings';

const SPREADSHEET_ID = '14hGuwUcb308n3h1ODyby97WqHa7uRUyyYAKMHgWnyUE';
// Using the plain /export CSV endpoint (keyed by gid), NOT /gviz/tq?tqx=out:csv.
// 2026-08-11: found gviz serves a STALE cached snapshot for this spreadsheet —
// confirmed via direct Sheets API vs both endpoints that /export is always live
// while gviz can sit stuck on an old snapshot (missing/blank Date column for
// newly-added listings for a long, unpredictable stretch). See
// danang-listing-relative-time.md for the full diagnosis.
const CSV_RENTALS   = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/export?format=csv&gid=0`;          // Sheet1
const CSV_FORSALE   = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/export?format=csv&gid=1177098199`; // For Sale

// Module-level cache: CSVs are fetched once per Node.js process (i.e. once per build).
// Both sheets exceed Next.js's 2MB fetch-cache limit so without this every statically
// generated page re-fetches the full CSV, overwhelming Google Sheets and dropping connections.
// TTL: 2 minutes (was 10 — lowered 2026-08-13). A brand-new listing wasn't visible to a
// warm instance until its stale CSV snapshot expired; combined with the listing page's
// 1hr ISR revalidate, a first-visit hitting a stale instance got a notFound() cached for
// up to an hour ("new listing 404s" bug, see danang-listing-404-cache-race.md). Shrinking
// this window doesn't eliminate the race but cuts it 5x.
const CACHE_TTL_MS = 2 * 60 * 1000;
const rentalsCache: { value: string | null; at: number } = { value: null, at: 0 };
const forSaleCache: { value: string | null; at: number } = { value: null, at: 0 };

// Parsed-result cache. fetchCSV caches the raw CSV *text*, but parsing that text
// into ~7,600 Listing objects (parseCSV + parseRows) is itself several seconds of
// CPU and ran on EVERY call — and listing detail pages call getListings twice per
// request (generateMetadata + render). Caching the parsed arrays makes warm
// requests skip both fetch AND parse. Same 10-min freshness as the text cache.
// Callers only slice/filter/map (never mutate), so sharing these references is safe.
const rentalsParsed: { value: Listing[] | null; at: number } = { value: null, at: 0 };
const forSaleParsed: { value: Listing[] | null; at: number } = { value: null, at: 0 };

// In-flight de-duplication. When the parsed cache is cold/expired and N requests
// arrive concurrently, without this each would independently fetch 15MB + parse
// ~7,600 objects — multiplying memory N× (this thundering herd is what OOM-crashed
// the old ISR attempt). Sharing a single in-flight promise means only ONE
// fetch+parse runs; the rest await it. This is what makes caching/ISR safe.
let rentalsInFlight: Promise<Listing[]> | null = null;
let forSaleInFlight: Promise<Listing[]> | null = null;

// These CSVs deliberately do NOT go through the global fetch(), because Next
// patches it and both of its caching modes break on a ~10MB body:
//   • cache: 'force-cache' TRUNCATES — measured 2026-09-10 in production it
//     returned 149,288 of 10,086,878 chars (1.48%, 62 rows of 4,206), which is
//     what cut the live site to 58 rentals.
//   • cache: 'no-store' is rejected inside a route that sets `revalidate`
//     (the listing pages use revalidate = 300), which 500'd every detail page.
// Reading the stream directly sidesteps the data cache entirely. The
// module-level cache above is the real cache.
function httpsGetText(url: string, redirectsLeft = 5): Promise<string> {
  return new Promise((resolve, reject) => {
    const req = https.get(url, {
      headers: { 'accept-encoding': 'gzip, deflate, br', 'user-agent': 'danangmls-web' },
    }, (res) => {
      const status = res.statusCode || 0;
      if (status >= 300 && status < 400 && res.headers.location) {
        res.resume();
        if (redirectsLeft <= 0) return reject(new Error('CSV fetch: too many redirects'));
        return resolve(httpsGetText(new URL(res.headers.location, url).toString(), redirectsLeft - 1));
      }
      if (status !== 200) { res.resume(); return reject(new Error(`Failed to fetch CSV: ${status}`)); }

      const enc = String(res.headers['content-encoding'] || '').toLowerCase();
      const stream =
        enc === 'gzip' ? res.pipe(createGunzip()) :
        enc === 'br' ? res.pipe(createBrotliDecompress()) :
        enc === 'deflate' ? res.pipe(createInflate()) :
        res;

      const chunks: Buffer[] = [];
      stream.on('data', (c: Buffer) => chunks.push(c));
      stream.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
      stream.on('error', reject);
    });
    req.on('error', reject);
    req.setTimeout(30_000, () => req.destroy(new Error('CSV fetch timeout')));
  });
}

async function fetchCSV(url: string, cache: { value: string | null; at: number }): Promise<string> {
  if (cache.value !== null && Date.now() - cache.at < CACHE_TTL_MS) return cache.value;
  const text = await httpsGetText(url);
  cache.value = text;
  cache.at = Date.now();
  return cache.value;
}

// ─── Column indices for Sheet1 (Rentals) ─────────────────────────────────────
// If the sheet column order ever changes, update ONLY these constants.
const R = {
  TITLE:    0,
  TEXT:     1,
  PRICE:    2,
  DISTRICT: 3,
  BEDROOMS: 4,
  TYPE:     5,
  AGENT:    6,
  IMG1:     7,
  IMG2:     8,
  IMG3:     9,
  IMG4:     10,
  IMG5:     11,
  CONTACT:  12,
  IMG6:     18,
  IMG7:     19,
  IMG8:     20,
  IMG9:     21,
  IMG10:    22,
  POST_URL: 14,
  DATE:     15,
  MLS_URL:  17,
  MAP_COORDS: 32, // "lat,lng" from the poster's Google Maps link (resolve-map-links.js); '' / 'none' = no usable link
  AGENT_CONTACT: 24, // written by n8n from the RAW post text; surfaced on sub-floor rentals via AgentContact
  VI_TITLE: 25,
  VI_TEXT:  26,
  KO_TITLE: 27, KO_TEXT: 28, RU_TITLE: 29, RU_TEXT: 30,
  ZH_TITLE: 34, ZH_TEXT: 35,
} as const;

// ─── Column indices for the For Sale tab ──────────────────────────────────────
const FS = {
  TITLE:    0,
  TEXT:     1,
  PRICE:    2,
  DISTRICT: 3,
  BEDROOMS: 4,
  TYPE:     5,
  AGENT:    6,
  IMG1:     7,
  IMG2:     8,
  IMG3:     9,
  IMG4:     10,
  IMG5:     11,
  IMG6:     12,
  IMG7:     13,
  IMG8:     14,
  IMG9:     15,
  IMG10:    16,
  CONTACT:  17,
  MLS_URL:  18, // populated by ~/.openclaw/scripts/pin-listing-slugs.js — pins canonical URL so slug stays stable across title re-enrichment
  POST_URL: 19,
  DATE:     20,
  VI_TITLE: 21,
  VI_TEXT:  22,
  KO_TITLE: 23, KO_TEXT: 24, RU_TITLE: 25, RU_TEXT: 26,
  ZH_TITLE: 29, ZH_TEXT: 30,
  MAP_COORDS: 28,
} as const;

// ─── Valid reference data ──────────────────────────────────────────────────────
export const VALID_DISTRICTS = new Set([
  'Hai Chau', 'Thanh Khe', 'Son Tra', 'Ngu Hanh Son',
  'Lien Chieu', 'Cam Le', 'Hoi An', 'Hoa Vang', 'Da Nang',
]);

// The site's property types (lib/propertyTypes.ts). Scraped types are mapped onto
// these when the sheet is read, so search, facets and the forms all agree.
export const VALID_TYPES = new Set<string>([...RENT_TYPES, ...SALE_TYPES]);

// ─── District normalisation ───────────────────────────────────────────────────
const DISTRICT_LIST = ['Hai Chau', 'Thanh Khe', 'Son Tra', 'Ngu Hanh Son', 'Lien Chieu', 'Cam Le', 'Hoi An', 'Hoa Vang'] as const;

// Vietnamese-accented → English equivalents
const DISTRICT_VN: Record<string, string> = {
  'Hải Châu': 'Hai Chau',
  'Thanh Khê': 'Thanh Khe',
  'Sơn Trà': 'Son Tra',
  'Ngũ Hành Sơn': 'Ngu Hanh Son',
  'Liên Chiểu': 'Lien Chieu',
  'Cẩm Lệ': 'Cam Le',
  'Hội An': 'Hoi An',
  'Hòa Vang': 'Hoa Vang',
};

// Known sub-districts → parent district
// NOTE 2026-08-09: 'Hoa Vang' used to be aliased to 'Cam Le' here — that was wrong.
// Hoa Vang is Da Nang's own large rural district (west of the city, Ba Na Hills/hot
// springs area), not a ward of Cam Le. It's now a first-class entry in DISTRICT_LIST
// above instead. Don't re-add it here.
const SUB_DISTRICTS: Record<string, string> = {
  'Hoa Xuan': 'Cam Le',
  'Hoa Minh': 'Lien Chieu',
  'Hoa Khanh': 'Lien Chieu',
  'My An': 'Ngu Hanh Son',
  'An Thuong': 'Ngu Hanh Son',
};

function normalizeDistrict(raw: string): string {
  if (!raw) return 'Not Provided';
  // Exact match
  if ((DISTRICT_LIST as readonly string[]).includes(raw)) return raw;
  // English name appears anywhere in the string (e.g. "Ngu Hanh Son (note...)")
  const eng = DISTRICT_LIST.find(d => raw.includes(d));
  if (eng) return eng;
  // Vietnamese name appears anywhere
  const vn = Object.keys(DISTRICT_VN).find(k => raw.includes(k));
  if (vn) return DISTRICT_VN[vn];
  // Sub-district name appears anywhere
  const sub = Object.keys(SUB_DISTRICTS).find(k => raw.includes(k));
  if (sub) return SUB_DISTRICTS[sub];
  return 'Not Provided';
}

// ─── Helpers ──────────────────────────────────────────────────────────────────
function parseCSV(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], field = '', inQuote = false, i = 0;
  while (i < text.length) {
    const ch = text[i];
    if (inQuote) {
      if (ch === '"' && text[i + 1] === '"') { field += '"'; i += 2; }
      else if (ch === '"') { inQuote = false; i++; }
      else { field += ch; i++; }
    } else {
      if (ch === '"') { inQuote = true; i++; }
      else if (ch === ',') { row.push(field); field = ''; i++; }
      else if (ch === '\r' && text[i + 1] === '\n') { row.push(field); field = ''; rows.push(row); row = []; i += 2; }
      else if (ch === '\n' || ch === '\r') { row.push(field); field = ''; rows.push(row); row = []; i++; }
      else { field += ch; i++; }
    }
  }
  if (field || row.length) { row.push(field); rows.push(row); }
  return rows.filter(r => r.some(c => c.trim()));
}

/** "16.04522,108.22225" → [lat, lng]; anything else ('', 'none') → null. */
function parseMapCoords(v: string): [number, number] | null {
  const m = v.trim().match(/^(-?\d{1,3}\.\d+),\s*(-?\d{1,3}\.\d+)$/);
  return m ? [Number(m[1]), Number(m[2])] : null;
}

function col(row: string[], idx: number): string {
  return (row && row[idx] != null) ? String(row[idx]).trim() : '';
}

/** Whether an image URL is durable enough to display. Facebook CDN URLs expire
 *  within weeks and then return 403, leaving listings with broken/no images.
 *  Only rehosted permanent URLs (images.danang.homes via R2) are reliable, so a
 *  listing is only shown once its photos have been rehosted. The oe= expiry
 *  timestamp on fbcdn URLs is unreliable (reports "valid" for URLs that 403),
 *  so we exclude all fbcdn/facebook URLs rather than trusting the timestamp. */
function isServableImage(url: string): boolean {
  if (!url.startsWith('http')) return false;
  if (url.includes('fbcdn.net') || url.includes('facebook.com')) return false;
  // Guard: extension-less images.danang.homes URLs are corrupt R2 objects (an old
  // rehost bug saved HTML pages as "images" — they render blank). Real R2 photos
  // always end in an image extension. Don't count these as servable.
  if (url.includes('images.danang.homes') && !/\.(jpe?g|png|webp|gif|bmp)(\?|$)/i.test(url)) return false;
  return true;
}

/** Extracts the slug from a stored danangmls.com URL (column R).
 *  Returns the slug string if the URL is valid, otherwise null.
 *  This makes the stored URL the single source of truth — the slug never
 *  drifts even if the title or postUrl is later edited in the sheet. */
function mlsUrlToSlug(storedUrl: string): string | null {
  if (!storedUrl) return null;
  const PREFIX = 'https://danangmls.com/listing/';
  if (!storedUrl.startsWith(PREFIX)) return null;
  const slug = storedUrl.slice(PREFIX.length).trim();
  return slug || null;
}

function slugify(text: string, postUrl: string): string {
  // Hash the postUrl so slugs are stable regardless of row order in the sheet
  let h = 0;
  for (let i = 0; i < postUrl.length; i++) {
    h = (Math.imul(31, h) + postUrl.charCodeAt(i)) >>> 0;
  }
  const suffix = h.toString(36).slice(0, 6) || '0';
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
      .slice(0, 60) + '-' + suffix
  );
}

/** Logs a warning to Vercel function logs when a listing has suspicious data. */
function warnIfBadData(listing: Listing, source: string) {
  if (listing.district && !VALID_DISTRICTS.has(listing.district)) {
    console.warn(`[sheets] Bad district "${listing.district}" in ${source}: "${listing.title.slice(0, 40)}"`);
  }
  if (listing.type && !VALID_TYPES.has(listing.type)) {
    console.warn(`[sheets] Bad type "${listing.type}" in ${source}: "${listing.title.slice(0, 40)}"`);
  }
}

// ─── Data fetchers ────────────────────────────────────────────────────────────
/** Ladder district/ward onto a parsed listing; on any error keep the sheet's values (logged once per parse). */
function applyLadder(listing: Listing, mapPoint: ReturnType<typeof parseMapCoords>): void {
  if (!geoLadderOn()) return;
  try {
    const at = resolveLocation({ title: listing.title, text: listing.text, district: listing.district, mapPoint });
    listing.district = at.district;
    listing.neighborhood = at.neighborhood;
  } catch (e) {
    listing.neighborhood = detectNeighborhood(listing.text, listing.title, listing.district);
    console.error(`[geo-ladder] failed for ${listing.slug}; keeping sheet district`, e);
  }
}

function parseRows(rows: string[][]): Listing[] {
  return rows
    .filter(r => col(r, R.TITLE))
    .reverse()
    .map(r => {
      const title    = col(r, R.TITLE);
      const text     = col(r, R.TEXT);
      const district = col(r, R.DISTRICT);
      const listing: Listing = {
        title,
        text,
        price:        col(r, R.PRICE) || extractPriceFromText(text, false),
        district,
        bedrooms:     col(r, R.BEDROOMS),
        type:         canonicalType(col(r, R.TYPE), false),
        agent:        col(r, R.AGENT),
        images:       [col(r, R.IMG1), col(r, R.IMG2), col(r, R.IMG3), col(r, R.IMG4), col(r, R.IMG5), col(r, R.IMG6), col(r, R.IMG7), col(r, R.IMG8), col(r, R.IMG9), col(r, R.IMG10)].filter(isServableImage),
        contact:      col(r, R.CONTACT),
        postUrl:      col(r, R.POST_URL),
        date:         col(r, R.DATE),
        mlsUrl:       col(r, R.MLS_URL) || col(r, R.POST_URL),
        slug:         mlsUrlToSlug(col(r, R.MLS_URL)) || slugify(title, col(r, R.POST_URL)),
        neighborhood: geoLadderOn() ? '' : detectNeighborhood(text, title, district),
        vi_title:     col(r, R.VI_TITLE),
        vi_text:      col(r, R.VI_TEXT),
        ko_title:     col(r, R.KO_TITLE),
        ko_text:      col(r, R.KO_TEXT),
        ru_title:     col(r, R.RU_TITLE),
        ru_text:      col(r, R.RU_TEXT),
        zh_title:     col(r, R.ZH_TITLE),
        zh_text:      col(r, R.ZH_TEXT),
        agentPhone:   normalizeVnPhone(col(r, R.AGENT_CONTACT)),
        forSale:      false,
      };
      // Leaked enrichment-prompt lines ("1. Translate into English…") — see lib/promptEcho.ts.
      listing.text = stripAgentPhones(stripPromptEcho(listing.text));
      listing.vi_text = stripAgentPhones(stripPromptEcho(listing.vi_text));
      listing.ko_text = stripAgentPhones(stripPromptEcho(listing.ko_text));
      listing.ru_text = stripAgentPhones(stripPromptEcho(listing.ru_text));
      listing.zh_text = stripAgentPhones(stripPromptEcho(listing.zh_text ?? ''));
      const mapPoint = parseMapCoords(col(r, R.MAP_COORDS));
      // The strongest clue (pin, building, street, ward) decides district and ward; the sheet's AI district is the last resort.
      applyLadder(listing, mapPoint);
      Object.assign(listing, placeListing({ ...listing, mapPoint }) ?? {});
      warnIfBadData(listing, 'Sheet1/Rentals');
      return listing;
    })
    // Never show a listing with no servable images — until its photos are
    // rehosted to permanent storage it would render broken. Self-heals once
    // sheet-to-r2 rehosts the row.
    .filter(listing => listing.images.length > 0);
}

/** Newest listing first; rows without a parseable date go last, in their sheet order. */
export function newestFirst(ls: Listing[]): Listing[] {
  const t = (l: Listing) => { const n = Date.parse(l.date); return Number.isNaN(n) ? -Infinity : n; };
  return ls.map((l, i) => ({ l, i, t: t(l) })).sort((a, b) => b.t - a.t || a.i - b.i).map(x => x.l);
}

export async function getListingsFromSheet(): Promise<Listing[]> {
  if (rentalsParsed.value !== null && Date.now() - rentalsParsed.at < CACHE_TTL_MS) {
    return rentalsParsed.value;
  }
  if (rentalsInFlight) return rentalsInFlight;
  rentalsInFlight = (async () => {
    const text = await fetchCSV(CSV_RENTALS, rentalsCache);
    // Newest first by the Date column (a full timestamp on every rental row). Sheet order is NOT
    // listing order: maintain-sheet.js dedupes and rewrites rows, which buried a day-old villa at
    // #6,102 of the grid (2026-10-22). For Sale has always sorted this way (parseForSale).
    const parsed = newestFirst(parseRows(parseCSV(text).slice(1)));
    rentalsParsed.value = parsed;
    rentalsParsed.at = Date.now();
    return parsed;
  })();
  try {
    return await rentalsInFlight;
  } finally {
    rentalsInFlight = null;
  }
}

export async function getForSaleListingsFromSheet(): Promise<Listing[]> {
  if (forSaleParsed.value !== null && Date.now() - forSaleParsed.at < CACHE_TTL_MS) {
    return forSaleParsed.value;
  }
  if (forSaleInFlight) return forSaleInFlight;
  forSaleInFlight = parseForSale();
  try {
    return await forSaleInFlight;
  } finally {
    forSaleInFlight = null;
  }
}

async function parseForSale(): Promise<Listing[]> {
  const text = await fetchCSV(CSV_FORSALE, forSaleCache);
  const rows = parseCSV(text).slice(1);
  const listings = rows
    .filter(r => col(r, FS.TITLE))
    .map(r => {
      const title    = col(r, FS.TITLE);
      const text     = col(r, FS.TEXT);
      const district = normalizeDistrict(col(r, FS.DISTRICT));
      const type     = col(r, FS.TYPE);
      const postUrlForCheck = col(r, FS.POST_URL);
      // Curated foreign-buyer group is trusted for the BUILDING, but still gated by the legal
      // ownership rules (apartment, not land/house/villa/whole-building) — so an agent's off-rule
      // post in the group doesn't get the badge. See passesForeignOwnershipRules().
      const fromCuratedGroup = isFromForeignEligibleGroup(postUrlForCheck) && passesForeignOwnershipRules({ type, title, text })
        && !namesNotApprovedBuilding(title + ' ' + text);   // e.g. an Indochina Riverside unit posted in the group
      const foreignBuilding = isForeignEligible({ type, title, text })
        ? detectForeignApprovedBuilding(title + ' ' + text)
        : null;
      const foreignEligibleFlag = fromCuratedGroup || foreignBuilding !== null;
      const listing: Listing = {
        title,
        text,
        price:        col(r, FS.PRICE) || extractPriceFromText(text, true),
        district,
        bedrooms:     col(r, FS.BEDROOMS),
        type:         canonicalType(type, true),
        agent:        col(r, FS.AGENT),
        images:       [
          col(r, FS.IMG1),  col(r, FS.IMG2),  col(r, FS.IMG3),
          col(r, FS.IMG4),  col(r, FS.IMG5),  col(r, FS.IMG6),
          col(r, FS.IMG7),  col(r, FS.IMG8),  col(r, FS.IMG9),
          col(r, FS.IMG10),
        ].filter(isServableImage),
        contact:      col(r, FS.CONTACT),
        postUrl:      col(r, FS.POST_URL),
        date:         col(r, FS.DATE),
        mlsUrl:       col(r, FS.MLS_URL) || col(r, FS.POST_URL),
        slug:         mlsUrlToSlug(col(r, FS.MLS_URL)) || slugify(title, col(r, FS.POST_URL)),
        neighborhood: geoLadderOn() ? '' : detectNeighborhood(text, title, district),
        vi_title:     col(r, FS.VI_TITLE),
        vi_text:      col(r, FS.VI_TEXT),
        ko_title:     col(r, FS.KO_TITLE),
        ko_text:      col(r, FS.KO_TEXT),
        ru_title:     col(r, FS.RU_TITLE),
        ru_text:      col(r, FS.RU_TEXT),
        zh_title:     col(r, FS.ZH_TITLE),
        zh_text:      col(r, FS.ZH_TEXT),
        forSale:      true,
        foreignEligible: foreignEligibleFlag,
        foreignEligibleBuilding: foreignBuilding?.name,
      };
      // Leaked enrichment-prompt lines ("1. Translate into English…") — see lib/promptEcho.ts.
      // …and the scraped agents' own phone/Zalo numbers (lib/agentPhones.ts): For Sale
      // enquiries go to Da Nang Homes. Rentals keep theirs — sub-floor rentals hand
      // the lead to the agent (see ListingDetail).
      listing.text = stripAgentPhones(stripPromptEcho(listing.text));
      listing.vi_text = stripAgentPhones(stripPromptEcho(listing.vi_text));
      listing.ko_text = stripAgentPhones(stripPromptEcho(listing.ko_text));
      listing.ru_text = stripAgentPhones(stripPromptEcho(listing.ru_text));
      listing.zh_text = stripAgentPhones(stripPromptEcho(listing.zh_text ?? ''));
      const mapPoint = parseMapCoords(col(r, FS.MAP_COORDS));
      // The strongest clue (pin, building, street, ward) decides district and ward; the sheet's AI district is the last resort.
      applyLadder(listing, mapPoint);
      Object.assign(listing, placeListing({ ...listing, mapPoint }) ?? {});
      warnIfBadData(listing, 'For Sale');
      return listing;
    })
    .filter(listing => {
      // Never show a listing with no servable images (see isServableImage).
      if (listing.images.length === 0) return false;
      if (!listing.price) return true; // keep price-unknown listings
      const numeric = parseFloat(listing.price.replace(/[^0-9.]/g, ''));
      return isNaN(numeric) || numeric >= 10000;
    });

  // Deduplicate by postUrl — keep the last occurrence (most recently added row).
  const seen = new Set<string>();
  const deduped = [...listings].reverse().filter(l => {
    const key = l.postUrl || l.slug;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  }).reverse();

  const dated   = deduped.filter(l =>  l.date).sort((a, b) =>
    new Date(b.date).getTime() - new Date(a.date).getTime()
  );
  const undated = deduped.filter(l => !l.date).reverse();
  const result = [...dated, ...undated];
  forSaleParsed.value = result;
  forSaleParsed.at = Date.now();
  return result;
}

export function getUniqueValues(listings: Listing[], key: keyof Listing): string[] {
  const values = listings
    .map(l => l[key] as string)
    .filter(Boolean)
    .flatMap(v => v.split(',').map(s => s.trim()))
    .filter(Boolean);
  return [...new Set(values)].sort();
}

// ── Serving layer (Sheets-to-Supabase step 3, pilot on saigonmls) ──
// LISTINGS_SOURCE=supabase makes the pages read the shared Supabase `listings` table (kept
// current by lib/listingSync.ts every 10 minutes) instead of parsing the sheet CSVs. Any
// Supabase error falls back to the sheet, so flipping the switch can't take the site down.
// The sync itself and "my listings" keep reading the sheet (getListingsFromSheet) — the sync
// must see the source of truth, and an agent who just edited a listing expects to see it now.
import { loadListingsFromDb } from './listingsDb';

const useDb = () => process.env.LISTINGS_SOURCE === 'supabase';

export async function getListings(): Promise<Listing[]> {
  if (!useDb()) return getListingsFromSheet();
  try { return await loadListingsFromDb('rent'); }
  catch (e) { console.error('[listings] Supabase read failed, using the sheet:', e); return getListingsFromSheet(); }
}

export async function getForSaleListings(): Promise<Listing[]> {
  if (!useDb()) return getForSaleListingsFromSheet();
  try { return await loadListingsFromDb('sale'); }
  catch (e) { console.error('[listings] Supabase read failed, using the sheet:', e); return getForSaleListingsFromSheet(); }
}
