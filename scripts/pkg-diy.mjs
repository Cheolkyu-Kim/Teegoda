// 패키지 모아보기: 상품마다 "항공 + 골프를 직접 예약하면 얼마"를 미리 계산해 packages.json 에 붙여요(알파 전용).
//  - 항공: 아비아세일즈(Travelpayouts) '최근 검색가' 직항 우선, 가는 편·오는 편 합(server/flight.mjs 와 같은 방법, 원화로만 받음).
//  - 골프: 티고다에서 모은 캐디·카트 포함 1인 가격(calc/prices.json)의 중간값 × 라운드 수. 상품명에 골프장이 있으면 그 골프장, 없으면 그 지역 골프장 전체.
//  - 호텔·차량·식사는 계산하지 않아요(호텔 가격을 가져올 곳이 아직 없음). 그래서 '원가'가 아니라 '항공+골프'로만 보여요.
//  - 계산할 수 없는 건 빈칸으로 둬요(지역·라운드 수를 모르거나, 그 날짜 골프 가격이 없거나, 항공 가격이 없을 때).
// 사용: TRAVELPAYOUTS_TOKEN=... node scripts/pkg-diy.mjs packages.json alpha/calc
import { readFileSync, writeFileSync } from 'node:fs';
import { catalogOf, parsePackage, GROUP_CODES, REGION_KEY, regionOf, playDatesOf, golfTable, addDays } from '../prototype/calc/engine.mjs';
import { flightQuote } from '../server/flight.mjs';

const [src, dir] = process.argv.slice(2);
const j = JSON.parse(readFileSync(src, 'utf8'));
const IDX = JSON.parse(readFileSync(`${dir}/prices.json`, 'utf8'));
const FEES = JSON.parse(readFileSync(`${dir}/fees.json`, 'utf8'));
const CAT = catalogOf(IDX);
const have = new Set(IDX.dates);
const median = (a) => { const s = [...a].sort((x, y) => x - y); const n = s.length; return n ? (n % 2 ? s[(n - 1) / 2] : Math.round((s[n / 2 - 1] + s[n / 2]) / 2)) : null; };
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const soon = addDays(today, 7);
const months = []; { const t = new Date(`${today}T00:00:00Z`); for (let k = 0; k < 6; k++) months.push(new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + k, 1)).toISOString().slice(0, 7)); }

// 그 달 출발일: 15일. 15일 일정의 골프 가격이 없으면, 그 달 안에서 라운드 날이 모두 가격표에 있는 가장 늦은 출발일. 없으면 그 달은 계산 안 함.
function depOf(m, rounds, nights) {
  const ok = (d) => d >= soon && d.startsWith(m) && playDatesOf(d, rounds, nights).every((x) => have.has(x));
  if (ok(`${m}-15`)) return `${m}-15`;
  for (let d = 28; d >= 1; d--) { const s = `${m}-${String(d).padStart(2, '0')}`; if (ok(s)) return s; }
  return null;
}

let n = 0, nAir = 0;
const legsCache = new Map();
const quote = async (to, dep, ret) => { const k = `${to}|${dep}|${ret}`; if (!legsCache.has(k)) { legsCache.set(k, await flightQuote({ to, dep, ret }).catch(() => null)); await new Promise((r) => setTimeout(r, 150)); } return legsCache.get(k); };
// 호텔 이름: 나중에 숙박 요금(아고다 제휴 예정)을 같은 호텔로 붙이려고 모든 상품에서 먼저 뽑아둬요.
let nHotel = 0;
for (const x of j.items) {
  try { const h = parsePackage(x.title + '\n' + (x.txt || ''), CAT, new Date(), { countries: GROUP_CODES[x.country] || null, hint: x.title }).hotels || []; x.hotels = h.slice(0, 3); if (h.length) nHotel++; } catch { x.hotels = []; }
}
console.log('호텔 이름 찾은 상품', nHotel, '/', j.items.length);
for (const [s, c] of Object.entries(j.items.reduce((a, x) => { a[x.seller] = a[x.seller] || [0, 0]; a[x.seller][0]++; if (x.hotels.length) a[x.seller][1]++; return a; }, {}))) console.log('  ', s, c[1], '/', c[0]);
console.log('호텔 예시', JSON.stringify(j.items.filter((x) => x.hotels.length).slice(0, 15).map((x) => x.hotels)));
for (const x of j.items) {
  const rounds = x.rounds?.rounds; const nights = x.nights;
  if (!rounds || !nights || !(x.price > 0)) continue;
  const key = Object.keys(REGION_KEY).find((k) => x.title.includes(k)); const region = key ? REGION_KEY[key] : '';
  const ap = FEES.airports?.[region]; if (!region || !ap) continue;
  // 상품명 + 상세 설명 첫머리에서 골프장 이름을 찾아요. 찾으면 그 골프장 가격, 못 찾으면 지역 골프장 중간값(지역 추정).
  const p = parsePackage(x.title + '\n' + (x.txt || ''), CAT, new Date(), { countries: GROUP_CODES[x.country] || null, hint: x.title });
  const named = p.courses.filter((c) => { const e = CAT.find((k) => k.id === c.id); return e && regionOf(e.area, e.sub) === region; });
  const pool = named.length ? named : CAT.filter((c) => regionOf(c.area, c.sub) === region && (!GROUP_CODES[x.country] || GROUP_CODES[x.country].includes(c.country)));
  if (!pool.length) continue;
  const out = {};
  for (const m of months) {
    const dep = depOf(m, rounds, nights); if (!dep) continue;
    const rows = golfTable({ courses: pool, playDates: playDatesOf(dep, rounds, nights), index: IDX });
    // 라운드마다 그 날 가격이 있는 골프장들의 중간값. 대체 날짜(sub)는 쓰지 않아요.
    let golf = 0, ok = true;
    for (const r of rows) { const v = r.cells.filter((c) => c.best && c.best.date === r.date).map((c) => c.best.krw); if (!v.length) { ok = false; break; } golf += median(v); }
    if (!ok) continue;
    const ret = addDays(dep, x.days ? x.days - 1 : nights);
    const f = await quote(ap, dep, ret);
    const air = f && f.ok ? f.total : null;
    out[m] = { dep, ret, ap, golf: Math.round(golf / 1000) * 1000, nGolf: pool.length, named: !!named.length, air: air ? Math.round(air / 1000) * 1000 : null, direct: f?.ok ? !!(f.out?.direct && f.back?.direct) : null };
    if (air) nAir++;
  }
  if (Object.keys(out).length) { x.diy = out; n++; }
}
writeFileSync(src, JSON.stringify(j));
console.log('직접 예약(항공+골프) 계산', n, '개 상품 · 항공 가격 있는 달', nAir, '· 항공 조회', legsCache.size, process.env.TRAVELPAYOUTS_TOKEN ? '' : '(항공 토큰 없음: 골프만)');
