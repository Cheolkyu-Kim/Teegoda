// 매일 수집 누락 검사: 이번 원본(data/)과 지난번 사이트 원본(data 브랜치의 data/)을 출처·날짜·국가별로 비교합니다.
// - 같은 날짜끼리만 비교합니다(새로 들어온 날짜·빠진 지난 날짜는 비교 안 함).
// - 이번에 새로 못 받아 지난 수집분으로 채운 파일(--fresh 목록에 없는 파일)도 알려 줍니다.
// 사용법: node scripts/gap-check.mjs <이번 data> <지난 data> [--fresh 새로 받은 파일 목록.txt] [--out 결과.json]
// 결과: 표준 출력에 "누락 의심 N건"과 목록, GITHUB_STEP_SUMMARY 가 있으면 같은 내용을 표로. 종료 코드는 늘 0.
import { readdir, readFile, writeFile, appendFile } from 'node:fs/promises';
import { ovKey } from './overseas-names.mjs';
import { AGENCY, DROPPED } from './new-sources.mjs';

const [cur, prev] = process.argv.slice(2).filter((a, i, arr) => !a.startsWith('--') && !(arr[i - 1] || '').startsWith('--'));
const opt = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : null; };
const freshList = opt('fresh') ? new Set((await readFile(opt('fresh'), 'utf8')).split(/\s+/).filter(Boolean)) : null;
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
// 가까운 날짜(오늘부터 7일 안)는 예약 마감으로 줄어드는 게 보통이라(라쿠텐 해외는 약 1주 전 마감, 일본·한국은 오늘·내일),
// 그 출처의 먼 날짜가 멀쩡하면 '참고(마감 추정)'로만 보여 주고 누락 건수에 넣지 않습니다.
const nearEnd = new Date(Date.parse(today) + 7 * 86400e3).toISOString().slice(0, 10);
const isNear = (d) => d && d < nearEnd;
const tomorrow = new Date(Date.parse(today) + 86400e3).toISOString().slice(0, 10);
const SKIP = /^(doubleeagle|raw-sample)/;

