// 이글·버디 기준 가격: 골프장마다 "최근 같은 시간대(평일/주말 × 새벽·오전·오후·야간/트와일라잇)" 평균 가격을 만듭니다.
// - 오늘 모은 날짜별 데이터(days/real-*.json)에서 골프장·시간대별 중간 가격을 구해 오늘 값으로 기록하고,
// - 지난 수집 기록(baseline-hist.json)과 합쳐 최근 14번 수집의 평균을 기준 가격으로 씁니다.
// 사용법: node scripts/baseline.mjs <days 폴더> <이전 baseline-hist.json 또는 없음> <출력 폴더(site/days)>
// 출력: baseline.json(화면용: 골프장 id → {시간대 키: 기준 가격}), baseline-hist.json(다음 날 계산용 기록)
import { readdir, readFile, writeFile } from 'node:fs/promises';

const [daysDir, histFile, outDir] = process.argv.slice(2);
if (!daysDir || !outDir) { console.error('사용법: node scripts/baseline.mjs <days> <hist.json|-> <site/days>'); process.exit(1); }
const KEEP = 14;
// '평소 가격'(할인율 기준)은 서로 다른 수집일이 이만큼 쌓인 뒤에만 씁니다. 하루 이틀 값으로 '2주 평균'이라 부르지 않게요.
const MIN_DAYS = 7;
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜

// 화면과 같은 시간대 규칙: 새벽 ~7, 오전 7~11, 오후 11~(한국 16 / 그 외 14), 그 뒤는 야간·트와일라잇
const hourOf = (t) => { if (!t) return null; const m = String(t).match(/^(\d\d):(\d\d)/); if (m) return +m[1] + +m[2] / 60; const j = String(t).match(/(\d{1,2})時/) || String(t).match(/(\d{1,2})시대/); return j ? +j[1] : null; };
const slotOf = (t, country) => { const H = hourOf(t); if (H == null) return 'f'; const B = country === 'KR' ? 16 : 14; return H < 7 ? 'd' : H < 11 ? 'm' : H < B ? 'a' : 't'; };
const dayType = (date) => { const w = new Date(`${date}T00:00:00Z`).getUTCDay(); return w === 0 || w === 6 ? 'we' : 'wd'; };
const median = (a) => { const v = [...a].sort((x, y) => x - y); return v[v.length >> 1]; };

// 오늘 값: 골프장·키별로 티 날짜마다 중간값을 구하고, 날짜들의 평균을 냅니다.
const per = new Map(); // id -> key -> [medians]
for (const f of (await readdir(daysDir)).filter((x) => /^real-\d{4}-\d\d-\d\d\.json$/.test(x))) {
  const d = JSON.parse(await readFile(`${daysDir}/${f}`, 'utf8'));
  const dt = dayType(d.date);
  for (const c of d.courses) {
    const groups = new Map();
    for (const o of c.offers || []) {
      if (!(o.price > 0)) continue;
      // 양도·조인은 개인이 올린 가격이라 평소 가격 계산에서 뺍니다(추천 카드도 이 티타임은 고르지 않아요).
      if (/양도|조인/.test(o.site || '')) continue;
      const nine = /9\s*홀(?!\s*[Xx×]\s*2)|9H\b|ハーフ|9ホール/.test(`${o.layout || ''} ${o.plan || ''} ${o.round || ''}`);
      const key = `${dt}:${slotOf(String(o.time || '').split(',')[0], c.country)}${nine ? ':9' : ''}`;
      if (!groups.has(key)) groups.set(key, []);
      groups.get(key).push(o.price);
    }
    for (const [key, prices] of groups) {
      if (!per.has(c.id)) per.set(c.id, new Map());
      const m = per.get(c.id);
      if (!m.has(key)) m.set(key, []);
      m.get(key).push(median(prices));
      m.get(key).n = (m.get(key).n || 0) + prices.length;
      // 그 날짜의 가장 싼 값도 남겨, '평소 최저가'(날짜별 최저가의 평균)를 만듭니다.
      (m.get(key).lo ??= []).push(Math.min(...prices));
    }
  }
}

let hist = { h: {} };
if (histFile && histFile !== '-') { try { hist = JSON.parse(await readFile(histFile, 'utf8')); } catch { console.log('이전 기록 없음: 오늘 값으로 시작'); } }
if (!hist || typeof hist.h !== 'object') hist = { h: {} };
// 2026-12-08까지의 평소 최저가 기록에는 양도·조인 가격이 섞여 있어 버리고 새로 쌓습니다.
const L_SINCE = '2026-12-08';
for (const keys of Object.values(hist.l || {})) for (const k of Object.keys(keys)) keys[k] = keys[k].filter(([d]) => d > L_SINCE);
for (const [id, m] of per) {
  hist.h[id] ??= {};
  for (const [key, meds] of m) {
    if ((meds.n || 0) < 3) continue; // 표본이 너무 적으면 기록하지 않음
    const v = Math.round(meds.reduce((a, b) => a + b, 0) / meds.length);
    const rows = (hist.h[id][key] ?? []).filter(([d]) => d !== today);
    rows.push([today, v]);
    hist.h[id][key] = rows.sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-KEEP);
    // 평소 최저가: 날짜가 3개 이상일 때만(한두 날짜의 특가가 '평소'가 되지 않게)
    if ((meds.lo || []).length >= 3) {
      hist.l ??= {}; hist.l[id] ??= {};
      const lv = median(meds.lo); // 하루 이틀 튀는 값에 끌려가지 않게 중간값
      const lr = (hist.l[id][key] ?? []).filter(([d]) => d !== today); lr.push([today, lv]);
      hist.l[id][key] = lr.sort((a, b) => (a[0] < b[0] ? -1 : 1)).slice(-KEEP);
    }
  }
}
// 오래된 기록 정리(최근 30일 안에 한 번도 안 보인 골프장은 지움)
const cut = new Date(Date.now() - 30 * 864e5).toISOString().slice(0, 10);
for (const id of Object.keys(hist.h)) { for (const k of Object.keys(hist.h[id])) if (!hist.h[id][k].some(([d]) => d >= cut)) delete hist.h[id][k]; if (!Object.keys(hist.h[id]).length) delete hist.h[id]; }
hist.asof = today;

const base = {};
for (const [id, keys] of Object.entries(hist.h)) {
  base[id] = {};
  for (const [k, rows] of Object.entries(keys)) base[id][k] = Math.round(rows.reduce((a, [, v]) => a + v, 0) / rows.length);
}
const low = {};
for (const [id, keys] of Object.entries(hist.l || {})) {
  for (const k of Object.keys(keys)) if (!keys[k].some(([d]) => d >= cut)) delete keys[k];
  if (!Object.keys(keys).length) { delete hist.l[id]; continue; }
  low[id] = {};
  for (const [k, rows] of Object.entries(keys)) if (rows.length >= MIN_DAYS) low[id][k] = Math.round(rows.reduce((a, [, v]) => a + v, 0) / rows.length);
  if (!Object.keys(low[id]).length) delete low[id];
}
await writeFile(`${outDir}/baseline-hist.json`, JSON.stringify(hist));
await writeFile(`${outDir}/baseline.json`, JSON.stringify({ asof: today, days: KEEP, b: base, l: low }));
console.log(`기준 가격: 골프장 ${Object.keys(base).length}곳 (${today}, 최근 ${KEEP}번 수집 평균)`);
