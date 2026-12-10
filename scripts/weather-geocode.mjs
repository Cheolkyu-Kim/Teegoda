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
// 한국어 지역 이름이 OpenStreetMap 에서 잘 안 찾히는 나라는 영어 이름으로 찾습니다.
const EN = { '뉴사우스웨일스주': 'New South Wales', '빅토리아주': 'Victoria, Australia', '퀸즐랜드주': 'Queensland', '사우스오스트레일리아주': 'South Australia', '웨스턴오스트레일리아주': 'Western Australia', '태즈메이니아주': 'Tasmania', '노던준주': 'Northern Territory',
  '호크스베이': "Hawke's Bay", '베이오브플렌티': 'Bay of Plenty', '노스랜드': 'Northland, New Zealand', '와이카토': 'Waikato', '오클랜드': 'Auckland', '캔터베리': 'Canterbury, New Zealand', '오타고': 'Otago', '웰링턴': 'Wellington',
  '네게리 셈빌란': 'Negeri Sembilan', '펄리스': 'Perlis', '케다': 'Kedah', '하와이섬': 'Hawaii County', '오아후': 'Oahu', '마우이': 'Maui County', '카우아이': 'Kauai County' };
// 지역 이름 → [검색어들, 맞는 결과인지 보는 함수]
function areaQueries(c) {
  const a = c.area.trim();
  if (c.country === 'KR') {
    if (!a.includes('>')) return null;
    const x = a.split('>').pop().replace(/\(.*?\)/g, '').trim();
    // '여주' → '여주시'·'여주군' 처럼 행정구역으로만 받습니다(같은 이름의 역·길·가게를 피하려고).
    const okKR = (h) => ['city', 'county', 'municipality', 'town', 'state', 'province', 'borough', 'city_district'].includes(h.addresstype) && String(h.name || '').startsWith(x);
    return [[`${x}시`, `${x}군`, x], okKR];
  }
  if (c.country === 'JP') { const x = a.split(' (')[0]; return [[x], (h) => String(h.name || '').startsWith(x.slice(0, 2)) || ['state', 'province'].includes(h.addresstype)]; }
  if (c.country === 'CN') {
    const en = (a.match(/[A-Za-z][A-Za-z ]+$/) || [])[0]; if (!en) return null;
    return [[en.trim()], (h) => ['state', 'province', 'city', 'region', 'municipality'].includes(h.addresstype) && new RegExp(en.trim().split(' ')[0], 'i').test(h.namedetails ? JSON.stringify(h.namedetails) : h.display_name)];
  }
  const last = a.split('>').pop().trim(); if (!last) return null;
  const q = EN[last] || last;
  return [[q], (h) => ['state', 'province', 'region', 'county', 'city', 'island', 'municipality', 'country', 'town', 'archipelago'].includes(h.addresstype) || h.category === 'place' || h.category === 'boundary'];
}
// 성·주처럼 넓은 지역은 지리 중심이 산·사막이라 날씨가 엉뚱해요. 골프장이 몰린 대표 도시 좌표로 고정합니다(OpenStreetMap 도시 좌표).
// 같은 이름 다른 곳(경남 고성 ↔ 강원 고성, 허베이 ↔ 후베이)도 여기서 바로잡습니다.
const AREA_FIX = {
  'KR|강원동부 > 고성': [38.3806, 128.4678],
  'CN|중국 > 광둥(광동) Guangdong': [23.1291, 113.2644], 'CN|중국 > 광시(광서) Guangxi': [22.8170, 108.3665], 'CN|중국 > 구이저우(귀주) Guizhou': [26.6470, 106.6302],
  'CN|중국 > 네이멍구(내몽고) Inner Mongolia': [40.8424, 111.7490], 'CN|중국 > 랴오닝(요녕) Liaoning': [41.8057, 123.4315], 'CN|중국 > 산둥(산동) Shandong': [36.0671, 120.3826],
  'CN|중국 > 산시(섬서) Shaanxi': [34.3416, 108.9398], 'CN|중국 > 쓰촨(사천) Sichuan': [30.5728, 104.0668], 'CN|중국 > 안후이(안휘) Anhui': [31.8206, 117.2272],
  'CN|중국 > 윈난(운남) Yunnan': [25.0389, 102.7183], 'CN|중국 > 장시(강서) Jiangxi': [28.6820, 115.8579], 'CN|중국 > 장쑤(강소) Jiangsu': [32.0603, 118.7969],
  'CN|중국 > 저장(절강) Zhejiang': [30.2741, 120.1551], 'CN|중국 > 칭하이(청해) Qinghai': [36.6171, 101.7782], 'CN|중국 > 푸젠(복건) Fujian': [24.4798, 118.0894],
  'CN|중국 > 하이난(해남) Hainan': [20.0440, 110.1999], 'CN|중국 > 허난(하남) Henan': [34.7466, 113.6254], 'CN|중국 > 허베이(하북) Hebei': [38.0428, 114.5149],
  'CN|중국 > 후난(호남) Hunan': [28.2282, 112.9388], 'CN|중국 > 후베이(호북) Hubei': [30.5928, 114.3055],
  'AU|호주 > 뉴사우스웨일스주': [-33.8688, 151.2093], 'AU|호주 > 빅토리아주': [-37.8136, 144.9631], 'AU|호주 > 퀸즐랜드주': [-27.4698, 153.0251], 'AU|호주 > 사우스오스트레일리아주': [-34.9285, 138.6007],
  'AU|호주 > 웨스턴오스트레일리아주': [-31.9505, 115.8605], 'AU|호주 > 태즈메이니아주': [-42.8821, 147.3272], 'AU|호주 > 노던준주': [-12.4634, 130.8456],
  'TW|대만 > 대만': [25.0330, 121.5654], 'MY|말레이시아 > 사바': [5.9804, 116.0735], 'MY|말레이시아 > 사라왁': [1.5535, 110.3593], 'MY|말레이시아 > 파항': [3.8077, 103.3260],
  'MY|말레이시아 > 페락': [4.5975, 101.0901], 'MY|말레이시아 > 트렝가누': [5.3302, 103.1408], 'ID|인도네시아 > 동자와주': [-7.2575, 112.7521], 'ID|인도네시아 > 발리': [-8.6705, 115.2126],
};
for (const [k, v] of Object.entries(AREA_FIX)) areas[k] = [v[0], v[1], 'f'];
let nA = 0;
for (const [k, list] of byArea) {
  if (areas[k]) continue;
  const known = list.filter((c) => c.ll);
  if (known.length) { areas[k] = [r4(med(known.map((c) => c.ll[0]))), r4(med(known.map((c) => c.ll[1]))), 'm']; continue; }
  const aq = areaQueries(list[0]); if (!aq) continue;
  let hit = null;
  for (const q of aq[0]) {
    const res = await nomi({ q, countrycodes: CC[list[0].country] || '', namedetails: '1' }); nA++;
    hit = res.find(aq[1]); if (hit) break;
  }
  if (hit) areas[k] = [r4(hit.lat), r4(hit.lon), 'n'];
  console.log(`지역 ${k} → ${hit ? `${hit.display_name} [${hit.addresstype}]` : '못 찾음'}`);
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
