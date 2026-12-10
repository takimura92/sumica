// Generate a municipality master from MLIT National Land Numerical Information N03 (2026).
// Source: https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html
// Run: node scripts/generate-regions.mjs --download
// The source archives are retained locally and ignored by Git.
import { createReadStream, createWriteStream, existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { pipeline } from 'node:stream/promises';
import { Readable } from 'node:stream';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';

const root = 'data/regions';
const source = join(root, 'source');
mkdirSync(source, { recursive: true });
const year = '20260101';
const zipName = code => `N03-${year}_${code}_GML.zip`;
const sourceUrl = code => `https://nlftp.mlit.go.jp/ksj/gml/data/N03/N03-2026/${zipName(code)}`;
const codes = Array.from({ length: 47 }, (_, i) => String(i + 1).padStart(2, '0'));

async function download(code) {
  const path = join(source, zipName(code));
  if (existsSync(path)) return;
  const response = await fetch(sourceUrl(code));
  if (!response.ok || !response.body) throw new Error(`Download failed for ${code}: HTTP ${response.status}`);
  const tmp = `${path}.partial`;
  await pipeline(Readable.fromWeb(response.body), createWriteStream(tmp));
  const { renameSync } = await import('node:fs');
  renameSync(tmp, path);
}

if (process.argv.includes('--download')) {
  // Keep concurrency low to avoid burdening the public download service.
  for (const code of codes) {
    await download(code);
    process.stdout.write(`Downloaded ${code}/47\n`);
  }
}

const area = ring => {
  let sum = 0;
  for (let i = 0; i < ring.length - 1; i++) sum += ring[i][0] * ring[i + 1][1] - ring[i + 1][0] * ring[i][1];
  return Math.abs(sum) / 2;
};

// A scanline through the polygon. The midpoint of its widest interior interval is inside
// the area, including when the polygon has holes or a concave coastline.
function interiorPoint(rings) {
  const exterior = rings[0];
  let minY = Infinity;
  let maxY = -Infinity;
  for (const [, y] of exterior) { minY = Math.min(minY, y); maxY = Math.max(maxY, y); }
  let best = null;
  for (let step = 1; step <= 19; step++) {
    const y = minY + (maxY - minY) * step / 20;
    const intersections = [];
    for (const ring of rings) {
      for (let i = 0; i < ring.length - 1; i++) {
        const [x1, y1] = ring[i];
        const [x2, y2] = ring[i + 1];
        if ((y1 <= y && y < y2) || (y2 <= y && y < y1)) {
          intersections.push(x1 + (y - y1) * (x2 - x1) / (y2 - y1));
        }
      }
    }
    intersections.sort((a, b) => a - b);
    if (intersections.length % 2) throw new Error('Invalid polygon scanline');
    for (let i = 0; i < intersections.length; i += 2) {
      const width = intersections[i + 1] - intersections[i];
      if (!best || width > best.width) best = { width, point: [intersections[i] + width / 2, y] };
    }
  }
  if (!best) throw new Error('No interior point');
  return best.point;
}

const rows = new Map();
const seenPrefectures = new Set();
const seenMunicipalityCodes = new Set();
const isWindows = process.platform === 'win32';
const zipTool = isWindows ? join(process.env.SystemRoot ?? 'C:\\Windows', 'System32', 'tar.exe') : 'unzip';

for (const code of codes) {
  const zip = join(source, zipName(code));
  if (!existsSync(zip)) throw new Error(`Missing ${zip}; run with --download`);
  const geojson = `N03-${year}_${code}.geojson`;
  const args = isWindows ? ['-xOf', zip, geojson] : ['-p', zip, geojson];
  const result = spawnSync(zipTool, args, {
    encoding: 'utf8',
    maxBuffer: 150 * 1024 * 1024,
  });
  if (result.error) throw new Error(`Cannot run ${zipTool} to extract ${geojson}: ${result.error.message}`, { cause: result.error });
  if (result.status !== 0) throw new Error(`Cannot extract ${geojson}: ${result.stderr.trim()}`);
  const features = JSON.parse(result.stdout.toString('utf8')).features;
  for (const feature of features) {
    const props = feature.properties;
    const municipalityCode = props.N03_007;
    const prefecture = props.N03_001;
    const municipality = `${props.N03_004 ?? ''}${props.N03_005 ?? ''}`;
    // 13000 and similar codes label land not assigned to a municipality.
    if (/^\d{2}000$/.test(municipalityCode)) continue;
    if (!/^\d{5}$/.test(municipalityCode) || !municipalityCode.startsWith(code) || !prefecture || !municipality) {
      throw new Error(`Invalid code/name in ${geojson}: ${JSON.stringify(props)}`);
    }
    seenPrefectures.add(prefecture);
    seenMunicipalityCodes.add(municipalityCode);
    const previous = rows.get(municipalityCode);
    if (previous && (previous.prefecture !== prefecture || previous.municipality !== municipality)) {
      throw new Error(`Conflicting names for ${municipalityCode}`);
    }
    const polygons = feature.geometry.type === 'MultiPolygon'
      ? feature.geometry.coordinates : feature.geometry.type === 'Polygon'
        ? [feature.geometry.coordinates] : null;
    if (!polygons) throw new Error(`Unexpected geometry for ${municipalityCode}`);
    for (const polygon of polygons) {
      const size = area(polygon[0]) - polygon.slice(1).reduce((sum, hole) => sum + area(hole), 0);
      if (!Number.isFinite(size) || size <= 0) continue;
      if (!rows.has(municipalityCode) || size > rows.get(municipalityCode).area) {
        const [longitude, latitude] = interiorPoint(polygon);
        rows.set(municipalityCode, { municipality_code: municipalityCode, prefecture, municipality,
          latitude, longitude, area: size });
      }
    }
  }
  process.stdout.write(`Processed ${code}/47\n`);
}

if (seenPrefectures.size !== 47) throw new Error(`Expected 47 prefectures, got ${seenPrefectures.size}`);
const missingCodes = [...seenMunicipalityCodes].filter(code => !rows.has(code));
if (missingCodes.length) throw new Error(`No valid polygon for municipality codes: ${missingCodes.sort().join(', ')}`);
for (const row of rows.values()) {
  if (!Number.isFinite(row.latitude) || row.latitude < 20 || row.latitude > 46 ||
      !Number.isFinite(row.longitude) || row.longitude < 122 || row.longitude > 154) {
    throw new Error(`Out-of-range coordinates for ${row.municipality_code}`);
  }
}
const sorted = [...rows.values()].sort((a, b) => a.municipality_code.localeCompare(b.municipality_code));
const csv = value => `"${String(value).replaceAll('"', '""')}"`;
const sql = value => `'${String(value).replaceAll("'", "''")}'`;
writeFileSync(join(root, 'regions-20260101.csv'),
  'municipality_code,prefecture,municipality,latitude,longitude\n' +
  sorted.map(row => [row.municipality_code, row.prefecture, row.municipality,
    row.latitude.toFixed(7), row.longitude.toFixed(7)].map(csv).join(',')).join('\n') + '\n');
// A single statement is atomic. Existing ids and all referencing rows remain unchanged.
writeFileSync(join(root, 'upsert-regions-20260101.sql'),
  '-- MLIT N03 2026-01-01, CC BY 4.0. Generated by scripts/generate-regions.mjs.\n' +
  'insert into public.regions (municipality_code, prefecture, municipality, latitude, longitude) values\n' +
  sorted.map(row => `  (${sql(row.municipality_code)}, ${sql(row.prefecture)}, ${sql(row.municipality)}, ${row.latitude.toFixed(7)}, ${row.longitude.toFixed(7)})`).join(',\n') + '\n' +
  'on conflict (municipality_code) do update set\n' +
  '  prefecture = excluded.prefecture, municipality = excluded.municipality,\n' +
  '  latitude = excluded.latitude, longitude = excluded.longitude\n' +
  'where (regions.prefecture, regions.municipality, regions.latitude, regions.longitude)\n' +
  '  is distinct from (excluded.prefecture, excluded.municipality, excluded.latitude, excluded.longitude);\n');
const archives = [];
for (const code of codes) {
  const hash = createHash('sha256');
  for await (const chunk of createReadStream(join(source, zipName(code)))) hash.update(chunk);
  archives.push({ file: zipName(code), sha256: hash.digest('hex') });
}
writeFileSync(join(root, 'manifest.json'), JSON.stringify({
  source: 'MLIT National Land Numerical Information N03 2026',
  sourceUrl: 'https://nlftp.mlit.go.jp/ksj/gml/datalist/KsjTmplt-N03-2026.html',
  referenceDate: '2026-01-01', coordinateDefinition: 'Interior point of the largest polygon for each code; scanline widest interval',
  coordinateReferenceSystem: 'JGD2011, decimal latitude/longitude',
  license: 'CC BY 4.0', count: sorted.length, prefectures: seenPrefectures.size, archives,
}, null, 2) + '\n');
console.log(`Validated ${sorted.length} regions in 47 prefectures.`);
