// 골프장 날씨(예보) 받기: 사이트 날짜 파일의 골프장 위치(ll, 없으면 wp)를 10km 격자(소수 1자리)로 묶어
// 노르웨이 기상청(MET Norway) Locationforecast 2.0 에서 받고, 현지 날짜별로 요약해 site/weather/<날짜>.json 에 씁니다.
//
// 왜 MET Norway: 전 세계 무료, 상업 이용 가능(CC BY 4.0, 출처 표기), 키 없음. 약 9~10일 앞까지 예보.
// 이용 규칙(https://docs.api.met.no/doc/TermsOfService): 앱을 밝히는 User-Agent, 초당 20건 미만, 응답 저장(같은 지점은
// Expires 전에 다시 묻지 않음), 좌표 소수 4자리 이하. → 3시간마다 한 번만 새로 받고, 그 사이 다시 만들 때는 지난 결과를 씁니다.
//
// 요약값(지점·날짜마다): [최고°, 최저°, 날씨, 낮 강수 mm, 낮 최대 풍속 m/s]
//   날씨: s 맑음 · p 구름 조금 · c 흐림 · r 비 · n 눈 · t 뇌우   (낮 = 현지 6~19시, 라운드하는 시간대)
//
// 실행: node scripts/weather.mjs <사이트 폴더(site)> [--prev <지난 weather/all.json>] [--max-age-min 170]
import { readFile, writeFile, readdir, mkdir } from 'node:fs/promises';
import { execSync } from 'node:child_process';

const args = process.argv.slice(2);
const SITE = args.find((a) => !a.startsWith('--')) || 'site';
const opt = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const MAX_AGE = +opt('--max-age-min', '170') * 60e3;
const UA = 'teegoda.com golf price comparison (https://teegoda.com; partner@teegoda.com)';

// 지난 결과: --prev 파일, 없으면 data 브랜치의 site/weather/all.json
let prev = null;
try { prev = JSON.parse(opt('--prev', '') ? await readFile(opt('--prev'), 'utf8') : execSync('git show origin/data:site/weather/all.json', { stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64e6 }).toString()); } catch { prev = null; }

const files = (await readdir(`${SITE}/days`)).filter((f) => /^real-\d{4}-\d{2}-\d{2}\.json$/.test(f)).sort();
const dates = files.map((f) => f.slice(5, 15));
const pts = new Map(); // key → {lat,lng,country}
for (const f of files) for (const c of JSON.parse(await readFile(`${SITE}/days/${f}`, 'utf8')).courses) {
  const p = c.ll || c.wp; if (!p) continue;
  const k = `${(+p[0]).toFixed(1)},${(+p[1]).toFixed(1)}`;
  if (!pts.has(k)) pts.set(k, { lat: +(+p[0]).toFixed(1), lng: +(+p[1]).toFixed(1), country: c.country });
}
console.log(`날씨 지점 ${pts.size}곳 (날짜 ${dates.length}일)`);

// 현지 시간(UTC 와의 차이, 시간). 12월 기준 호주·뉴질랜드 남부는 서머타임.
function tzOff(country, lat, lng, month) {
  const T = { KR: 9, JP: 9, CN: 8, TW: 8, PH: 8, MY: 8, SG: 8, TH: 7, VN: 7, KH: 7, LA: 7, GU: 10, AE: 4, OM: 4, MU: 4, LK: 5.5 };
  if (T[country] != null) return T[country];
  const southDst = month >= 10 || month <= 3;
  if (country === 'ID') return lng < 115 ? 7 : lng < 125 ? 8 : 9;
  if (country === 'NZ') return southDst ? 13 : 12;
  if (country === 'AU') { if (lng < 129) return 8; if (lng < 138) return lat < -26 ? (southDst ? 10.5 : 9.5) : 9.5; if (lat > -28.2 && lng > 138) return 10; return southDst ? 11 : 10; }
  return Math.round(lng / 15);
}
const CAT = (sym) => { const s = String(sym || '').replace(/_(day|night|polartwilight)$/, '');
  if (/thunder/.test(s)) return 't'; if (/snow|sleet/.test(s)) return 'n'; if (/rain/.test(s)) return 'r';
  if (s === 'clearsky' || s === 'fair') return 's'; if (s === 'partlycloudy') return 'p'; return 'c'; };

