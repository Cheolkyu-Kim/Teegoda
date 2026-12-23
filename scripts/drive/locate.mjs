// 골프장 위치 찾기(도심에서 걸리는 시간 계산용).
//  1) 예약처가 준 좌표(사이트 날짜 파일의 ll)가 있으면 그대로 씁니다.
//  2) 없으면 OpenStreetMap Nominatim 에서 골프장 이름(골프장으로 등록된 곳만)으로, 그래도 없으면 예약처가 적은 주소로 찾습니다.
//     주소는 자세한 것부터 번지·동을 하나씩 떼며 묻고, 어디까지 맞았는지(정밀도)를 함께 남겨요.
//       x = 골프장 자리, t = 동네(읍·면·동·길), c = 구·군 중심
//  3) 대한민국은 이미 있는 날씨 지점표(시·군 중심)를 씁니다.
// 한 번 찾은 곳은 다시 묻지 않습니다(--prev). Nominatim 규칙: 1초 1번 이하, 결과 저장. 데이터 © OpenStreetMap contributors (ODbL).
// 실행: node scripts/drive/locate.mjs --days site/days --raw data --prev prev.json --out points.json [--minutes 100] [--check 60]
//   --check N: 좌표와 주소가 모두 있는 골프장 N곳을 주소로 찾아 보고 얼마나 어긋나는지 로그로만 알려 줍니다.
import { readFile, writeFile, readdir } from 'node:fs/promises';
import { loadCourses, km, addressQueries, outliers } from './lib.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, r) => (x.startsWith('--') ? [...a, [x.slice(2), r[i + 1]]] : a), []));
const HUBS = JSON.parse(await readFile(new URL('../../collectors/geo/city-hubs.json', import.meta.url), 'utf8'));
const WX = JSON.parse(await readFile(new URL('../../collectors/geo/weather-ll.json', import.meta.url), 'utf8'));
const prev = JSON.parse(await readFile(args.prev || '/nonexistent', 'utf8').catch(() => '{}'));
const until = Date.now() + (+args.minutes || 100) * 6e4;

const courses = await loadCourses(args.days);
// 주소: 예약처 원본(raw)에서 골프장 번호로 모읍니다.
const addr = new Map();
const PRE = [['baigolf', (r) => (r.country === 'KR' ? `kr-bg-${r.courseName}` : r.country === 'JP' ? `jp-bg-${r.courseId}` : `sea-bg-${r.courseId}`)], ['golfbooking-vn', (r) => `sea-gk-${r.courseId}`], ['rakuten-gora-overseas', (r) => `sea-gr-${r.courseId}`]];
for (const f of await readdir(args.raw)) {
  const p = PRE.find(([s]) => new RegExp(`^${s}-\\d{4}`).test(f)); if (!p) continue;
  const j = JSON.parse(await readFile(`${args.raw}/${f}`, 'utf8').catch(() => '[]'));
  for (const r of Array.isArray(j) ? j : j.courses || []) if (r.address && r.courseId != null) addr.set(p[1](r), r.address);
}

const CC = { CN: 'cn,hk,mo', US: 'us', GU: 'gu,us' };
const BOX = { KR: 0.35, JP: 1.2, CN: 4, AU: 7, US: 3, NZ: 3, GB: 3 };
let last = 0, asked = 0;
async function nomi(params) {
  await new Promise((r) => setTimeout(r, Math.max(0, last + 1100 - Date.now()))); last = Date.now(); asked++;
  const u = new URL('https://nominatim.openstreetmap.org/search');
  for (const [k, v] of Object.entries({ format: 'jsonv2', limit: '5', ...params })) u.searchParams.set(k, v);
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(u, { headers: { 'User-Agent': 'golf-course-geocoder/1.0 (one-off batch)', 'Accept-Language': 'en' }, signal: AbortSignal.timeout(30000) });
      if (r.status === 429 || r.status >= 500) { await new Promise((s) => setTimeout(s, 8000 * (t + 1))); continue; }
      return r.ok ? await r.json() : [];
    } catch { await new Promise((s) => setTimeout(s, 3000)); }
  }
  return [];
}
const COARSE = new Set(['city_district', 'district', 'county', 'municipality', 'city', 'borough']);
const TOO_BIG = new Set(['state', 'province', 'region', 'country', 'archipelago', 'state_district', 'continent']);
const precOf = (h) => (h.type === 'golf_course' ? 'x' : TOO_BIG.has(h.addresstype) ? null : COARSE.has(h.addresstype) ? 'c' : 't');

