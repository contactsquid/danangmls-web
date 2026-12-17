// Before/after report for the location ladder, plus the accuracy check that gates shipping.
//   NODE_OPTIONS=--conditions=react-server npx tsx scripts/geo-ladder-report.ts <out.html>
// "Before" = sheet transform with the ladder off; "after" = resolveLocation + placeListing with it on.
// Neither side uses the poster's map pin (the loaded listings don't carry it), so the comparison isolates the ladder.
import { writeFileSync } from 'node:fs';
process.env.GEO_LADDER = 'off';
import { getListingsFromSheet, getForSaleListingsFromSheet } from '../lib/sheets';
import type { Listing } from '../lib/types';
import { resolveLocation } from '../lib/geo/resolveLocation';
import { placeListing } from '../lib/geo/placement';
import { streetArea } from '../lib/geo/gazetteer';
import { extractStreets, isNearMention } from '../lib/geo/streets';
import { wardKey } from '../lib/geo/areas';
import { detectNeighborhood } from '../lib/neighborhoods';

const OUT = process.argv[2] ?? 'geo-ladder-report.html';
const PRECISION_NAMES = ['building', 'street', 'ward', 'district', 'nearBuilding'];
const ONE_SJATF = 'modern-penthouse-with-large-balcony-near-my-khe-beach-1sjatf';

async function retry<T>(fn: () => Promise<T>): Promise<T> {
  for (let i = 1; ; i++) {
    try { return await fn(); } catch (e) {
      if (i >= 3) throw e;
      console.error(`load failed (try ${i}): ${(e as Error).message}; retrying`);
      await new Promise(r => setTimeout(r, 3000 * i));
    }
  }
}

const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const mulberry = (a: number) => () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

interface Row {
  mode: 'rent' | 'sale'; slug: string; title: string;
  bDistrict: string; bWard: string; bPrec: number | null;
  aDistrict: string; aWard: string; aPrec: number | null; clue: string; street: string;
}

function place(l: Listing, district: string, neighborhood: string) {
  return placeListing({ slug: l.slug, district, neighborhood, title: l.title, text: l.text, mapPoint: null });
}

function analyze(mode: 'rent' | 'sale', list: Listing[]): Row[] {
  return list.map(l => {
    process.env.GEO_LADDER = 'off';
    const b = place(l, l.district, l.neighborhood);
    process.env.GEO_LADDER = 'on';
    const r = resolveLocation({ title: l.title, text: l.text, district: l.district, mapPoint: null });
    const a = place(l, r.district, r.neighborhood);
    process.env.GEO_LADDER = 'off';
    const hay = `${l.title} ${l.text}`;
    const street = extractStreets(hay).find(s => !isNearMention(hay, s.index) && streetArea(s.key))?.key ?? '';
    return {
      street, mode, slug: l.slug, title: l.title,
      bDistrict: l.district, bWard: l.neighborhood, bPrec: b ? b.geo[2] : null,
      aDistrict: r.district, aWard: r.neighborhood, aPrec: a ? a.geo[2] : null, clue: r.clue,
    };
  });
}

function accuracy(list: Listing[]) {
  let n = 0, wardOk = 0, nd = 0, distOk = 0;
  for (const l of list) {
    const hay = `${l.title} ${l.text}`;
    const mention = detectNeighborhood(l.text, l.title, l.district, { skipNear: true });
    const mKey = mention ? wardKey(l.district, mention) : null;
    if (!mKey) continue;
    let wardArea: string | null = null, distArea: string | null = null;
    for (const s of extractStreets(hay)) {
      if (isNearMention(hay, s.index)) continue;
      const area = streetArea(s.key);
      if (!area) continue;
      distArea ??= area.district;
      if (area.ward) { wardArea = area.ward; break; }
    }
    if (distArea) { nd++; if (distArea === l.district) distOk++; }
    if (wardArea) { n++; if (wardArea === mKey) wardOk++; }
  }
  return { n, wardOk, nd, distOk };
}

