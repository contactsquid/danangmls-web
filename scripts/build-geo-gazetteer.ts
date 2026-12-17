// Builds lib/geo/gazetteer.json (street name -> district/ward) and lib/geo/coast.json
// (coastline points) so map placement can say "My Khe 1 is in Phuoc My" and "this point
// is 300 m from the sea" with no network access at runtime.
//
//   npx tsx scripts/build-geo-gazetteer.ts [osmShpDir]
//
// Streets: the Geofabrik Vietnam roads shapefile (default ~/projects/lotusmls-geo/raw/
// geofabrik/shp), every named road sampled every ~60 m and mapped to a pre-2025 ward
// with wardAt. Coast: edges of the GADM Da Nang / Hoi An wards whose point 150 m
// outward (and every 150 m out to 1.2 km) is in no Vietnamese ward and not in a river or lake.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execSync } from 'node:child_process';
import * as shapefile from 'shapefile';
import type { Geometry, Position } from 'geojson';
import AREAS from '../lib/geo/areas.json';
import { wardAt, inWater } from '../lib/geo/areas';
import { summarizeSamples } from '../lib/geo/gazetteer';
import { normalizeName } from '../lib/geo/streets';
import { pointInGeometry, type LatLng } from '../lib/geo/geometry';

const SHP_DIR = process.argv[2] ?? path.join(os.homedir(), 'projects/lotusmls-geo/raw/geofabrik/shp');
const GADM_URL = 'https://geodata.ucdavis.edu/gadm/gadm4.1/json/gadm41_VNM_3.json.zip';
const GADM_CACHE = '/tmp/gadm41_VNM_3.json';
const OUT_DIR = path.join(__dirname, '../lib/geo');
const ROAD_STEP_M = 60, COAST_STEP_M = 50, OUTWARD_M = 150;
// GADM has gaps between wards (one ~800 m wide in central Da Nang), so a single 150 m test
// mistakes them for sea. Sea means open for the whole ray out to RAY_M (> the Han River's width).
const RAY_M = 1200;
const M_LAT = 111_320;
const mLng = (lat: number) => 111_320 * Math.cos((lat * Math.PI) / 180);
const r5 = (x: number) => Math.round(x * 1e5) / 1e5;
const today = new Date().toISOString().slice(0, 10);

// Extent of the Da Nang / Hoi An wards (lng/lat), from areas.json.
const ext = { w: Infinity, s: Infinity, e: -Infinity, n: -Infinity };
for (const w of Object.values((AREAS as unknown as { wards: Record<string, { geom: number[][][][] }> }).wards))
  for (const poly of w.geom) for (const [x, y] of poly[0]) {
    ext.w = Math.min(ext.w, x); ext.e = Math.max(ext.e, x); ext.s = Math.min(ext.s, y); ext.n = Math.max(ext.n, y);
  }

/** Points every ~stepM along a line, plus its last vertex. Positions are [lng, lat]. */
function sampleLine(line: Position[], stepM: number): Position[] {
  const out: Position[] = [];
  for (let i = 0; i < line.length - 1; i++) {
    const [x1, y1] = line[i], [x2, y2] = line[i + 1];
    const d = Math.hypot((x2 - x1) * mLng(y1), (y2 - y1) * M_LAT);
    const k = Math.max(1, Math.round(d / stepM));
    for (let j = 0; j < k; j++) out.push([x1 + ((x2 - x1) * j) / k, y1 + ((y2 - y1) * j) / k]);
  }
  out.push(line[line.length - 1]);
  return out;
}

function lines(g: Geometry | null): Position[][] {
  if (!g) return [];
  if (g.type === 'LineString') return [g.coordinates];
  if (g.type === 'MultiLineString') return g.coordinates;
  return [];
}

function ensureShp(): string {
  const shp = path.join(SHP_DIR, 'gis_osm_roads_free_1.shp');
  if (fs.existsSync(shp)) return shp;
  const zip = fs.readdirSync(path.join(SHP_DIR, '..')).find(f => /^vietnam-.*-free\.shp\.zip$/.test(f));
  if (!zip) throw new Error(`no roads shapefile in ${SHP_DIR} and no vietnam-*-free.shp.zip next to it`);
  execSync(`unzip -o -j "${path.join(SHP_DIR, '..', zip)}" "gis_osm_roads_free_1.*" -d "${SHP_DIR}"`, { stdio: 'inherit' });
  return shp;
}

