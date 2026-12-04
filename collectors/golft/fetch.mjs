// 골프T(golft.co.kr, 한국어 태국 골프 예약) 날짜별 그린피 수집기.
// robots.txt 없음(404). 이용약관에 자동 수집 금지 조항 없음. 복제 금지는 "몰에게 지적재산권이 귀속된 정보"에 한정된
// 전자상거래 표준약관 문구예요. 날짜별 가격(사실 정보)만 읽고 사진·설명은 저장하지 않아요(2026-12-04 확인).
// 골프장 정보는 로그인 없이 보이는 골프장 페이지(/th/course/{번호})에 들어 있는 데이터에서, 가격은 그 페이지의
// 예약 칸이 부르는 공개 가격 조회(POST /api/golf-course/price)에서 읽습니다. 로그인·예약은 하지 않습니다.
// 가격은 바트(THB)이고 1시간 단위 시간대 요청형이에요. 캐디피·카트비는 따로 붙습니다.
// 요청 간격 1.5초, 403/429 면 우회하지 않고 멈춥니다.
// 사용법: node collectors/golft/fetch.mjs --dates "2026-12-10 2026-12-11" [--max-id 260] [--delay 1500]
import { writeFile, mkdir } from 'node:fs/promises';

const args = Object.fromEntries(process.argv.slice(2).reduce((a, x, i, arr) => (x.startsWith('--') ? [...a, [x.slice(2), arr[i + 1]]] : a), []));
const dates = (args.dates || args.date || '').split(/[\s,]+/).filter(Boolean);
if (!dates.length || !dates.every((d) => /^\d{4}-\d{2}-\d{2}$/.test(d))) { console.error('--date YYYY-MM-DD 가 필요합니다.'); process.exit(1); }
const delay = Math.max(1000, Number(args.delay ?? 1500));
const maxId = Number(args['max-id'] ?? 260);
const B = 'https://golft.co.kr';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ko-KR,ko;q=0.9' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
class Blocked extends Error {}
async function get(url, init = {}) {
  await sleep(delay);
  const r = await fetch(url, { ...init, headers: { ...H, ...(init.headers || {}) } });
  if (r.status === 403 || r.status === 429) throw new Blocked(`HTTP ${r.status} ${url}`);
  return r;
}
// Nuxt 페이지 데이터(__NUXT_DATA__)에서 골프장 정보(name_kr 가 있는 객체)를 꺼냅니다.
function courseOf(html) {
  const raw = (html.match(/<script[^>]*id="__NUXT_DATA__"[^>]*>([\s\S]*?)<\/script>/) || [])[1];
  if (!raw) return null;
  const a = JSON.parse(raw);
  const o = a.find((x) => x && typeof x === 'object' && !Array.isArray(x) && 'name_kr' in x && 'min_price' in x);
  if (!o) return null;
  const v = (k) => (k in o ? a[o[k]] : null);
  return { id: v('id'), nameKo: v('name_kr'), nameEn: v('name_en'), country: v('country_code'), city: v('city_code'), address: v('address'), bookable: v('booking_status') };
}

const rows = [];
let stopped = null, found = 0;
try {
  for (let id = 1; id <= maxId; id++) {
    const r = await get(`${B}/th/course/${id}`);
    if (!r.ok) continue;
    const c = courseOf(await r.text());
    if (!c?.nameKo || c.country !== '태국') continue;
    found++;
    if (c.bookable && c.bookable !== 'Y') continue;
    for (const date of dates) {
      const pr = await get(`${B}/api/golf-course/price`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ courseId: id, date }) });
      if (!pr.ok) continue;
      const j = await pr.json().catch(() => null);
      const p = j?.success && j.price;
      if (!p?.price_time?.length) continue;
      for (const t of p.price_time) {
        if (!(Number(t.price) > 0)) continue;
        rows.push({
          source: 'golft', country: 'TH', courseId: id, courseName: c.nameKo, courseNameEn: c.nameEn || null, city: c.city || null, address: c.address || null,
          playDate: date, teeFrom: String(t.start_time).slice(0, 5), teeTo: String(t.end_time).slice(0, 5), price: Number(t.price), cur: 'THB',
          caddyFee: Number(p.caddy_sale_fee) || 0, cartFee: Number(p.cart_sale_fee) || 0, minPlayers: Number(p.minimum_person) || null,
          priceType: p.price_type || null, reserveUrl: `${B}/th/course/${id}`, fetchedAt: new Date().toISOString(),
        });
      }
    }
  }
} catch (e) {
  stopped = e.message;
  console.log(`골프T 수집 중단: ${stopped}`);
}
await mkdir('data', { recursive: true });
console.log(`태국 골프장 페이지 ${found}곳`);
for (const date of dates) {
  const r = rows.filter((x) => x.playDate === date);
  await writeFile(`data/golft-${date}.json`, JSON.stringify(r, null, 1));
  console.log(`${date}: 골프장 ${new Set(r.map((x) => x.courseId)).size}곳, 시간대 ${r.length}건 → data/golft-${date}.json${stopped ? ' (중단됨)' : ''}`);
}