// 파일 이름 → 출처 이름(골프세이버스는 묶음 s0~s3 따로: 묶음 하나가 통째로 빠진 것도 보이게), 날짜
// 이달 요금표만 공개하는 예약처: 다음 달 날짜가 비어 있는 게 정상이라 '뒤 날짜·일부 날짜 비어 있음' 검사에서 뺍니다.
// 티타임스 베트남·골프부킹비엣남은 공휴일(설 연휴 등) 요금을 따로 알려 줘서 그날을 비워 두는 게 정상이에요. 기간별 요금표를 쓰는 동남아 여행사도 같아요.
const MONTH_ONLY = new Set(['baygolf', 'flightgolf', 'teetimesvn', 'gbvietnam', 'travellao', 'swingcm', 'thaigolfjp', 'bluemango', 'mgb', 'bookgolfvn', 'golfphuket', 'phuketgolfnet', 'phuketleisure', 'cambodiagd']);
const keyOf = (f) => {
  const d = (f.match(/\d{4}-\d{2}-\d{2}/) || [])[0] || null;
  const src = f.replace(/\.json$/, '').replace(/-?\d{4}-\d{2}-\d{2}/, '').replace(/-japan$/, '');
  return { src, d };
};
const fileDates = new Set(); // 이번 원본에 날짜별 파일이 있는 날짜(모든 날짜를 한 파일에 담는 출처는 더 먼 날짜도 있어서 빼요)
async function load(dir) {
  const out = new Map(); // `${src}|${date}` -> {rows, courses:Set, cc:Map}
  let files = [];
  try { files = (await readdir(dir)).filter((f) => f.endsWith('.json') && !SKIP.test(f)); } catch { return out; }
  for (const f of files) {
    const { src, d } = keyOf(f);
    if (DROPPED.has(src)) continue; // 일부러 뺀 예약처는 '출처 없음'으로 알리지 않아요
    if (d && dir === cur) fileDates.add(d);
    let rows;
    try { rows = JSON.parse(await readFile(`${dir}/${f}`, 'utf8')); } catch { continue; }
    if (!Array.isArray(rows)) rows = rows?.rows || [];
    for (const r of rows) {
      const date = d || r.playDate || r.date || null;
      if (!date || date < today) continue;
      const k = `${src}|${date}`;
      if (!out.has(k)) out.set(k, { rows: 0, courses: new Set(), cc: new Map() });
      const o = out.get(k);
      o.rows++;
      o.courses.add(String(r.courseId ?? r.courseName ?? ''));
      const cc = r.country || null;
      if (cc) { if (!o.cc.has(cc)) o.cc.set(cc, new Set()); o.cc.get(cc).add(String(r.courseId ?? r.courseName ?? '')); }
    }
    if (!rows.length && d && d >= today) { const k = `${src}|${d}`; if (!out.has(k)) out.set(k, { rows: 0, courses: new Set(), cc: new Map() }); }
  }
  return out;
}
const A = await load(cur);
const B = await load(prev);
const issues = [];
const notes = []; // 누락 건수에 넣지 않는 참고
// 1) 출처·날짜별 골프장 수가 크게 줄었거나 0이 된 곳
const bySrc = new Map();
for (const [k, b] of B) {
  const a = A.get(k);
  const [src, date] = k.split('|');
  if (!bySrc.has(src)) bySrc.set(src, { a: 0, b: 0, dates: 0, low: [], lowNear: [], gone: [] });
  const s = bySrc.get(src);
  if (!a) { if (b.courses.size) s.gone.push(date); continue; } // 지난번엔 있던 날짜 파일이 이번에 없음
  s.a += a.courses.size; s.b += b.courses.size; s.dates++;
  if (b.courses.size >= 10 && a.courses.size < b.courses.size * 0.6) (isNear(date) ? s.lowNear : s.low).push(`${date} ${b.courses.size}→${a.courses.size}`);
  // 2) 나라별: 지난번 5곳 이상이던 나라가 절반 아래로
  for (const [cc, set] of b.cc) {
    const now = a.cc.get(cc)?.size || 0;
    if (set.size >= 5 && now < set.size * 0.5) issues.push({ kind: '나라 줄어듦', src, date, cc, before: set.size, after: now });
  }
}
for (const [src, s] of bySrc) {
  if (s.gone.length && s.dates) issues.push({ kind: '날짜 빠짐', src, dates: s.gone.length, detail: s.gone.slice(0, 6).join(', ') });
  // 먼 날짜도 줄었으면 가까운 날짜까지 함께 누락으로, 가까운 날짜만 줄었으면 참고로
  const low = s.low.length ? [...s.lowNear, ...s.low] : s.low;
  if (low.length) issues.push({ kind: '골프장 줄어듦', src, dates: low.length, detail: low.slice(0, 6).join(', ') + (low.length > 6 ? ' …' : '') });
  if (!s.low.length && s.lowNear.length) notes.push({ kind: '가까운 날짜 마감(정상 추정)', src, dates: s.lowNear.length, detail: s.lowNear.slice(0, 4).join(', ') + (s.lowNear.length > 4 ? ' …' : '') });
}
// 3) 지난번엔 있었는데 이번에 아예 없는 출처
const srcA = new Set([...A.keys()].map((k) => k.split('|')[0]));
for (const src of new Set([...B.keys()].map((k) => k.split('|')[0]))) if (!srcA.has(src)) issues.push({ kind: '출처 없음', src });
// 3-1) 가까운 날짜에는 가격이 있는데 그 뒤 날짜가 5일 이상 이어서 모두 0곳인 출처.
// 지난번과 비교만 하면 계속 0→0 이라 안 잡혀요(2026-12-26: 골프랜드 1월 날짜가 처음부터 0곳이었는데 매일 '누락 없음'으로 나옴).
const srcDates = new Map();
for (const [k, a] of A) { const [src, d] = k.split('|'); if (!srcDates.has(src)) srcDates.set(src, []); srcDates.get(src).push([d, a.courses.size]); }
for (const [src, list] of srcDates) {
  list.sort((x, y) => (x[0] < y[0] ? -1 : 1));
  const last = list.findLastIndex(([, n]) => n > 0);
  const empty = list.slice(last + 1);
  if (last >= 0 && empty.length >= 5 && !MONTH_ONLY.has(src)) issues.push({ kind: '뒤 날짜가 계속 비어 있음', src, dates: empty.length, detail: `${list[last][0]} ${list[last][1]}곳 → ${empty[0][0]}부터 0곳` });
}
// 3-2) 다른 날짜는 거의 다 있는데 몇 날짜만 비었거나 파일이 없는 출처(차단·끊김). 새로 들어온 날짜는 지난번과 비교할 게 없어 따로 봅니다.
const allDates = [...fileDates].filter((d) => d >= today && !isNear(d)).sort();
for (const [src, list] of srcDates) {
  const n = new Map(list);
  const got = allDates.filter((d) => n.get(d) > 0);
  const lost = allDates.filter((d) => !n.get(d));
  const typical = got.map((d) => n.get(d)).sort((x, y) => x - y)[got.length >> 1] || 0;
  if (!MONTH_ONLY.has(src) && lost.length && typical >= 20 && got.length >= allDates.length * 0.6 && !issues.some((i) => i.src === src && i.kind === '뒤 날짜가 계속 비어 있음')) issues.push({ kind: '일부 날짜만 비어 있음', src, dates: lost.length, detail: `${lost.slice(0, 6).join(', ')} (다른 날짜는 보통 ${typical}곳)` });
}
// 3-3) 골프장 이름이 한국어·일본어뿐인 여행사(AGENCY)는 번호로 정식 이름을 잇는데, 새 골프장이 안 이어지면 같은 골프장 카드가 둘로 갈라져요(2027-01-01 블루망고투어 32곳).
// 영어 이름도 이름표에 없으면 갈라집니다(2027-01-02 푸켓골프레저가 새해 요금을 올리면서 2곳).
const { byId: LINK, names: NAMES } = JSON.parse(await readFile(new URL('../collectors/geo/overseas-names.json', import.meta.url), 'utf8'));
const loose = new Map();
for (const f of await readdir(cur)) {
  const { src } = keyOf(f);
  if (!AGENCY[src] || !f.endsWith('.json')) continue;
  let rows; try { rows = JSON.parse(await readFile(`${cur}/${f}`, 'utf8')); } catch { continue; }
  for (const r of Array.isArray(rows) ? rows : []) if (r.courseName && !LINK[`sea-${AGENCY[src][1]}-${r.courseId}`] && !NAMES[ovKey(r.country, r.courseName)]) { if (!loose.has(src)) loose.set(src, new Set()); loose.get(src).add(`${r.courseName}(${r.courseId})`); }
}
for (const [src, set] of loose) issues.push({ kind: '골프장 이름 연결 안 됨', src, detail: `${set.size}곳: ${[...set].slice(0, 5).join(', ')}${set.size > 5 ? ' …' : ''}` });
// 4) 이번에 새로 못 받아 지난 수집분으로 채운 파일
if (freshList) {
  const filled = new Map();
  for (const f of await readdir(cur)) {
    if (!f.endsWith('.json') || SKIP.test(f) || freshList.has(f)) continue;
    const { src, d } = keyOf(f);
    if (d && d < today) continue;
    // 오늘·내일은 마감으로 비는 게 정상이라 빈 파일은 빼요. 새로 받은 목록에 없는데 가격이 있으면 못 받아서 지난 것으로 채운 파일이에요.
    if (d && d <= tomorrow && !A.get(`${src}|${d}`)?.rows) continue;
    if (d && !(B.get(`${src}|${d}`)?.courses.size)) continue; // 지난번에도 비어 있던 것(예: 막힌 출처)은 빼요
    filled.set(src, (filled.get(src) || 0) + 1);
  }
  for (const [src, n] of filled) issues.push({ kind: '새로 못 받음(지난 것 유지)', src, files: n });
}
// 나라 줄어듦은 출처·나라별로 묶어서 보여 줍니다
const grouped = [];
const cn = new Map();
for (const i of issues) {
  if (i.kind !== '나라 줄어듦') { grouped.push(i); continue; }
  const k = `${i.src}|${i.cc}`;
  if (!cn.has(k)) cn.set(k, { kind: '나라 줄어듦', src: i.src, cc: i.cc, dates: 0, ex: [], all: [] });
  const g = cn.get(k); g.dates++; g.all.push(i.date); if (g.ex.length < 4) g.ex.push(`${i.date} ${i.before}→${i.after}`);
}
for (const g of cn.values()) {
  const far = g.ex.length && g.all.some((d) => !isNear(d));
  (far ? grouped : notes).push({ ...g, kind: far ? g.kind : '가까운 날짜 마감(정상 추정)', detail: g.ex.join(', ') + (g.dates > 4 ? ' …' : '') });
}
const line = (i) => `- [${i.kind}] ${i.src}${i.cc ? ` ${i.cc}` : ''}${i.dates ? ` · 날짜 ${i.dates}개` : ''}${i.files ? ` · 파일 ${i.files}개` : ''}${i.detail ? ` · ${i.detail}` : ''}`;
const total = [...bySrc].map(([src, s]) => `${src} ${s.b}→${s.a}`).join(', ');
console.log(`누락 의심 ${grouped.length}건`);
for (const i of grouped) console.log(line(i));
if (notes.length) { console.log(`참고 ${notes.length}건(누락 아님)`); for (const i of notes) console.log(line(i)); }
console.log(`출처별 골프장 수 합계(같은 날짜끼리, 지난번→이번): ${total}`);
if (opt('out')) await writeFile(opt('out'), JSON.stringify({ at: new Date().toISOString(), issues: grouped, notes, totals: Object.fromEntries([...bySrc].map(([k, s]) => [k, { before: s.b, after: s.a, dates: s.dates }])) }, null, 1));
if (process.env.GITHUB_STEP_SUMMARY) {
  await appendFile(process.env.GITHUB_STEP_SUMMARY, `## 누락 검사: 의심 ${grouped.length}건\n\n${grouped.map(line).join('\n') || '없음'}\n${notes.length ? `\n참고(누락 아님):\n${notes.map(line).join('\n')}\n` : ''}\n| 출처 | 지난번 | 이번 | 비교 날짜 |\n|---|---|---|---|\n${[...bySrc].map(([k, s]) => `| ${k} | ${s.b} | ${s.a} | ${s.dates} |`).join('\n')}\n`);
}
