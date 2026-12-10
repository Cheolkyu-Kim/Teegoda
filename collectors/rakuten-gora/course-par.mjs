// 라쿠텐 GORA 골프장 상세(GoraGolfCourseDetail)로 골프장마다 홀 수·파·코스 종류를 받아
// collectors/geo/jp-course-par.json 을 만듭니다. 파3·쇼트 코스(예: 9홀 파27, 18홀 파54)를 이름만으로는 못 찾는 곳까지 가려내는 데 씁니다.
// 사용법: RAKUTEN_APP_ID=... RAKUTEN_ACCESS_KEY=... node collectors/rakuten-gora/course-par.mjs [출력파일]
// 대상: scripts/jp-courses.json 의 골프장 ID(일본 전체). 요청 간격 1.1초(앱 ID당 1초 1회 규칙). 매일 수집(japan 작업)과 동시에 돌리지 마세요.
import { readFileSync, writeFileSync } from 'node:fs';
import { makeLimiter } from './limiter.mjs';

const BASE = 'https://openapi.rakuten.co.jp/engine/api/Gora';
const appId = process.env.RAKUTEN_APP_ID || process.env.RAKUTEN_APPLICATION_ID;
const accessKey = process.env.RAKUTEN_ACCESS_KEY;
const rawReferer = (process.env.RAKUTEN_REFERER || '').trim();
const referer = rawReferer ? (/^https?:\/\//i.test(rawReferer) ? rawReferer : `https://${rawReferer}`) : '';
if (!appId) { console.error('RAKUTEN_APP_ID 환경변수가 필요합니다.'); process.exit(1); }
const out = process.argv[2] || 'collectors/geo/jp-course-par.json';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const lim = makeLimiter({ interval: 1100, concurrency: 4 });
const headers = {};
if (referer) { headers.Referer = referer.endsWith('/') ? referer : `${referer}/`; try { headers.Origin = new URL(referer).origin; } catch {} }

async function detail(id) {
  const q = new URLSearchParams({ format: 'json', formatVersion: '2', applicationId: appId, ...(accessKey ? { accessKey } : {}), golfCourseId: id,
    elements: 'golfCourseId,golfCourseName,holeCount,parCount,courseType,courseDistance,greenCount,practiceFacility,courseName' });
  for (let attempt = 0; attempt < 5; attempt++) {
    const res = await lim.run(() => fetch(`${BASE}/GoraGolfCourseDetail/20170623?${q}`, { headers }));
    if (res.status === 429 || res.status >= 500) { lim.slower(); await sleep(2000 * (attempt + 1)); continue; }
    if (res.status === 404) return null;
    if (!res.ok) throw new Error(`${id} ${res.status}: ${(await res.text()).slice(0, 200)}`);
    lim.ok();
    const j = await res.json();
    return j.Item ?? j.Items?.[0]?.Item ?? j.Items?.[0] ?? j;
  }
  return null;
}

const ids = Object.keys(JSON.parse(readFileSync('scripts/jp-courses.json', 'utf8')));
const res = {};
let n = 0, miss = 0, shown = false;
await Promise.all(ids.map(async (id) => {
  let c = null;
  try { c = await detail(id); } catch (e) { console.log('ERR', e.message); }
  if (!c) { miss++; return; }
  if (!shown) { console.log('SAMPLE', JSON.stringify(c).slice(0, 600)); shown = true; }
  const num = (v) => { const m = String(v ?? '').match(/\d+/); return m ? +m[0] : null; };
  const row = { n: c.golfCourseName, h: num(c.holeCount), p: num(c.parCount), t: c.courseType || null, d: c.courseDistance || null };
  res[id] = row;
  console.log('GP', id, JSON.stringify(row));
  if (++n % 200 === 0) console.log(`진행 ${n}/${ids.length}`);
}));
writeFileSync(out, JSON.stringify(res, null, 0) + '\n');
console.log(`완료: ${n}곳 받음, ${miss}곳 못 받음 → ${out}`);