(async () => {
  const rentBefore = await retry(getListingsFromSheet);
  const saleBefore = await retry(getForSaleListingsFromSheet);
  const rows = [...analyze('rent', rentBefore), ...analyze('sale', saleBefore)];
  const ra = accuracy(rentBefore), sa = accuracy(saleBefore);
  const acc = { n: ra.n + sa.n, wardOk: ra.wardOk + sa.wardOk, nd: ra.nd + sa.nd, distOk: ra.distOk + sa.distOk };
  const pct = (a: number, b: number) => (b ? (100 * a / b).toFixed(1) : 'n/a');

  const distChanged = rows.filter(r => r.bDistrict !== r.aDistrict);
  const wardChanged = rows.filter(r => r.bDistrict !== r.aDistrict || r.bWard !== r.aWard);
  const wardOnly = rows.filter(r => r.bDistrict === r.aDistrict && r.bWard !== r.aWard);
  const clues = [...new Set(rows.map(r => r.clue))].sort();

  const precTable = (mode: 'rent' | 'sale') => {
    const rs = rows.filter(r => r.mode === mode);
    const cnt = (key: 'bPrec' | 'aPrec', p: number | null) => rs.filter(r => r[key] === p).length;
    const lines = [...PRECISION_NAMES.map((nm, i) => [nm, i] as [string, number | null]), ['none', null] as [string, null]]
      .map(([nm, p]) => `<tr><td>${nm}</td><td>${cnt('bPrec', p)}</td><td>${cnt('aPrec', p)}</td></tr>`).join('');
    return `<h3>${mode === 'rent' ? 'For rent' : 'For sale'} (${rs.length} listings)</h3><table><tr><th>Pin precision</th><th>Before</th><th>After</th></tr>${lines}</table>`;
  };
  const streetCounts = new Map<string, { n: number; from: Map<string, number>; to: string }>();
  for (const r of distChanged.filter(r => r.street)) {
    const e = streetCounts.get(r.street) ?? streetCounts.set(r.street, { n: 0, from: new Map(), to: r.aDistrict }).get(r.street)!;
    e.n++; e.from.set(r.bDistrict, (e.from.get(r.bDistrict) ?? 0) + 1);
  }
  const topStreets = [...streetCounts.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 15)
    .map(([k, e]) => `${k}: ${e.n} (${[...e.from.entries()].map(([d, n]) => `${d} x${n}`).join(', ')} -> ${e.to})`);
  const clueTable = `<table><tr><th>Clue</th><th>Listings</th><th>District changed</th><th>Ward changed (incl. district)</th></tr>${clues.map(c => {
    const rs = rows.filter(r => r.clue === c);
    return `<tr><td>${c}</td><td>${rs.length}</td><td>${rs.filter(r => r.bDistrict !== r.aDistrict).length}</td><td>${rs.filter(r => r.bDistrict !== r.aDistrict || r.bWard !== r.aWard).length}</td></tr>`;
  }).join('')}</table>`;

  const fmt = (d: string, w: string, p: number | null) => `${d || '(none)'} / ${w || '(no ward)'} / pin ${p === null ? 'none' : PRECISION_NAMES[p]}`;
  const changed = rows.filter(r => r.bDistrict !== r.aDistrict || r.bWard !== r.aWard);
  const rand = mulberry(20261217);
  const pool = [...changed];
  const sample: Row[] = [];
  while (sample.length < 30 && pool.length) sample.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  const sampleHtml = sample.map(r => `<li><a href="https://danangmls.com/listing/${esc(r.slug)}">${esc(r.title)}</a> <small>(${r.mode})</small><br>${esc(fmt(r.bDistrict, r.bWard, r.bPrec))}<br>&rarr; <b>${esc(fmt(r.aDistrict, r.aWard, r.aPrec))}</b><br><small>clue: ${r.clue}</small></li>`).join('');

  const sj = rows.find(r => r.slug === ONE_SJATF);
  const sjLine = sj ? `${fmt(sj.bDistrict, sj.bWard, sj.bPrec)} -> ${fmt(sj.aDistrict, sj.aWard, sj.aPrec)} (clue: ${sj.clue})` : 'listing not found in sheet';

  const summary = [
    `listings: rent ${rentBefore.length}, sale ${saleBefore.length}`,
    `accuracy (ward mention vs street ward): ${pct(acc.wardOk, acc.n)}% (n=${acc.n})`,
    `district-level agreement: ${pct(acc.distOk, acc.nd)}% (n=${acc.nd})`,
    `district changed: ${distChanged.length}`,
    `ward changed (incl. district changes): ${wardChanged.length}; ward-only (same district): ${wardOnly.length}`,
    `1sjatf: ${sjLine}`,
    'top streets still changing a district:', ...topStreets.map(t => '  ' + t),
  ];
  console.log(summary.join('\n'));

  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Location ladder before/after</title>
<style>body{font:16px/1.45 system-ui,sans-serif;max-width:760px;margin:0 auto;padding:16px;color:#111}table{border-collapse:collapse;margin:8px 0}td,th{border:1px solid #ccc;padding:4px 10px;text-align:left}li{margin:0 0 14px}small{color:#555}</style></head><body>
<h1>Da Nang location ladder: before and after</h1>
<p>Before = sheet district/ward, ladder off. After = ladder on. Neither side uses the poster's map pin, so this isolates the ladder. Generated ${new Date().toISOString().slice(0, 10)}.</p>
<h2>Accuracy check</h2>
<p>Listings that name a ward (not as "near") and a street (not "near") whose ward is known: the street's ward equals the named ward in <b>${pct(acc.wardOk, acc.n)}%</b> (n=${acc.n}).<br>
Same check at district level: <b>${pct(acc.distOk, acc.nd)}%</b> (n=${acc.nd}).</p>
<h2>Changes</h2>
<p>District changed: <b>${distChanged.length}</b> of ${rows.length}. Ward changed (including those with a new district): <b>${wardChanged.length}</b> (${wardOnly.length} within the same district).</p>
${clueTable}
<h2>Top streets still changing a district</h2><ol>${topStreets.map(t => `<li>${esc(t)}</li>`).join('')}</ol>
<h2>Pin precision</h2>${precTable('rent')}${precTable('sale')}
<h2>Reported listing (1sjatf)</h2><p>${esc(sjLine)}</p>
<h2>30 random changed listings</h2><ol>${sampleHtml}</ol>
</body></html>`;
  writeFileSync(OUT, html);
  console.log(`wrote ${OUT}`);
})().catch(e => { console.error(e); process.exit(1); });
