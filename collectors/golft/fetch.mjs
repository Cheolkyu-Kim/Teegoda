// 골프T(golft.co.kr, 한국어 동남아 골프 예약) 날짜별 그린피 수집기. 사이트의 모든 골프장 번호를 끝까지 봅니다.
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
const maxId = Number(args['max-id'] ?? Infinity);
// 골프장 번호를 1부터 끝까지 봅니다. 마지막으로 찾은 번호 뒤로 연속 200개가 비면 끝으로 봅니다.
const GAP = 200;
const CC = { 태국: 'TH', 베트남: 'VN', 필리핀: 'PH', 말레이시아: 'MY', 인도네시아: 'ID', 캄보디아: 'KH', 라오스: 'LA', 미얀마: 'MM', 싱가포르: 'SG', 중국: 'CN', 대만: 'TW', 일본: 'JP', 한국: 'KR', 괌: 'GU', 사이판: 'MP' };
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
  // 골프장 사진: 페이지 데이터에 들어 있는 그 골프장 사진 폴더(images/golf/<번호>/)의 첫 장.
  const id = v('id');
  const image = (raw.match(new RegExp(`https://[^"\\s]+/images/golf/${id}/[^"\\s]+\\.(?:jpe?g|png|webp)`, 'i')) || [])[0] || null;
  return { id, image, nameKo: v('name_kr'), nameEn: v('name_en'), country: v('country_code'), city: v('city_code'), address: v('address'), bookable: v('booking_status'), holes: Number(v('course_holes')) || null };
}

const rows = [];
let stopped = null, found = 0;
try {
  let lastHit = 0;
  for (let id = 1; id <= maxId && id - lastHit <= GAP; id++) {
    const r = await get(`${B}/th/course/${id}`);
    if (!r.ok) continue;
    const c = courseOf(await r.text());
    if (!c?.nameKo) continue;
    lastHit = id;
    found++;
    const cc = CC[c.country] ?? (/^[A-Z]{2}$/.test(c.country || '') ? c.country : null);
    if (!cc) console.log(`나라 코드를 모르는 골프장: ${id} ${c.nameKo} (${c.country})`);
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
          source: 'golft', country: cc, countryName: c.country || null, courseId: id, courseName: c.nameKo, courseNameEn: c.nameEn || null, city: c.city || null, address: c.address || null, ...(c.holes ? { courseHoles: c.holes } : {}),
          playDate: date, teeFrom: String(t.start_time).slice(0, 5), teeTo: String(t.end_time).slice(0, 5), price: Number(t.price), cur: cc === 'TH' ? 'THB' : null, // 태국 밖 골프장의 통화는 확인 전이라 비워 둡니다(화면에는 안 나감)
          caddyFee: Number(p.caddy_sale_fee) || 0, cartFee: Number(p.cart_sale_fee) || 0, minPlayers: Number(p.minimum_person) || null,
          priceType: p.price_type || null, reserveUrl: `${B}/th/course/${id}`, imageUrl: c.image, fetchedAt: new Date().toISOString(),
        });
      }
    }
  }
} catch (e) {
  stopped = e.message;
  console.log(`골프T 수집 중단: ${stopped}`);
}
await mkdir('data', { recursive: true });
console.log(`골프장 페이지 ${found}곳 (나라별: ${JSON.stringify(rows.reduce((o, x) => ((o[x.country] = (o[x.country] || 0) + 1), o), {}))})`);
for (const date of dates) {
  const r = rows.filter((x) => x.playDate === date);
  await writeFile(`data/golft-${date}.json`, JSON.stringify(r, null, 1));
  console.log(`${date}: 골프장 ${new Set(r.map((x) => x.courseId)).size}곳, 시간대 ${r.length}건 → data/golft-${date}.json${stopped ? ' (중단됨)' : ''}`);
}
