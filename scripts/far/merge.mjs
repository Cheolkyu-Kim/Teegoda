// 이번에 받은 먼 날짜 원본(data/*.json)을 보관함(far-data 브랜치를 꺼낸 폴더)에 합칩니다.
// 보관함: far/<날짜>/<파일>.gz + far-index.json { 예약처: { 날짜: { at: 받은 시각, n: 골프장 수, r: 가격 수 } } }
// - 지난번 10곳 이상이던 날짜가 절반 아래로 줄면(중간에 끊김·차단) 한 번은 지난 가격을 두고, 다음에 받아도 그러면 받아들입니다.
// - 가격이 하나도 없는 날짜(아직 안 열림)는 3일 뒤 다시 봅니다.
// - 매일 수집이 맡는 날짜(30일 안)로 들어왔거나, 21일 넘게 새로 못 받은 가격은 뺍니다(너무 오래된 가격을 보여 주지 않게).
// 사용법: node scripts/far/merge.mjs <보관함 폴더> <이번 원본 폴더> [--report 파일.md]
import { readdir, readFile, writeFile, mkdir, unlink } from 'node:fs/promises';
import { gzipSync } from 'node:zlib';
import { SOURCES, CYCLE, NEAR, kstToday, addDays } from './sources.mjs';

export const STALE = 21;
const coursesOf = (rows) => new Set(rows.map((r) => String(r.courseId ?? r.courseName))).size;
const slim = (rows) => rows.map(({ fetchedAt, ...r }) => r); // 받은 시각은 색인(at)에 있으니 행마다 두지 않아요
const drop = (f) => unlink(f).catch(() => {});

export async function merge(store, inDir, now = Date.now()) {
  const idxFile = `${store}/far-index.json`;
  const index = JSON.parse(await readFile(idxFile, 'utf8').catch(() => '{}'));
  const today = kstToday(now), stamp = new Date(now).toISOString(), first = addDays(today, NEAR), log = [];
  const have = new Set(await readdir(inDir).catch(() => []));
  for (const [src, s] of Object.entries(SOURCES)) {
    const mine = (index[src] ??= {});
    if (s.never0) for (const [d, v] of Object.entries(mine)) if (!v.n) delete mine[d]; // 못 받은 날짜는 '안 받은 날짜'로 되돌려 맨 앞에서 다시 받아요
    for (let i = NEAR - 1; i < s.days; i++) {
      const d = addDays(today, i);
      const parts = [];
      for (const f of s.files.map((x) => x.replace('D', d))) {
        if (!have.has(f)) continue;
        try { const r = JSON.parse(await readFile(`${inDir}/${f}`, 'utf8')); if (Array.isArray(r)) parts.push([f, r]); } catch { log.push(`${src} ${d}: ${f} 을 읽지 못함`); }
      }
      if (!parts.length) continue;
      const rows = parts.flatMap(([, r]) => r), n = coursesOf(rows), old = mine[d];
      if (s.never0 && !n) { log.push(`${src} ${d}: 받지 못함(차단·끊김), 다음에 다시 받음`); continue; }
      if (old?.n >= 10 && n < old.n * 0.5 && !old.miss) { old.miss = 1; log.push(`${src} ${d}: 골프장 ${old.n}→${n}곳으로 줄어 지난 가격 유지`); continue; }
      await mkdir(`${store}/far/${d}`, { recursive: true });
      for (const [f, r] of parts) {
        if (r.length) await writeFile(`${store}/far/${d}/${f}.gz`, gzipSync(JSON.stringify(slim(r)), { level: 9 }));
        else await drop(`${store}/far/${d}/${f}.gz`);
      }
      mine[d] = { at: rows.length ? stamp : new Date(now - (CYCLE - 3) * 864e5).toISOString(), n, r: rows.length };
    }
    for (const [d, v] of Object.entries(mine)) {
      const old = now - Date.parse(v.at) > STALE * 864e5;
      // 30일 안으로 막 들어온 날짜는 매일 수집이 받을 때까지 며칠 더 둡니다(사이트에서 하루 비지 않게).
      if (d >= addDays(first, -3) && !old) continue;
      if (d >= first && v.n) log.push(`${src} ${d}: ${STALE}일 넘게 새로 못 받아 뺌`);
      delete mine[d];
      for (const f of s.files) await drop(`${store}/far/${d}/${f.replace('D', d)}.gz`);
    }
  }
  await writeFile(idxFile, JSON.stringify(index));
  return { index, log };
}

export function report(index, now = Date.now()) {
  const lines = ['| 예약처 | 가격이 있는 날짜 | 가장 먼 날짜 | 날짜당 골프장(평균) | 최근 8일 안에 받음 |', '|---|---|---|---|---|'];
  for (const [src, m] of Object.entries(index)) {
    const e = Object.entries(m).filter(([, v]) => v.n).sort(([a], [b]) => (a < b ? -1 : 1));
    const ok = Object.values(m).filter((v) => now - Date.parse(v.at) < (CYCLE + 1) * 864e5).length;
    lines.push(`| ${src} | ${e.length} | ${e.at(-1)?.[0] || '-'} | ${e.length ? Math.round(e.reduce((a, [, v]) => a + v.n, 0) / e.length) : 0} | ${ok}/${Object.keys(m).length} |`);
  }
  return lines.join('\n');
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { index, log } = await merge(process.argv[2], process.argv[3]);
  const md = `## 31일 이후 가격 보관함\n\n${report(index)}\n${log.length ? `\n${log.map((l) => `- ${l}`).join('\n')}\n` : ''}`;
  console.log(md);
  const i = process.argv.indexOf('--report');
  if (i > 0) await writeFile(process.argv[i + 1], md);
}
