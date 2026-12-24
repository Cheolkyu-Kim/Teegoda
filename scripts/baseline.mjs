// 이글·버디 기준 가격: 골프장마다 "최근 같은 시간대(평일/주말 × 새벽·오전·오후·야간/트와일라잇)" 평균 가격을 만듭니다.
// - 오늘 모은 날짜별 데이터(days/real-*.json)에서 골프장·시간대별 중간 가격을 구해 오늘 값으로 기록하고,
// - 지난 수집 기록(baseline-hist.json)과 합쳐 최근 14번 수집의 평균을 기준 가격으로 씁니다.
// 사용법: node scripts/baseline.mjs <days 폴더> <이전 baseline-hist.json 또는 없음> <출력 폴더(site/days)>
// 출력: baseline.json(화면용: 골프장 id → {시간대 키: 기준 가격}), baseline-hist.json(다음 날 계산용 기록)
import { isHalf } from './half.mjs';
import { dayType } from './holidays.mjs';
import { readdir, readFile, writeFile } from 'node:fs/promises';

const [daysDir, histFile, outDir] = process.argv.slice(2);
if (!daysDir || !outDir) { console.error('사용법: node scripts/baseline.mjs <days> <hist.json|-> <site/days>'); process.exit(1); }
const KEEP = 14;
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜

// 화면과 같은 시간대 규칙: 새벽 ~7, 오전 7~11, 오후 11~(한국 16 / 그 외 14), 그 뒤는 야간·트와일라잇
const hourOf = (t) => { if (!t) return null; const m = String(t).match(/^(\d\d):(\d\d)/); if (m) return +m[1] + +m[2] / 60; const j = String(t).match(/(\d{1,2})時/) || String(t).match(/(\d{1,2})시대/); return j ? +j[1] : null; };
const slotOf = (t, country) => { const H = hourOf(t); if (H == null) return 'f'; const B = country === 'KR' ? 16 : 14; return H < 7 ? 'd' : H < 11 ? 'm' : H < B ? 'a' : 't'; };
const median = (a) => { const v = [...a].sort((x, y) => x - y); return v[v.length >> 1]; };

