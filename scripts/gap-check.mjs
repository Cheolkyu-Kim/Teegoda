// 매일 수집 누락 검사: 이번 원본(data/)과 지난번 사이트 원본(data 브랜치의 data/)을 출처·날짜·국가별로 비교합니다.
// - 같은 날짜끼리만 비교합니다(새로 들어온 날짜·빠진 지난 날짜는 비교 안 함).
// - 이번에 새로 못 받아 지난 수집분으로 채운 파일(--fresh 목록에 없는 파일)도 알려 줍니다.
// 사용법: node scripts/gap-check.mjs <이번 data> <지난 data> [--fresh 새로 받은 파일 목록.txt] [--out 결과.json]
// 결과: 표준 출력에 "누락 의심 N건"과 목록, GITHUB_STEP_SUMMARY 가 있으면 같은 내용을 표로. 종료 코드는 늘 0.
import { readdir, readFile, writeFile, appendFile } from 'node:fs/promises';

const [cur, prev] = process.argv.slice(2).filter((a, i, arr) => !a.startsWith('--') && !(arr[i - 1] || '').startsWith('--'));
const opt = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : null; };
const freshList = opt('fresh') ? new Set((await readFile(opt('fresh'), 'utf8')).split(/\s+/).filter(Boolean)) : null;
const today = new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
const SKIP = /^(doubleeagle|raw-sample)/;

// 파일 이름 → 출처 이름(골프세이버스는 묶음 s0~s3 따로: 묶음 하나가 통째로 빠진 것도 보이게), 날짜
const keyOf = (f) => {
  const d = (f.match(/\d{4}-\d{2}-\d{2}/) || [])[0] || null;
  const src = f.replace(/\.json$/, '').replace(/-?\d{4}-\d{2}-\d{2}/, '').replace(/-japan$/, '');
  return { src, d };
};
async function load(dir) {
  const out = new Map(); // `${src}|${date}` -> {rows, courses:Set, cc:Map}
  let files = [];
  try { files = (await readdir(dir)).filter((f) => f.endsWith('.json') && !SKIP.test(f)); } catch { return out; }
  for (const f of files) {
    const { src, d } = keyOf(f);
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
// 1) 출처·날짜별 골프장 수가 크게 줄었거나 0이 된 곳
const bySrc = new Map();
for (const [k, b] of B) {
  const a = A.get(k);
  const [src, date] = k.split('|');
  if (!bySrc.has(src)) bySrc.set(src, { a: 0, b: 0, dates: 0, low: [], gone: [] });
  const s = bySrc.get(src);
  if (!a) { if (b.courses.size) s.gone.push(date); continue; } // 지난번엔 있던 날짜 파일이 이번에 없음
  s.a += a.courses.size; s.b += b.courses.size; s.dates++;
  if (b.courses.size >= 10 && a.courses.size < b.courses.size * 0.6) s.low.push(`${date} ${b.courses.size}→${a.courses.size}`);
  // 2) 나라별: 지난번 5곳 이상이던 나라가 절반 아래로
  for (const [cc, set] of b.cc) {
    const now = a.cc.get(cc)?.size || 0;
    if (set.size >= 5 && now < set.size * 0.5) issues.push({ kind: '나라 줄어듦', src, date, cc, before: set.size, after: now });
  }
}
for (const [src, s] of bySrc) {
  if (s.gone.length && s.dates) issues.push({ kind: '날짜 빠짐', src, dates: s.gone.length, detail: s.gone.slice(0, 6).join(', ') });
  if (s.low.length) issues.push({ kind: '골프장 줄어듦', src, dates: s.low.length, detail: s.low.slice(0, 6).join(', ') + (s.low.length > 6 ? ' …' : '') });
}
// 3) 지난번엔 있었는데 이번에 아예 없는 출처
const srcA = new Set([...A.keys()].map((k) => k.split('|')[0]));
for (const src of new Set([...B.keys()].map((k) => k.split('|')[0]))) if (!srcA.has(src)) issues.push({ kind: '출처 없음', src });
// 4) 이번에 새로 못 받아 지난 수집분으로 채운 파일
if (freshList) {
  const filled = new Map();
  for (const f of await readdir(cur)) {
    if (!f.endsWith('.json') || SKIP.test(f) || freshList.has(f)) continue;
    const { src, d } = keyOf(f);
    if (d && d < today) continue;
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
  if (!cn.has(k)) cn.set(k, { kind: '나라 줄어듦', src: i.src, cc: i.cc, dates: 0, ex: [] });
  const g = cn.get(k); g.dates++; if (g.ex.length < 4) g.ex.push(`${i.date} ${i.before}→${i.after}`);
}
for (const g of cn.values()) grouped.push({ ...g, detail: g.ex.join(', ') + (g.dates > 4 ? ' …' : '') });
const line = (i) => `- [${i.kind}] ${i.src}${i.cc ? ` ${i.cc}` : ''}${i.dates ? ` · 날짜 ${i.dates}개` : ''}${i.files ? ` · 파일 ${i.files}개` : ''}${i.detail ? ` · ${i.detail}` : ''}`;
const total = [...bySrc].map(([src, s]) => `${src} ${s.b}→${s.a}`).join(', ');
console.log(`누락 의심 ${grouped.length}건`);
for (const i of grouped) console.log(line(i));
console.log(`출처별 골프장 수 합계(같은 날짜끼리, 지난번→이번): ${total}`);
if (opt('out')) await writeFile(opt('out'), JSON.stringify({ at: new Date().toISOString(), issues: grouped, totals: Object.fromEntries([...bySrc].map(([k, s]) => [k, { before: s.b, after: s.a, dates: s.dates }])) }, null, 1));
if (process.env.GITHUB_STEP_SUMMARY) {
  await appendFile(process.env.GITHUB_STEP_SUMMARY, `## 누락 검사: 의심 ${grouped.length}건\n\n${grouped.map(line).join('\n') || '없음'}\n\n| 출처 | 지난번 | 이번 | 비교 날짜 |\n|---|---|---|---|\n${[...bySrc].map(([k, s]) => `| ${k} | ${s.b} | ${s.a} | ${s.dates} |`).join('\n')}\n`);
}
