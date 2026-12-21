// 골프세이버스(golfsavers.com, 태국 방콕 회사) 동남아·아시아 골프장 날짜별 그린피 수집기.
// robots.txt: /admin, /client, 검색 결과 화면 등만 막고 골프장 페이지와 /public/pricing 은 막지 않습니다.
// 이용약관에 자동 수집 금지 조항 없음(2026-12-04 확인).
// 골프장 목록은 사이트맵(sitemap.xml)의 골프장 페이지에서, 날짜별 가격은 골프장 페이지의 "Book a tee time" 칸이 부르는
// 공개 가격 조회(POST /public/pricing/golfcourse)를 그대로 읽습니다. 로그인·예약·장바구니는 하지 않습니다.
// 가격은 1인 미국 달러(USD)이고, 상품 이름에 캐디·카트 포함 여부가 들어 있습니다(예: 18 Holes + Caddie + Shared Cart).
// 차단 응답(403/429)을 받으면 우회하지 않고 멈춥니다.
// 사용법: node collectors/golfsavers/fetch.mjs --date 2026-12-10 [--country KH,LA,MM] [--delay 1500] [--max-courses 10]
//        나눠 받기: --shard 0/4 (골프장 목록을 4묶음으로 나눠 그중 0번만), --budget 160 (분, 넘기 전에 받은 만큼 저장하고 끝냄)
//        여러 날짜: --dates "2026-12-10 2026-12-11" (골프장 페이지는 한 번만 읽고, 첫 날짜에 가격이 없는 곳은 다음 날짜를 건너뜁니다)
import { writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const dates = (args.dates || args.date || '').split(/[\s,]+/).filter(Boolean);
if (!dates.length || !dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Math.max(1000, Number(args.delay ?? 1500));
const maxCourses = Number(args['max-courses'] ?? Infinity);
const players = Number(args.players ?? 2);
const [shardI, shardN] = String(args.shard || '0/1').split('/').map(Number);
const deadline = Date.now() + Number(args.budget ?? Infinity) * 60000;
const tag = shardN > 1 ? `-s${shardI}` : '';
const unesc = (u) => u.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');
// 사이트 주소의 나라 이름 → 나라 코드. 기본값은 사이트에 있는 모든 나라예요(--country 로 좁힐 수만 있어요).
const SLUG = { korea: 'KR', 'south-korea': 'KR', taiwan: 'TW', 'hong-kong': 'HK', macau: 'MO', guam: 'GU', saipan: 'MP', cambodia: 'KH', laos: 'LA', myanmar: 'MM', philippines: 'PH', china: 'CN', malaysia: 'MY', indonesia: 'ID', singapore: 'SG', thailand: 'TH', vietnam: 'VN', japan: 'JP' };
const want = args.country ? new Set(String(args.country).split(',')) : null;
const B = 'https://www.golfsavers.com';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'en' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class Blocked extends Error {}
const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const gsDate = (d) => { const [y, m, dd] = d.split('-'); return `${dd} ${MON[Number(m) - 1]} ${y}`; };
const hhmm = (ms) => (Number.isFinite(ms) ? `${String(Math.floor(ms / 3600000)).padStart(2, '0')}:${String(Math.floor((ms % 3600000) / 60000)).padStart(2, '0')}` : null);

// 연결 끊김·5xx 는 20초·1분·3분·5분 쉬고 다시 묻습니다(2026-12-09: 첫 요청 하나가 'fetch failed' 로 끊겨 묶음 하나가 통째로 빠짐). 403/429 는 그대로 멈춤.
async function get(url, init = {}) {
  let last = '';
  for (const wait of [0, 20000, 60000, 180000, 300000]) {
    if (wait) { console.log(`  잠시 쉬고 다시 시도 (${wait / 1000}초, ${last})`); await sleep(wait); }
    await sleep(delay);
    let r;
    try { r = await fetch(url, { ...init, headers: { ...H, ...(init.headers || {}) }, signal: AbortSignal.timeout(90000) }); } catch (e) { last = e.message; continue; }
    if (r.status === 403 || r.status === 429) throw new Blocked(`HTTP ${r.status} ${url}`);
    if (r.status >= 500) { last = `HTTP ${r.status}`; continue; }
    if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`);
    return r;
  }
  throw new Error(`${last} ${url}`);
}

const rows = [];
// 중간중간 받은 만큼 파일로 써 둡니다. 작업 시간이 끝나 강제로 멈춰도 그때까지 받은 가격은 남아요.
async function save(last = false) {
  await mkdir('data', { recursive: true });
  // 못 받은 골프장 목록(날짜<TAB>골프장 주소, 날짜가 *면 모든 날짜). 마지막 올리기에서 scripts/fill-failed.mjs 가
  // 이 골프장들만 지난번 가격으로 채워요(2026-12-21: 연결 실패로 묶음 2개에서 골프장 절반 이상이 사이트에서 빠짐).
  if (last) {
    const left = uniq.slice(pos).map((u) => `*\t${u}`);
    await writeFile(`data/golfsavers${tag}.failed.txt`, [...failed, ...left].join('\n') + '\n');
    if (failed.length || left.length) console.log(`못 받은 골프장·날짜 ${failed.length + left.length}건 → data/golfsavers${tag}.failed.txt`);
  }
  for (const date of dates) {
    const r = rows.filter((x) => x.playDate === date);
    await writeFile(`data/golfsavers${tag}-${date}.json`, JSON.stringify(r, null, 1));
    if (last) console.log(`${date}: 골프장 ${new Set(r.map((x) => x.courseId)).size}곳, 상품 ${r.length}건 → data/golfsavers${tag}-${date}.json${stopped ? ' (' + stopped + ')' : ''}`);
  }
}
let stopped = null;
const failed = [];
let uniq = [], pos = 0; // pos: 아직 손대지 않은 첫 골프장(멈추면 그 뒤는 모두 못 받음)
const dead = new Set();
const empty = new Set();
try {
  const sm = await (await get(`${B}/sitemap.xml`)).text();
  const pages = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => unesc(m[1])).filter((u) => {
    const p = new URL(u).pathname.split('/').filter(Boolean);
    return p.length === 3 && /-golf-courses$/.test(p[1]) && (!want || want.has(SLUG[p[0]] ?? p[0]));
  });
  uniq = [...new Set(pages)].filter((_, i) => i % shardN === shardI).slice(0, maxCourses);
  console.log(`골프장 페이지 ${uniq.length}곳 (묶음 ${shardI}/${shardN}, ${want ? [...want].join(',') : '모든 나라'})`);
  const unknown = [...new Set(uniq.map((u) => new URL(u).pathname.split('/').filter(Boolean)[0]).filter((x) => !SLUG[x]))];
  if (unknown.length) console.log(`나라 코드를 모르는 주소(이름 그대로 저장): ${unknown.join(', ')}`);
  let done = 0;
  for (const url of uniq) {
    pos = uniq.indexOf(url);
    if (Date.now() > deadline) { stopped = `시간 한도(${args.budget}분)에 닿아 ${done}/${uniq.length}곳까지 받고 멈춤`; console.log(stopped); break; }
    if (++done % 20 === 0) { await save(); console.log(`${done}/${uniq.length}곳 진행, 중간 저장`); }
    const slug = new URL(url).pathname.split('/').filter(Boolean)[0];
    let id, rating = null, ratingCount = null;
    try {
      const html = await (await get(url)).text();
      id = (html.match(/id="golfCourseId" value='([0-9a-f-]{36})'/) || [])[1];
      // 골프장 고객 평점(schema.org AggregateRating, 5점 만점)과 리뷰 수. 머리글의 Trustpilot(사이트 전체 평점)은 다른 것이라 건너뜁니다.
      const agg = (html.match(/itemprop=['"]aggregateRating['"][\s\S]{0,600}?itemprop="reviewCount">\s*\d+/) || [''])[0];
      rating = Number((agg.match(/itemprop="ratingValue">\s*([\d.]+)/) || [])[1]) || null;
      ratingCount = Number((agg.match(/itemprop="reviewCount">\s*(\d+)/) || [])[1]) || null;
    } catch (e) { if (e instanceof Blocked) throw e; console.log(`건너뜀 ${url}: ${e.message}`); failed.push(`*\t${url}`); continue; }
    if (!id) continue;
    for (const date of dates) {
      if (dead.has(id)) break;
      let j;
      try {
        j = await (await get(`${B}/public/pricing/golfcourse`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ courseId: id, date: gsDate(date), players, earliestTime: null, latestTime: null }) })).json();
      } catch (e) { if (e instanceof Blocked) throw e; console.log(`가격 실패 ${url} ${date}: ${e.message}`); failed.push(`${date}\t${url}`); continue; }
      const c = j.course || {};
      const cur = j.currency?.from?.code || 'USD';
      const valid = (j.products || []).filter((p) => p.valid && Number(p.perPerson) > 0);
      // 앞의 두 날짜 모두 가격이 없으면 판매하지 않는 곳으로 보고 나머지 날짜를 건너뜁니다.
      if (!valid.length) { if (date === dates[0]) empty.add(id); else if (date === dates[1] && empty.has(id)) dead.add(id); continue; }
      for (const p of valid) {
        rows.push({
          source: 'golfsavers', country: SLUG[slug] ?? slug, region: c.regionName || null, area: c.areaName || null,
          courseId: id, courseName: c.name || null, holes: c.holes || null,
          lat: Number(c.latitude) || null, lng: Number(c.longitude) || null, rating, ratingCount,
          playDate: date, players, price: Number(p.perPerson), cur,
          productName: p.productName || null,
          caddie: !!p.caddie?.included, cart: !!p.buggy?.included,
          // 포함이 아닐 때: 서비스가 없는지(available false), 꼭 써야 하는지(compulsory), 1인 요금(single, 없으면 shared)을 같이 남깁니다.
          caddieAvail: p.caddie?.available ?? null, caddieReq: !!p.caddie?.compulsory, caddieFee: Number(p.caddie?.single ?? p.caddie?.shared) || 0,
          cartAvail: p.buggy?.available ?? null, cartReq: !!p.buggy?.compulsory, cartFee: Number(p.buggy?.single ?? p.buggy?.shared) || 0,
          teeFrom: hhmm(p.firstTeeTime), teeTo: hhmm(p.lastTeeTime),
          weekendRate: !!p.isWeekendRate, special: !!p.isSpecialPrice,
          reserveUrl: url, fetchedAt: new Date().toISOString(),
        });
      }
    }
  }
} catch (e) {
  stopped = e.message;
  console.log(`골프세이버스 수집 중단: ${stopped}`);
}

pos = stopped ? pos : uniq.length;
await save(true);
