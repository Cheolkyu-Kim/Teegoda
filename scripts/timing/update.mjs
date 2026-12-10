// 예약 타이밍 인사이트: "라운드 며칠 전에 잡으면 가격이 어땠나"를 매일 수집 기록으로 계속 갱신합니다.
// - 같은 골프장 × 예약처 × 티 날짜 × 시간대(새벽·오전·오후·야간, 시간 없는 플랜은 하나로)의 최저가를 수집일마다 기록하고,
// - 티 날짜가 지나면 그 묶음을 "8~14일 전 가격 대비 N일 전 가격"으로 정리해 날짜별 집계에 넣습니다.
// - 화면용 timing.json 은 최근 WINDOW 일(티 날짜 기준) 집계만 씁니다. 그래서 비수기·성수기로 바뀌면 숫자도 따라 바뀝니다.
// 사용법: node scripts/timing/update.mjs <state.json|-> <rows.jsonl> <출력 폴더(site/days)>
//   rows.jsonl: scripts/timing/extract.mjs 출력(한 수집일 또는 여러 수집일. 수집일 순서대로 처리)
// 출력: timing-hist.json.gz(다음 날 계산용 기록), timing.json(화면용)
import { readFile, writeFile } from 'node:fs/promises';
import { gzipSync, gunzipSync } from 'node:zlib';

const [stateFile, rowsFile, outDir] = process.argv.slice(2);
if (!rowsFile || !outDir) { console.error('사용법: node scripts/timing/update.mjs <state.json|-> <rows.jsonl> <site/days>'); process.exit(1); }
const WINDOW = 28;
// 대한민국 양도 티(개인·업체가 넘기는 티): 골팡·이츠골프 부킹 목록은 모두 양도라 따로 묶습니다.
export const isTransfer = (s) => /양도/.test(s) || s === '골팡' || s === '이츠골프';
// 날짜 구간: 기준은 8~14일 전(r)
export const BUCKETS = [['0', 0, 0], ['1', 1, 1], ['2', 2, 2], ['3', 3, 4], ['5', 5, 7], ['r', 8, 14], ['15', 15, 21], ['22', 22, 60]];
const bucketOf = (L) => BUCKETS.find(([, a, z]) => L >= a && L <= z)?.[0];
const day = (s) => Date.parse(`${s}T00:00:00Z`) / 864e5;
const iso = (n) => new Date(n * 864e5).toISOString().slice(0, 10);
const median = (a) => { const v = [...a].sort((x, y) => x - y); return v.length % 2 ? v[v.length >> 1] : (v[v.length / 2 - 1] + v[v.length / 2]) / 2; };

let st = { open: {}, col: {}, fin: {}, deal: {} };
if (stateFile && stateFile !== '-') { try { const buf = await readFile(stateFile); st = { ...st, ...JSON.parse((buf[0] === 0x1f ? gunzipSync(buf) : buf).toString('utf8')) }; } catch { console.log('이전 기록 없음: 오늘부터 시작'); } }

// 한 묶음(골프장·예약처·티 날짜·시간대)을 "8~14일 전 대비 N일 전" 변화로 바꿔 agg(그룹 → 구간 → 합계)에 더합니다.
function contrib(k, obs, aggOf) {
  const [co, , site, p] = k.split('|');
  const by = {};
  for (const [L, v] of Object.entries(obs)) (by[bucketOf(+L)] ??= []).push(v);
  if (!by.r) return;
  const ref = median(by.r);
  const we = [0, 6].includes(new Date(`${p}T00:00:00Z`).getUTCDay());
  const agg = aggOf(p, `${co}-${we ? 'we' : 'wd'}-${co === 'KR' && isTransfer(site) ? 'tr' : 'gen'}`);
  for (const [b, vs] of Object.entries(by)) {
    if (b === 'r') continue;
    const x = median(vs) / ref - 1;
    const a = (agg[b] ??= [0, 0, 0, 0, 0, 0]); // 묶음 수, 변화율 합, 싸짐, 비싸짐, 마감 확인 수, 마감
    a[0]++; a[1] += x; a[2] += x < -0.01 ? 1 : 0; a[3] += x > 0.01 ? 1 : 0;
  }
  // 그 사이 마감: 그 예약처가 그 티 날짜를 그 시점에 수집했는데 이 묶음이 없으면 마감(또는 내려감)으로 봅니다.
  const cl = st.col[`${site}|${p}`] || [];
  for (const [b, lo, hi] of BUCKETS.slice(1, 5)) {
    const L = cl.find((x) => x >= lo && x <= hi);
    if (L == null) continue;
    const a = (agg[b] ??= [0, 0, 0, 0, 0, 0]);
    a[4]++; if (!(L in obs)) a[5]++;
  }
}
// 날짜가 지난 묶음을 날짜별 집계(fin)로 옮깁니다.
function finalize(before) {
  for (const [k, obs] of Object.entries(st.open)) {
    if (k.split('|')[3] >= before) continue;
    contrib(k, obs, (p, g) => ((st.fin[p] ??= {})[g] ??= {}));
    delete st.open[k];
  }
  for (const k of Object.keys(st.col)) if (k.split('|')[1] < before) delete st.col[k];
}

