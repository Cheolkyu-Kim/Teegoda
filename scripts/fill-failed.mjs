// 수집기가 일부 골프장을 못 받았을 때(연결 끊김·시간 한도 등), 그 골프장만 지난번 사이트 원본(data 브랜치)의 가격으로 채웁니다.
// 수집기는 못 받은 목록을 data/<출처>.failed.txt 에 남깁니다(한 줄에 "날짜<TAB>골프장 주소", 날짜가 * 이면 모든 날짜).
// - 이번에 받은 골프장은 절대 덮어쓰지 않아요(목록에 있어도 이번 파일에 그 골프장이 있으면 그대로).
// - 오늘·내일 날짜는 예약 마감으로 비는 게 정상이라 채우지 않아요(keep-previous.sh 와 같은 규칙).
// - 지난 가격이 3일보다 오래됐으면 채우지 않아요(며칠째 못 받는 골프장이 옛 가격으로 계속 남지 않게).
// - 채운 줄에는 kept: true 를 붙여요.
// (2026-12-21: 골프세이버스 묶음 2개가 몇 시간 동안 연결 실패 → 날짜마다 골프장 73→15, 84→46곳으로 줄어 사이트에서 빠짐)
// 사용법: node scripts/fill-failed.mjs <data 폴더> [--out-src 채운 출처 목록.txt]
import { readdir, readFile, writeFile, appendFile } from 'node:fs/promises';
import { execFileSync } from 'node:child_process';

const dir = process.argv[2] || 'data';
const opt = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : null; };
const kst = (ms) => new Date(ms + 9 * 3600e3).toISOString().slice(0, 10);
const today = kst(Date.now());
const tomorrow = kst(Date.now() + 86400e3);
const MAX_AGE = 3 * 86400e3;
const urlOf = (r) => r.reserveUrl || r.url || null;
const idOf = (r) => r.courseId ?? urlOf(r);

function prevRows(file) {
  try { return JSON.parse(execFileSync('git', ['show', `origin/data:data/${file}`], { encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] })); } catch { return null; }
}

let total = 0;
const filledSrc = [];
for (const lf of (await readdir(dir)).filter((f) => f.endsWith('.failed.txt'))) {
  const base = lf.replace(/\.failed\.txt$/, '');
  const want = new Map(); // 날짜 또는 '*' -> Set(주소)
  for (const line of (await readFile(`${dir}/${lf}`, 'utf8')).split('\n')) {
    const [d, u] = line.split('\t');
    if (!d || !u) continue;
    if (!want.has(d)) want.set(d, new Set());
    want.get(d).add(u.trim());
  }
  if (!want.size) continue;
  let n = 0, courses = 0;
  const files = (await readdir(dir)).filter((f) => f.startsWith(`${base}-`) && /^\d{4}-\d{2}-\d{2}\.json$/.test(f.slice(base.length + 1)));
  for (const f of files) {
    const date = f.slice(base.length + 1, -5);
    if (date <= tomorrow || date < today) continue;
    const miss = new Set([...(want.get('*') || []), ...(want.get(date) || [])]);
    if (!miss.size) continue;
    const prev = prevRows(f);
    if (!Array.isArray(prev) || !prev.length) continue;
    let cur;
    try { cur = JSON.parse(await readFile(`${dir}/${f}`, 'utf8')); } catch { continue; }
    if (!Array.isArray(cur)) continue;
    const have = new Set(cur.map(idOf));
    const add = prev.filter((r) => miss.has(urlOf(r)) && !have.has(idOf(r)) && !(Date.now() - Date.parse(r.fetchedAt || 0) > MAX_AGE));
    if (!add.length) continue;
    courses += new Set(add.map(idOf)).size;
    n += add.length;
    await writeFile(`${dir}/${f}`, JSON.stringify([...cur, ...add.map((r) => ({ ...r, kept: true }))], null, 1));
  }
  const listed = new Set([...want.values()].flatMap((s) => [...s])).size;
  console.log(`${base}: 못 받은 골프장 ${listed}곳 → 날짜별로 지난 가격 채운 골프장 ${courses}건(줄 ${n}개)`);
  total += n;
  // 10곳 이상 못 받았으면 그 출처를 다시 받을 후보로 알려요(몇 곳뿐이면 다음 날 수집에 맡김).
  if (listed >= 10) filledSrc.push(base);
}
if (opt('out-src') && filledSrc.length) await appendFile(opt('out-src'), filledSrc.join('\n') + '\n');
console.log(`지난 가격으로 채운 줄 ${total}개`);