const hubNear = (cc, p) => Math.min(Infinity, ...(HUBS[cc] || []).map((h) => km([h[1], h[2]], p)));
function anchorOf(c) { const a = WX.areas[`${c.country}|${c.area}`]; return a ? [a[0], a[1]] : null; }
// 같은 지명이 여러 곳에 있어 엉뚱한 곳(예: 타이난 신화구 → 화롄)이 잡히지 않게, 주소의 가장 큰 단위(시·주)를 따로 찾아 그 범위 안인지 확인합니다.
const wide = new Map();
async function inside(cc, address, pt) {
  const q = address && addressQueries(cc, address).pop(); if (!q) return true;
  if (!wide.has(q)) wide.set(q, (await nomi({ q, countrycodes: CC[cc] || cc.toLowerCase() })).filter((h) => COARSE.has(h.addresstype) || TOO_BIG.has(h.addresstype) || ['town', 'suburb', 'postcode'].includes(h.addresstype)).map((h) => h.boundingbox?.map(Number)).filter(Boolean));
  const B = wide.get(q); return !B.length || B.some(([s, n, w, e]) => pt[0] > s - 0.15 && pt[0] < n + 0.15 && pt[1] > w - 0.15 && pt[1] < e + 0.15);
}
async function find(c, { byName = true, address } = {}) {
  const anc = anchorOf(c), box = BOX[c.country] ?? 2.5, cc = CC[c.country] || c.country.toLowerCase();
  const ok = (h) => (!anc || km(anc, [+h.lat, +h.lon]) < box * 111 * 1.4);
  if (byName) for (const q of [...new Set([c.nameJa, c.nameEn])].filter(Boolean)) {
    const p = { q, countrycodes: cc }; if (anc) Object.assign(p, { viewbox: `${anc[1] - box},${anc[0] + box},${anc[1] + box},${anc[0] - box}`, bounded: '1' });
    const h = (await nomi(p)).find((x) => x.type === 'golf_course' && ok(x)); if (h && await inside(c.country, address, [+h.lat, +h.lon])) return [+(+h.lat).toFixed(4), +(+h.lon).toFixed(4), 'x'];
  }
  if (address) for (const q of addressQueries(c.country, address)) {
    for (const h of await nomi({ q, countrycodes: cc })) {
      const pr = precOf(h); if (!pr || !ok(h)) continue;
      const pt = [+(+h.lat).toFixed(4), +(+h.lon).toFixed(4)];
      if (pr === 'c' && hubNear(c.country, pt) < 15) continue; // 도심이 있는 시·구 중심으로 잡히면 '도심에서 0분'이 되어 버리므로 쓰지 않아요
      if (!(await inside(c.country, address, pt))) { console.log(`  지역이 달라 버림: ${c.country} ${c.name} | ${q}`); continue; }
      return [...pt, pr];
    }
  }
  return null;
}

const V = 3, NEED = { TW: 3 }; // 찾는 방법을 바꾸면 올립니다(NEED 에 적은 나라는 그 버전보다 앞서 찾은 곳도 새로 찾음)
const points = { _v: V }; let n = { ll: 0, prev: 0, x: 0, t: 0, c: 0, kr: 0, none: 0, late: 0 }; const none = [];
const save = () => writeFile(args.out, JSON.stringify(points));
const main = async () => {
  for (const c of courses) {
    let p = null;
    if (c.ll) { p = [...c.ll, 'x']; n.ll++; }
    else if (c.country === 'KR') { const w = WX.courses[`KR|${c.name}`] || WX.areas[`KR|${c.area}`]; if (w && c.area.includes('>')) { p = [w[0], w[1], w[2] === 'n' && WX.courses[`KR|${c.name}`] ? 'x' : 'c']; if (p[2] === 'c' && hubNear('KR', p) < 15) p = null; } p ? n.kr++ : n.none++; }
    else {
      const old = prev._v >= (NEED[c.country] || 2) && c.parts.map((k) => prev[k]).find((v) => v);
      if (old) { p = old.slice(0, 3); n.prev++; }
      else if (Date.now() > until) { n.late++; continue; }
      else { p = await find(c, { address: c.parts.map((k) => addr.get(k)).find(Boolean) }); if (p) n[p[2]]++; else { n.none++; none.push(`${c.country} ${c.name} | ${c.nameEn || c.nameJa || ''} | ${c.parts.map((k) => addr.get(k)).find(Boolean) || '주소 없음'}`); } }
    }
    if (p) { c.p = p; for (const k of c.parts) points[k] = [...p, c.country]; }
    if (asked && asked % 200 === 0) await save();
  }
  for (const x of outliers(courses.filter((c) => c.p && c.country !== 'KR').map((c) => ({ c, p: c.p, key: `${c.country}|${c.area}|${c.sub}` })))) { for (const k of x.c.parts) delete points[k]; console.log(`  같은 지역 골프장들과 너무 멀어 버림: ${x.key} ${x.c.name}`); }
  await save();
  console.log(`골프장 ${courses.length}곳: 예약처 좌표 ${n.ll}, 지난번에 찾은 곳 ${n.prev}, 새로 찾음(골프장 자리 ${n.x} · 동네 ${n.t} · 구군 ${n.c}), 대한민국 시·군 ${n.kr}, 못 찾음 ${n.none}, 시간 부족 ${n.late} (물어본 횟수 ${asked})`);
  if (none.length) console.log(`못 찾은 해외 골프장:\n${none.join('\n')}`);
  if (+args.check) {
    const L = courses.filter((c) => c.ll && c.country !== 'KR').map((c) => ({ c, address: c.parts.map((k) => addr.get(k)).find(Boolean) })).filter((x) => x.address);
    const step = Math.max(1, Math.floor(L.length / +args.check)), e = {};
    for (let i = 0; i < L.length; i += step) { const { c, address } = L[i], p = await find(c, { byName: false, address }); const d = p && km(c.ll, p); (e[p ? p[2] : '없음'] ??= []).push(d); if (d > 25) console.log(`  어긋남 ${Math.round(d)}km [${p[2]}] ${c.country} ${c.name} | ${address}`); }
    for (const [k, v] of Object.entries(e)) { v.sort((a, b) => a - b); console.log(`주소 찾기 확인 [${k}] ${v.length}곳, 어긋난 거리 가운데값 ${v[v.length >> 1]?.toFixed(1)}km, 90% ${v[Math.floor(v.length * 0.9)]?.toFixed(1)}km`); }
  }
};
await main();
