// 바이골프 골프장 고객 평가(5점 만점)와 평가 수를 모읍니다. 골프장 페이지가 불러오는 공개 주소
// /course_eval.php?act=course_total_eval&id=<골프장 번호> 를 골프장마다 한 번씩 읽습니다(로그인 없음, robots "Allow:/").
// 목록 화면의 score 값은 평가가 없는 곳도 4.0으로 나와서 쓰지 않습니다. 여기서도 평가 수(peop_total)가 0이면 기록하지 않아요.
// 골프장 번호는 매일 수집 결과(data/baigolf-*.json)에서 가져옵니다. 차단 응답(403/429)을 받으면 우회하지 않고 멈추고,
// 이전 결과(--prev)에 이번에 받은 것만 덮어써서 저장합니다.
// 사용법: node collectors/baigolf/ratings.mjs --in <baigolf-*.json 폴더> --out ratings.json [--prev 이전 ratings.json] [--delay 1500]
import { readdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
if (!args.in || !args.out) { console.error('--in 과 --out 이 필요합니다.'); process.exit(1); }
const delay = Math.max(1500, Number(args.delay ?? 1500));
const B = 'https://www.baigolf.com';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const ids = new Set();
for (const f of (await readdir(args.in)).filter((f) => /^baigolf-\d{4}-\d{2}-\d{2}\.json$/.test(f))) {
  try { for (const r of JSON.parse(await readFile(path.join(args.in, f), 'utf8'))) if (r.courseId) ids.add(String(r.courseId)); } catch (e) { console.log(`${f} 읽기 실패: ${e.message}`); }
}
const prev = args.prev ? JSON.parse(await readFile(args.prev, 'utf8').catch(() => '{}')) : {};
const out = { ...(prev.courses || {}) };
console.log(`골프장 ${ids.size}곳 (이전 결과 ${Object.keys(out).length}곳)`);
let got = 0, none = 0, fail = 0, stopped = null;
for (const id of ids) {
  await sleep(delay);
  let r;
  try { r = await fetch(`${B}/course_eval.php?act=course_total_eval&id=${id}`, { headers: H, signal: AbortSignal.timeout(20000) }); } catch (e) { fail++; continue; }
  if (r.status === 403 || r.status === 429) { stopped = `HTTP ${r.status}`; console.log(`차단 응답으로 멈춥니다 (우회하지 않음): ${stopped}`); break; }
  if (!r.ok) { fail++; continue; }
  const t = (await r.text()).trim();
  let j = null;
  try { j = t ? JSON.parse(t) : null; } catch { fail++; continue; }
  const n = Number(j?.peop_total) || 0, p = Number(j?.general_eval_point) || 0;
  if (n > 0 && p > 0) { out[id] = { r: Math.round(p * 10) / 10, n }; got++; } else { delete out[id]; none++; }
  if ((got + none + fail) % 100 === 0) console.log(`${got + none + fail}/${ids.size}곳 (평가 있음 ${got})`);
}
await writeFile(args.out, JSON.stringify({ fetchedAt: new Date().toISOString(), courses: out }));
console.log(`평가 있음 ${got}곳, 평가 없음 ${none}곳, 실패 ${fail}곳 → ${args.out}${stopped ? ` (중단: ${stopped})` : ''} · 저장 ${Object.keys(out).length}곳`);
