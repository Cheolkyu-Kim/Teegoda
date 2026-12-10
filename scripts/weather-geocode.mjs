// 날씨용 위치표 만들기: 좌표(ll)가 없는 골프장의 대략 위치를 찾아 collectors/geo/weather-ll.json 에 적습니다.
// 쓰는 곳: scripts/embed-data.mjs 가 좌표 없는 골프장에 날씨 지점(wp)을 붙일 때.
//
// 순서
//  1) 지역 중심: 같은 지역(area) 골프장 중 좌표가 있는 곳들의 중앙값. 없으면 OpenStreetMap Nominatim 으로 지역 이름을 찾습니다.
//  2) 골프장: Nominatim 에서 골프장 이름으로 찾되, 지역 중심 둘레 상자 안(bounded)에서만 찾고 골프장(leisure=golf_course)을 먼저 씁니다.
//     못 찾으면 지역 중심을 씁니다(표시는 'a'). 날씨는 10km 격자로 묶어 쓰니 시·군 중심이면 충분해요.
// Nominatim 이용 규칙: 1초에 1번 이하, 앱을 밝히는 User-Agent, 결과는 저장해 다시 묻지 않음(한 번만 돌리는 작업).
// 데이터 © OpenStreetMap contributors (ODbL).
//
// 실행: node scripts/weather-geocode.mjs <site/days 폴더> [--out collectors/geo/weather-ll.json] [--limit N]
import { readFile, writeFile, readdir } from 'node:fs/promises';

const args = process.argv.slice(2);
const dir = args.find((a) => !a.startsWith('--')) || 'site/days';
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const OUT = opt('--out', 'collectors/geo/weather-ll.json');
const LIMIT = +opt('--limit', '1e9');
const UA = 'teegoda.com golf price comparison (https://teegoda.com; partner@teegoda.com)';

const old = JSON.parse(await readFile(OUT, 'utf8').catch(() => '{}'));
const table = old.courses || {}, areas = old.areas || {};

const files = (await readdir(dir)).filter((f) => /^real-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
const all = new Map();
for (const f of files) for (const c of JSON.parse(await readFile(`${dir}/${f}`, 'utf8')).courses) {
  const k = `${c.country}|${c.name}`, p = all.get(k);
  if (!p || (!p.ll && c.ll)) all.set(k, { country: c.country, name: c.name, nameEn: c.nameEn, nameJa: c.nameJa, area: c.area || '', ll: c.ll });
}
const courses = [...all.values()];
console.log(`골프장 ${courses.length}곳, 좌표 없음 ${courses.filter((c) => !c.ll).length}곳`);

const CC = { KR: 'kr', JP: 'jp', TH: 'th', VN: 'vn', PH: 'ph', MY: 'my', ID: 'id', CN: 'cn,hk,mo', TW: 'tw', SG: 'sg', KH: 'kh', LA: 'la', AU: 'au', NZ: 'nz', GU: 'gu', US: 'us', AE: 'ae', MU: 'mu', LK: 'lk', OM: 'om' };
// 지역 상자 반지름(도): 대한민국 시·군은 좁게, 중국 성·호주 주는 넓게.
const BOX = { KR: 0.35, JP: 1.2, CN: 4, AU: 6, US: 6, NZ: 3 };
let last = 0;
async function nomi(params) {
  const wait = last + 1100 - Date.now(); if (wait > 0) await new Promise((r) => setTimeout(r, wait));
  last = Date.now();
  const u = new URL('https://nominatim.openstreetmap.org/search');
  for (const [k, v] of Object.entries({ format: 'jsonv2', limit: '5', ...params })) u.searchParams.set(k, v);
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(u, { headers: { 'User-Agent': UA, 'Accept-Language': 'ko,en' } });
      if (r.status === 429 || r.status >= 500) { await new Promise((s) => setTimeout(s, 5000 * (t + 1))); continue; }
      if (!r.ok) return [];
      return await r.json();
    } catch { await new Promise((s) => setTimeout(s, 3000)); }
  }
  return [];
}
const med = (a) => { const s = [...a].sort((x, y) => x - y); return s[s.length >> 1]; };
const r4 = (v) => +(+v).toFixed(4);