const rows = (await readFile(rowsFile, 'utf8')).split('\n').filter(Boolean).map((l) => JSON.parse(l));
const cdates = [...new Set(rows.map((r) => r.c))].sort();
for (const c of cdates) {
  finalize(c);
  for (const r of rows) {
    if (r.c !== c || /조인/.test(r.s)) continue;
    const L = day(r.p) - day(c);
    if (L < 0) continue;
    const sl = r.sl && Object.keys(r.sl).length ? r.sl : { x: r.min };
    for (const [s, v] of Object.entries(sl)) (st.open[`${r.co}|${r.id}|${r.s}|${r.p}|${s}`] ??= {})[L] = v;
    const ck = `${r.s}|${r.p}`; (st.col[ck] ??= []).includes(L) || st.col[ck].push(L);
    // 티업 '특가' 표시 티가 라운드 며칠 전까지 보였는지(그날 수집에서 특가가 있는 가장 먼 날짜)
    if (r.s === '티업' && r.deal > 0) st.deal[c] = Math.max(st.deal[c] ?? 0, L);
  }
  st.asof = c;
  if (!st.first || c < st.first) st.first = c;
}
// 오래된 집계 정리
const cut = iso(day(st.asof) - 60);
for (const p of Object.keys(st.fin)) if (p < cut) delete st.fin[p];
for (const c of Object.keys(st.deal)) if (c < cut) delete st.deal[c];
await writeFile(`${outDir}/timing-hist.json.gz`, gzipSync(JSON.stringify(st)));

// 화면용: 최근 WINDOW 일 티 날짜의 집계
const from = iso(day(st.asof) - WINDOW);
const sum = {};
const pds = Object.keys(st.fin).filter((p) => p >= from && p < st.asof).sort();
for (const p of pds) for (const [g, bs] of Object.entries(st.fin[p])) for (const [b, a] of Object.entries(bs)) {
  const t = ((sum[g] ??= {})[b] ??= [0, 0, 0, 0, 0, 0]); a.forEach((v, i) => (t[i] += v));
}
// 아직 안 지난 티 날짜도 지금까지 본 만큼 더합니다(기준 8~14일 전 가격이 있는 묶음만).
for (const [k, obs] of Object.entries(st.open)) contrib(k, obs, (p, g) => (sum[g] ??= {}));
const groups = {};
for (const [g, bs] of Object.entries(sum)) {
  groups[g] = {};
  for (const [b, [n, s, ch, pr, gt, gn]] of Object.entries(bs)) {
    if (n < 20) continue;
    groups[g][b] = { n, avg: +(100 * s / n).toFixed(1), ch: Math.round(100 * ch / n), pr: Math.round(100 * pr / n), ...(gt >= 20 ? { gone: Math.round(100 * gn / gt) } : {}) };
  }
  if (!Object.keys(groups[g]).length) delete groups[g];
}
const dl = Object.entries(st.deal).filter(([c]) => c >= from).map(([, L]) => L);
const since = [st.first, iso(day(st.asof) - WINDOW - 30)].sort()[1];
const out = { asof: st.asof, since, days: pds.length, groups, ...(dl.length >= 3 ? { teeupDeal: median(dl) } : {}) };
await writeFile(`${outDir}/timing.json`, JSON.stringify(out));
console.log(`예약 타이밍: 기록 묶음 ${Object.keys(st.open).length}개, 지난 티 날짜 ${pds.length}일, 수집 ${since}~${st.asof}, 그룹 ${Object.keys(groups).length}개`);