// 오늘 값: 골프장·키별로 티 날짜마다 중간값을 구하고, 날짜들의 평균을 냅니다.
// 한 예약처가 같은 골프장을 날짜에 따라 다른 통화로 팔기도 해서(바이골프: 태국 골프장인데 일부만 위안화),
// 골프장(id)마다 가장 많이 쓰인 통화 하나만 평소 가격에 씁니다. 다른 통화 가격을 섞으면 숫자 크기가 달라 평균이 엉터리가 돼요.
const files = (await readdir(daysDir)).filter((x) => /^real-\d{4}-\d\d-\d\d\.json$/.test(x));
const days = [];
for (const f of files) days.push(JSON.parse(await readFile(`${daysDir}/${f}`, 'utf8')));
const curCount = new Map(); // id -> Map(cur -> n)
for (const d of days) for (const c of d.courses) for (const o of c.offers || []) {
  if (!(o.price > 0)) continue;
  const m = curCount.get(c.id) ?? new Map(); curCount.set(c.id, m);
  const k = o.cur || 'KRW'; m.set(k, (m.get(k) || 0) + 1);
}
const mainCur = new Map([...curCount].map(([id, m]) => [id, [...m].sort((a, b) => b[1] - a[1])[0][0]]));
const per = new Map(); // id -> key -> [medians]
for (const d of days) {
  for (const c of d.courses) {
    const dt = dayType(d.date, c.country); // 공휴일·일본 연말연시는 따로(ho, scripts/holidays.mjs)
    const groups = new Map();
    for (const o of c.offers || []) {
      if (!(o.price > 0)) continue;
      if ((o.cur || 'KRW') !== mainCur.get(c.id)) continue; // 다른 통화 가격은 평소 가격에서 뺍니다
      if (o.guest || o.fu || o.dk || o.hu) continue; // 결제 수수료 금액을 모르는 가격(fu)도 뺍니다
       // 숙박객 전용 플랜은 일반 손님 기준 '평소 가격'에서 뺍니다
      if (/양도|조인/.test(o.site || '')) continue; // 양도·조인은 개인이 올린 값(조인은 여러 명 합계도 섞임)이라 '평소 가격'에서 뺍니다
      const nine = isHalf(o); // 9홀(하프) 판별은 scripts/half.mjs 한 곳에서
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
// 골프장 통화가 바뀌면(예약처가 표시 통화를 바꿈) 그 골프장의 지난 기록은 다른 통화라 버리고 새로 쌓습니다.
// 통화 기록이 없던 예전 기록은 오늘 통화와 같다고 봅니다. 오늘 가격이 없어 통화를 모르는 골프장은 cur 를 비워 두고(화면이 할인을 숨김) 짐작하지 않아요.
hist.cur ??= {};
for (const [id, cur] of mainCur) {
  if (hist.cur[id] && hist.cur[id] !== cur) { delete hist.h[id]; if (hist.l) delete hist.l[id]; }
  hist.cur[id] = cur;
}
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
for (const id of Object.keys(hist.cur)) if (!hist.h[id] && !(hist.l || {})[id]) delete hist.cur[id];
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
  for (const [k, rows] of Object.entries(keys)) low[id][k] = Math.round(rows.reduce((a, [, v]) => a + v, 0) / rows.length);
}
// 화면이 쓰는 기준값(u)과, 그 값이 '평소 최저가' 몇 번 수집으로 만들어졌는지(n).
// u 는 평소 최저가가 있으면 그 값, 없으면 평균 판매가입니다. n 은 평소 최저가 기록 수라서, 평균 판매가만 있는 곳은 0 이에요.
// 화면은 묶인 예약처들 중 가장 낮은 u 를 기준으로 삼고, 그 기준의 n 이 MIN 번 미만이면 할인으로 보지 않습니다.
// (평균 판매가는 일본 숙박·식사 플랜 등이 섞여 부풀 수 있어 할인 판단에는 쓰지 않고, 더 싼 예약처가 있는지 확인하는 데만 씁니다.)
const MIN = 3;
const use = {}, cnt = {};
for (const id of new Set([...Object.keys(base), ...Object.keys(low)])) {
  for (const k of new Set([...Object.keys(base[id] || {}), ...Object.keys(low[id] || {})])) {
    // 지난 기록 평균이 오늘 다시 계산한 평소 최저가보다 높으면 오늘 값을 씁니다. 예전 기록에 비싼 날(연말연시 등)이 섞여 있어도
    // 할인이 부풀지 않게, 의심스러우면 할인이 작게 보이는 쪽으로 잡아요.
    const tl = ((per.get(id) || new Map()).get(k) || {}).lo, tv = tl && tl.length ? median(tl) : null;
    const lv0 = (low[id] || {})[k], lv = lv0 > 0 && tv > 0 ? Math.min(lv0, tv) : lv0, v = lv > 0 ? lv : (base[id] || {})[k];
    if (!(v > 0)) continue;
    // 오늘 데이터로 평소 최저가를 다시 확인할 수 없으면(그 시간대 가격이 오늘 하나도 없음) 지난 기록만 믿지 않고 할인 판단에서 뺍니다(n=0).
    (use[id] ??= {})[k] = v; (cnt[id] ??= {})[k] = lv > 0 && tv > 0 ? hist.l[id][k].length : 0;
  }
}
await writeFile(`${outDir}/baseline-hist.json`, JSON.stringify(hist));
await writeFile(`${outDir}/baseline.json`, JSON.stringify({ asof: today, days: KEEP, min: MIN, b: base, l: low, u: use, n: cnt, cur: Object.fromEntries(Object.keys(use).filter((id) => hist.cur[id]).map((id) => [id, hist.cur[id]])) }));
console.log(`기준 가격: 골프장 ${Object.keys(base).length}곳 (${today}, 최근 ${KEEP}번 수집 평균)`);