// 1) 지역 중심
const areaKey = (c) => `${c.country}|${c.area}`;
const byArea = new Map();
for (const c of courses) { const k = areaKey(c); if (!byArea.has(k)) byArea.set(k, []); byArea.get(k).push(c); }
function areaQuery(c) {
  const a = c.area.trim();
  if (c.country === 'KR') { if (!a.includes('>')) return null; return { q: a.split('>').pop().replace(/\(.*?\)/g, '').trim() }; }
  if (c.country === 'JP') return { q: a.split(' (')[0] };
  if (c.country === 'CN') { const en = a.match(/[A-Za-z][A-Za-z ]+$/); return en ? { q: en[0].trim() } : null; }
  const last = a.split('>').pop().trim();
  return last ? { q: last } : null;
}
let nA = 0;
for (const [k, list] of byArea) {
  if (areas[k]) continue;
  const known = list.filter((c) => c.ll);
  if (known.length) { areas[k] = [r4(med(known.map((c) => c.ll[0]))), r4(med(known.map((c) => c.ll[1]))), 'm']; continue; }
  const q = areaQuery(list[0]); if (!q) continue;
  const res = await nomi({ q: q.q, countrycodes: CC[list[0].country] || '' }); nA++;
  const hit = res.find((x) => x.category === 'boundary' || x.type === 'administrative' || x.category === 'place') || res[0];
  if (hit) areas[k] = [r4(hit.lat), r4(hit.lon), 'n'];
  console.log(`지역 ${k} → ${hit ? `${hit.display_name}` : '못 찾음'}`);
}
console.log(`지역 ${byArea.size}곳 중 중심 있음 ${Object.keys(areas).length}곳 (Nominatim ${nA}번)`);

// 2) 골프장
const strip = (s) => String(s || '').replace(/\s*\((9홀|P|대중제|퍼블릭)\)\s*/g, ' ').replace(/\s+/g, ' ').trim();
function names(c) {
  if (c.country === 'KR') { const n = strip(c.name); const base = n.replace(/\s*(CC|GC|C\.C|골프클럽|컨트리클럽|골프장|골프앤리조트|리조트)$/i, '').trim(); return [...new Set([n, base && base !== n ? `${base} 골프` : null].filter(Boolean))]; }
  if (c.country === 'JP') return [c.nameJa, c.nameEn].filter(Boolean);
  return [c.nameEn, c.name].filter(Boolean);
}
const dist = (a, b) => { const R = 6371, d = Math.PI / 180, x = (b[1] - a[1]) * d * Math.cos(((a[0] + b[0]) / 2) * d), y = (b[0] - a[0]) * d; return R * Math.hypot(x, y); };
let n = 0, found = 0, byArea2 = 0;
for (const c of courses) {
  if (c.ll) continue;
  const k = `${c.country}|${c.name}`;
  if (table[k] && table[k][2] === 'n') continue;
  if (n++ >= LIMIT) break;
  const ac = areas[areaKey(c)], box = BOX[c.country] ?? 2;
  let got = null;
  for (const q of names(c).slice(0, 2)) {
    const p = { q, countrycodes: CC[c.country] || '' };
    if (ac) Object.assign(p, { viewbox: `${ac[1] - box},${ac[0] + box},${ac[1] + box},${ac[0] - box}`, bounded: '1' });
    const res = await nomi(p);
    const golf = res.find((x) => x.type === 'golf_course' || /golf|골프|ゴルフ|カントリー|高尔夫|高爾夫/i.test(x.display_name));
    if (golf && (!ac || dist(ac, [+golf.lat, +golf.lon]) < box * 111 * 1.5)) { got = [r4(golf.lat), r4(golf.lon), 'n']; break; }
  }
  if (got) { table[k] = got; found++; } else if (ac) { table[k] = [ac[0], ac[1], 'a']; byArea2++; }
  if (n % 50 === 0) { console.log(`… ${n}곳 (이름으로 찾음 ${found}, 지역 중심 ${byArea2})`); await save(); }
}
async function save() {
  await writeFile(OUT, JSON.stringify({ _note: '날씨 지점용 대략 위치. 좌표 없는 골프장: [위도, 경도, n=이름으로 찾음(OpenStreetMap Nominatim) | a=지역 중심]. areas: 지역 중심 [위도, 경도, m=그 지역 골프장 좌표 중앙값 | n=Nominatim]. scripts/weather-geocode.mjs 로 만듦. © OpenStreetMap contributors (ODbL)', areas, courses: table }, null, 0).replace(/\],"/g, '],\n"'));
}
await save();
console.log(`끝: 이름으로 찾음 ${found}, 지역 중심 ${byArea2}, 표 전체 ${Object.keys(table).length}곳`);
