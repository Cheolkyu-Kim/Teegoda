// じゃらんゴルフ(golf-jalan.net) 전국 플랜 수집기.
// 검색 결과(/search/, robots 허용)는 오늘부터 약 한 달치 달력을 플랜마다 보여 줍니다. 달력에서 예약할 수 있는 날(●·▲ 등)의
// 플랜 금액(총액, 1인)을 날짜별 파일로 씁니다. 예약 화면(/reserve/, robots 금지)은 읽지 않고 플랜 화면 주소만 링크로 남깁니다.
// 사용법: node collectors/jalan/fetch.mjs --dates "2026-12-10 2026-12-11" [--delay 1500] [--max-pages 80]
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { parseJalanPlan } from './plan.mjs';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const dates = (args.dates || args.date || '').split(/[\s,]+/).filter(Boolean);
if (!dates.length || !dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) { console.error('--dates YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Number(args.delay || 1500), maxPages = Number(args['max-pages'] || 500);
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ja' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) {
  for (let t = 0; t < 3; t++) {
    await sleep(delay * (t + 1));
    try { const r = await fetch(u, { headers: H, signal: AbortSignal.timeout(90000) }); if (r.ok) return await r.text(); console.log(`${u} → ${r.status}`); } catch (e) { console.log(`${u} → ${e.cause?.code || e.name}`); }
  }
  return null;
}
const want = new Set(dates.map((d) => d.replace(/-/g, '')));
const num = (s) => (s ? Number(s.replace(/[^0-9]/g, '')) : null);
const dec = (s = '') => s.replace(/&amp;/g, '&').replace(/&nbsp;/g, ' ').replace(/&frasl;/g, '/').replace(/&#39;/g, "'").replace(/&quot;/g, '"').trim();
const out = new Map(dates.map((d) => [d, []]));
const clubs = new Set();
let last = maxPages, page = 1, stopped = '';
for (; page <= Math.min(last, maxPages); page++) {
  // 가끔 골프장 목록 없이 짧게 오는 쪽이 있어요. 잠시 쉬었다가 두 번까지 다시 받습니다.
  let b = '';
  for (let t = 0; t < 3; t++) {
    const html = await get(`https://golf-jalan.net/search/?pn=${page}`);
    b = (html || '').replace(/\s+/g, ' ');
    if (b.includes('class="search-result_outer')) break;
    console.log(`${page}쪽: 목록 없음(${b.length}B, ${(b.match(/<title>([^<]*)/) || [])[1] || ''}) ${t < 2 ? '다시 받기' : '건너뜀'}`);
    await sleep(15000);
  }
  if (page === 1) { const m = b.match(/pn=(\d+)">最後/); if (m) last = Number(m[1]); console.log(`검색 결과 ${(b.match(/fs18">([0-9,]+)件/) || [])[1] || '?'}곳, ${last}쪽`); }
  // 달력이 없는(예약 가능한 플랜이 없는) 골프장도 같은 틀로 나와요. 골프장 이름이 하나도 없을 때만 끝으로 봅니다.
  const blocks = b.split('class="search-result_outer').slice(1);
  if (!blocks.length) { stopped = stopped ? stopped + `, ${page}` : `못 받은 쪽 ${page}`; continue; }
  for (const blk of blocks) {
    const gc = (blk.match(/data-golfcd="(gc\d+)"/) || [])[1];
    if (!gc) continue;
    clubs.add(gc);
    const name = dec((blk.match(/class="course_name[^>]*>([^<]+)/) || [])[1] || '');
    const pref = (blk.match(/class="city">【([^】]+)】/) || [])[1] || null;
    const img = (blk.match(/class="clubPhoto"[^>]*src="([^"]+)"|src="([^"]+)"[^>]*class="clubPhoto"/) || []).slice(1).find(Boolean) || null;
    const rating = Number((blk.match(/rating-label">([0-9.]+)/) || [])[1]) || null;
    const rows = blk.split('jscCalendarCells" data-detail-id="').slice(1);
    for (const row of rows) {
      const pid = row.match(/^(\d+)/)?.[1];
      const plan = dec((row.match(/class="planName"[^>]*>([^<]+)/) || [])[1] || '');
      const icons = [...row.matchAll(/<svg class="([^"]*)"> <title>([^<]+)<\/title>/g)].map((m) => ({ on: !/_off/.test(m[1]), t: m[2] }));
      const has = (re) => icons.some((x) => x.on && re.test(x.t));
      const base = num((row.match(/class="price"><span>([0-9,]+)/) || [])[1]);
      const total = num((row.match(/総額([0-9,]+)円/) || [])[1]);
      if (!pid || !(total || base)) continue;
      const self = icons.some((x) => /セルフ/.test(x.t)) && !icons.some((x) => x.on && /キャディ/.test(x.t));
      for (const m of row.matchAll(/ymd=(\d{8})[^>]*>([^<]*)</g)) {
        if (!want.has(m[1])) continue;
        const d = `${m[1].slice(0, 4)}-${m[1].slice(4, 6)}-${m[1].slice(6)}`;
        out.get(d).push({
          source: 'jalan', country: 'JP', courseId: gc, courseName: name, pref, imageUrl: img, rating, playDate: d,
          planId: pid, planName: plan, price: total || base, basePrice: base, mark: m[2].trim(),
          lunch: has(/昼食/), caddie: !self && has(/キャディ/), self, twoSum: has(/2サム/), round: (plan.match(/(\d+(?:\.\d+)?)R|(18|9)ホール/) || [])[0] || null,
          reserveUrl: `https://golf-jalan.net/${gc}/plan/${pid}/`,
        });
      }
    }
  }
  if (page % 10 === 0) console.log(`${page}/${last}쪽, 골프장 ${clubs.size}곳`);
}
// 플랜 화면(/gcXXXX/plan/<번호>/, robots 허용)의 '割増料金': 3B割増 : 割増なし / 2B割増 : +1,500円（税込）/ 受付不可.
// 플랜마다 한 번만 읽고, 그 플랜의 모든 날짜에 붙입니다. 플랜 화면 달력에 그 날짜 예약 칸이 없으면(이미 마감) 뺍니다.
// 플랜 화면(2인·3인 할증, 예약 가능한 날짜)은 한 번에 max-plans 개까지만 읽어요. 읽은 값은 --plan-cache 파일에
// PLAN_DAYS 일 동안 두고 다시 써서(Actions 캐시로 다음 날 이어 씀), 이틀이면 모든 플랜을 덮어요. 안 읽은 플랜이 먼저예요.
// 이번에 못 읽은 플랜은 할증을 '금액 미확인'(그 인원일 때 최저가 비교 제외)으로 둡니다. 2026-12-25: 1,184개 중 600개만 읽고
// 나머지를 할증 없음처럼 내보내던 문제를 고쳤어요.
const PLAN_CACHE = args['plan-cache'] || 'jalan-plan-cache.json', PLAN_DAYS = 3;
const cache = JSON.parse(await readFile(PLAN_CACHE, 'utf8').catch(() => '{}'));
const now = Date.now();
const allIds = [...new Set([...out.values()].flat().map((r) => r.planId))];
const plan = {};
for (const pid of allIds) { const c = cache[pid]; if (c && now - c.at < PLAN_DAYS * 864e5) plan[pid] = c.p; }
const planIds = allIds.filter((pid) => !plan[pid]).concat(allIds.filter((pid) => plan[pid]).sort((a, b) => cache[a].at - cache[b].at)).slice(0, Number(args['max-plans'] || 600));
let fresh = 0;
for (const pid of planIds) {
  const r = [...out.values()].flat().find((x) => x.planId === pid);
  const html = await get(r.reserveUrl);
  if (html && html.includes('planDetail')) { plan[pid] = parseJalanPlan(html); cache[pid] = { at: now, p: plan[pid] }; fresh++; }
}
for (const k of Object.keys(cache)) if (now - cache[k].at >= PLAN_DAYS * 864e5) delete cache[k];
await writeFile(PLAN_CACHE, JSON.stringify(cache));
let gone = 0, unread = 0;
for (const [d, rows] of out) {
  const keep = [];
  for (const r of rows) {
    const p = plan[r.planId];
    if (p) {
      const ymd = d.replace(/-/g, '');
      if (p.ymd.length && ymd <= p.ymd[p.ymd.length - 1] && !p.ymd.includes(ymd)) { gone++; continue; }
      for (const [k, v] of [['2b', p.s2], ['3b', p.s3]]) {
        if (v === 'no') r[`no${k}`] = true; else if (v === 0 || v > 0) r[`addFee${k}`] = v; else if (v === null) r[`extra${k}Unknown`] = true;
      }
    } else { r.extra2bUnknown = true; r.extra3bUnknown = true; unread++; }
    keep.push(r);
  }
  out.set(d, keep);
}
console.log(`플랜 화면 ${Object.keys(plan).length}/${allIds.length}개 확인(이번에 읽음 ${fresh}개, 저장분 ${Object.keys(plan).length - fresh}개) · 플랜 화면 달력에 없는 날짜 ${gone}건 뺌 · 못 읽어 할증 미확인 ${unread}건`);
await mkdir('data', { recursive: true });
for (const [d, r] of out) {
  await writeFile(`data/jalan-${d}.json`, JSON.stringify(r));
  console.log(`${d}: 골프장 ${new Set(r.map((x) => x.courseId)).size}곳, 플랜 ${r.length}건 → data/jalan-${d}.json`);
}
console.log(`읽은 쪽 ${page - 1}/${last}, 골프장 ${clubs.size}곳${stopped ? ' (' + stopped + ')' : ''}`);