async function buildStreets() {
  const shp = ensureShp();
  const samples = new Map<string, (string | null)[]>();
  const src = await shapefile.open(shp, shp.replace(/\.shp$/, '.dbf'), { encoding: 'utf-8' });
  let seen = 0, kept = 0;
  for (let r = await src.read(); !r.done; r = await src.read()) {
    seen++;
    const f = r.value;
    const name = (f.properties?.name as string | undefined)?.trim();
    if (!name) continue;
    const ls = lines(f.geometry);
    let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
    for (const l of ls) for (const [x, y] of l) { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); }
    if (w > ext.e || e < ext.w || s > ext.n || n < ext.s) continue;
    const key = normalizeName(name).replace(/^(duong|pho) /, '');
    if (!key) continue;
    kept++;
    const acc = samples.get(key) ?? samples.set(key, []).get(key)!;
    for (const l of ls) for (const [x, y] of sampleLine(l, ROAD_STEP_M)) acc.push(wardAt([y, x]));
  }
  console.log(`roads: ${seen} read, ${kept} named in extent, ${samples.size} street names`);
  const streets: Record<string, [string, string | null, string[], number]> = {};
  let wardLevel = 0, districtOnly = 0;
  for (const key of [...samples.keys()].sort()) {
    const a = summarizeSamples(samples.get(key)!);
    if (!a) continue;
    streets[key] = [a.district, a.ward, a.touches, a.unlocated];
    if (a.ward) wardLevel++; else districtOnly++;
  }
  fs.writeFileSync(path.join(OUT_DIR, 'gazetteer.json'),
    JSON.stringify({ built: today, source: 'OpenStreetMap roads (Geofabrik) x GADM 4.1 wards', streets }) + '\n');
  console.log(`gazetteer: ${wardLevel} ward-level streets, ${districtOnly} district-only streets`);
}

// GADM level-2 names of the districts in areas.json (Hoi An is a city outside Da Nang province).
const DISTRICTS = new Set(['CẩmLệ', 'HảiChâu', 'HòaVang', 'LiênChiểu', 'NgũHànhSơn', 'SơnTrà', 'ThanhKhê', 'HộiAn']);

interface GadmWard { box: [number, number, number, number]; geom: Geometry; ours: boolean }

function loadGadm(): { features: { properties: Record<string, string>; geometry: Geometry }[] } {
  if (!fs.existsSync(GADM_CACHE)) {
    const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'gadm-'));
    execSync(`curl -sL -o "${tmp}/gadm.zip" "${GADM_URL}"`, { stdio: 'inherit' });
    fs.writeFileSync(GADM_CACHE, execSync(`unzip -p "${tmp}/gadm.zip"`, { maxBuffer: 256 * 1024 * 1024 }));
  }
  return JSON.parse(fs.readFileSync(GADM_CACHE, 'utf8'));
}

function buildCoast() {
  const pad = 0.05;
  const wards: GadmWard[] = [];
  for (const f of loadGadm().features) {
    const polys = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.type === 'MultiPolygon' ? f.geometry.coordinates : [];
    let w = Infinity, s = Infinity, e = -Infinity, n = -Infinity;
    for (const p of polys) for (const [x, y] of p[0]) { w = Math.min(w, x); e = Math.max(e, x); s = Math.min(s, y); n = Math.max(n, y); }
    if (w > ext.e + pad || e < ext.w - pad || s > ext.n + pad || n < ext.s - pad) continue;
    const mine = (f.properties.NAME_1 === 'ĐàNẵng' || f.properties.NAME_2 === 'HộiAn') && DISTRICTS.has(f.properties.NAME_2);
    wards.push({ box: [s, n, w, e], geom: f.geometry, ours: mine });
  }
  const inAnyWard = (p: LatLng) => wards.some(w => p[0] >= w.box[0] && p[0] <= w.box[1] && p[1] >= w.box[2] && p[1] <= w.box[3] && pointInGeometry(p, w.geom));
  const seen = new Set<string>();
  const points: LatLng[] = [];
  let edges = 0;
  for (const w of wards.filter(x => x.ours)) {
    const polys = w.geom.type === 'Polygon' ? [w.geom.coordinates] : (w.geom as { coordinates: Position[][][] }).coordinates;
    for (const poly of polys) {
      const ring = poly[0];                       // outer ring only; holes face the ward's own land
      for (let i = 0; i < ring.length - 1; i++) {
        const [x1, y1] = ring[i], [x2, y2] = ring[i + 1];
        const dxm = (x2 - x1) * mLng(y1), dym = (y2 - y1) * M_LAT, len = Math.hypot(dxm, dym);
        if (len < 1) continue;
        edges++;
        const nx = -dym / len, ny = dxm / len;     // a unit normal, in metres
        for (const [x, y] of sampleLine([ring[i], ring[i + 1]], COAST_STEP_M).slice(0, -1)) {
          // Pick the side facing away from this ward; if both sides are outside it, the edge is a sliver, skip.
          const probe = (sign: number, m: number): LatLng => [y + (sign * ny * m) / M_LAT, x + (sign * nx * m) / mLng(y)];
          const sides = [1, -1].filter(sg => !pointInGeometry(probe(sg, OUTWARD_M), w.geom));
          if (sides.length !== 1) continue;
          const open = (m: number) => { const p = probe(sides[0], m); return !inAnyWard(p) && !inWater(p); };
          let sea = true;
          for (let m = OUTWARD_M; m <= RAY_M && sea; m += OUTWARD_M) sea = open(m);
          if (!sea) continue;
          const pt: LatLng = [r5(y), r5(x)];
          const k = pt.join(',');
          if (!seen.has(k)) { seen.add(k); points.push(pt); }
        }
      }
    }
  }
  fs.writeFileSync(path.join(OUT_DIR, 'coast.json'), JSON.stringify({ built: today, points }) + '\n');
  console.log(`coast: ${points.length} points from ${edges} ward edges`);
}

(async () => {
  buildCoast();
  await buildStreets();
  for (const f of ['gazetteer.json', 'coast.json']) console.log(f, (fs.statSync(path.join(OUT_DIR, f)).size / 1024).toFixed(0), 'KB');
})();