function summarize(json, country, lat, lng) {
  const ts = (json && json.properties && json.properties.timeseries) || [];
  const day = new Map(); // date → {t:[], dayT:[], wind:[], rain:Map(hour→mm), sym:[], n}
  const get = (d) => { if (!day.has(d)) day.set(d, { t: [], wind: [], mm: 0, sym: [], n: 0 }); return day.get(d); };
  const covered = new Set(); // 강수를 센 UTC 시각(시간 단위)
  const loc = (ms) => { const off = tzOff(country, lat, lng, new Date(ms).getUTCMonth() + 1) * 3600e3; const L = new Date(ms + off); return { d: L.toISOString().slice(0, 10), h: L.getUTCHours() }; };
  for (const e of ts) {
    const t0 = Date.parse(e.time), det = e.data.instant.details, L = loc(t0), D = get(L.d);
    if (det.air_temperature != null) D.t.push(det.air_temperature);
    const daytime = L.h >= 6 && L.h <= 19;
    if (daytime && det.wind_speed != null) D.wind.push(det.wind_speed);
    const n1 = e.data.next_1_hours, n6 = e.data.next_6_hours;
    if (daytime) D.n++;
    if (n1) {
      if (daytime) D.sym.push(CAT(n1.summary.symbol_code));
      const hk = Math.floor(t0 / 3600e3); if (!covered.has(hk)) { covered.add(hk); if (daytime) D.mm += n1.details.precipitation_amount || 0; }
    } else if (n6) {
      // 6시간 묶음: 그 6시간을 고르게 나눠 낮 시간에 든 만큼만 더합니다.
      const per = (n6.details.precipitation_amount || 0) / 6;
      for (let i = 0; i < 6; i++) { const ms = t0 + i * 3600e3, hk = Math.floor(ms / 3600e3); if (covered.has(hk)) continue; covered.add(hk); const l = loc(ms); if (l.h >= 6 && l.h <= 19) { const DD = get(l.d); DD.mm += per; DD.sym.push(CAT(n6.summary.symbol_code)); DD.n++; } }
    }
  }
  const out = {};
  for (const [d, D] of day) {
    if (D.t.length < 3 || D.n < 2 || !D.sym.length) continue; // 낮 예보가 모자란 날(예보 끝자락)은 뺍니다.
    const mm = Math.round(D.mm * 10) / 10;
    let cat;
    if (mm >= 0.5) { cat = D.sym.includes('t') ? 't' : D.sym.filter((x) => x === 'n').length > D.sym.filter((x) => x === 'r').length ? 'n' : 'r'; }
    else { const cnt = { s: 0, p: 0, c: 0 }; for (const x of D.sym) if (x in cnt) cnt[x]++; else cnt.c++; cat = cnt.c >= cnt.s + cnt.p ? 'c' : cnt.s >= cnt.p ? 's' : 'p'; }
    out[d] = [Math.round(Math.max(...D.t)), Math.round(Math.min(...D.t)), cat, mm, D.wind.length ? Math.round(Math.max(...D.wind)) : null];
  }
  return out;
}

async function fetchPoint(p) {
  const u = `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${p.lat}&lon=${p.lng}`;
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(u, { headers: { 'User-Agent': UA } });
      if (r.status === 429) { await new Promise((s) => setTimeout(s, 10e3 * (t + 1))); continue; }
      if (r.status >= 500) { await new Promise((s) => setTimeout(s, 3e3)); continue; }
      if (!r.ok) return null;
      return await r.json();
    } catch { await new Promise((s) => setTimeout(s, 2e3)); }
  }
  return null;
}

const fresh = prev && prev.builtAt && Date.now() - Date.parse(prev.builtAt) < MAX_AGE;
const all = { builtAt: fresh ? prev.builtAt : new Date().toISOString(), source: 'MET Norway', pts: {} };
const todo = [];
for (const [k, p] of pts) { if (fresh && prev.pts[k]) all.pts[k] = prev.pts[k]; else todo.push([k, p]); }
console.log(fresh ? `지난 결과(${prev.builtAt}) 재사용, 새 지점만 ${todo.length}곳 받기` : `새로 받기 ${todo.length}곳`);
let i = 0, ok = 0, fail = 0;
const t0 = Date.now();
// 동시에 4개, 요청 사이 0.1초 → 초당 10건 안팎(규칙: 20건 미만).
await Promise.all(Array.from({ length: 4 }, async () => {
  while (i < todo.length) {
    const [k, p] = todo[i++];
    const j = await fetchPoint(p);
    if (j) { all.pts[k] = summarize(j, p.country, p.lat, p.lng); ok++; }
    else { fail++; if (prev && prev.pts && prev.pts[k]) all.pts[k] = prev.pts[k]; }
    await new Promise((s) => setTimeout(s, 100));
  }
}));
console.log(`받음 ${ok}, 실패 ${fail} (${Math.round((Date.now() - t0) / 1000)}초)`);
// 지난 날짜는 지웁니다.
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
for (const k in all.pts) for (const d in all.pts[k]) if (d < addDays(today, -1)) delete all.pts[k][d];
function addDays(ds, n) { const d = new Date(ds + 'T00:00:00Z'); d.setUTCDate(d.getUTCDate() + n); return d.toISOString().slice(0, 10); }

await mkdir(`${SITE}/weather`, { recursive: true });
await writeFile(`${SITE}/weather/all.json`, JSON.stringify(all));
const idx = [];
for (const d of dates) {
  const o = {};
  for (const k in all.pts) if (all.pts[k][d]) o[k] = all.pts[k][d];
  if (!Object.keys(o).length) continue;
  await writeFile(`${SITE}/weather/${d}.json`, JSON.stringify({ date: d, builtAt: all.builtAt, pts: o }));
  idx.push(d);
}
await writeFile(`${SITE}/weather/index.json`, JSON.stringify({ builtAt: all.builtAt, source: 'MET Norway', dates: idx }));
console.log(`날씨 파일: ${idx.join(', ') || '없음'}`);
