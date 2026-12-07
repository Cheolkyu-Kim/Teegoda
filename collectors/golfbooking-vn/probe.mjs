// golfbooking.com.vn 구조 확인(읽기만): 골프장 목록·언어 전환·가격표 HTML 조각을 찍습니다.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'vi,en;q=0.8' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) { await sleep(1200); const r = await fetch(u, { headers: H }); return { s: r.status, u: r.url, b: await r.text() }; }
const L = await get('https://golfbooking.com.vn/danh-sach-san-golf');
const ids = [...new Set([...L.b.matchAll(/href="(https:\/\/golfbooking\.com\.vn\/[^"]*-sf(\d+))(?:\?[^"]*)?"/g)].map((m) => m[1]))];
console.log('list', L.s, L.b.length, 'course links', ids.length); console.log(ids.join('\n'));
for (const m of L.b.matchAll(/(page=\d+|loadMore|load-more|ajax[^"']{0,60}|data-page="\d+"|\/api\/[^"']{0,80})/gi)) console.log('  pager hint:', m[1]);
const langs = [...new Set([...L.b.matchAll(/href="([^"]*(?:\/en\/|\/ko\/|lang=|\?hl=)[^"]*)"/g)].map((m) => m[1]))]; console.log('lang links', langs.slice(0, 10));
const C = await get('https://golfbooking.com.vn/bang-gia-golf-the-bluffs-ho-tram-sf31?datetime=2026-12-19');
const i = C.b.indexOf('Request Tee time');
console.log('\n=== course html around first tee time ===\n' + C.b.slice(Math.max(0, i - 2500), i + 1500));
const j = C.b.indexOf('Teetimes Sáng');
console.log('\n=== around Teetimes Sáng ===\n' + C.b.slice(Math.max(0, j - 800), j + 2500));
for (const k of ['latitude', 'lat', 'ld+json', 'og:title', 'Địa chỉ', 'caddie', 'Caddie', 'buggy', 'Xe điện', 'bao gồm', 'Bao gồm']) { const p = C.b.indexOf(k); if (p >= 0) console.log(`\n--- ${k} @${p}: ` + C.b.slice(Math.max(0, p - 200), p + 400).replace(/\s+/g, ' ')); }
// 날짜 없는 화면, 다른 날짜, 영어
for (const u of ['https://golfbooking.com.vn/bang-gia-golf-the-bluffs-ho-tram-sf31', 'https://golfbooking.com.vn/en/bang-gia-golf-the-bluffs-ho-tram-sf31?datetime=2026-12-19', 'https://golfbooking.com.vn/bang-gia-golf-the-bluffs-ho-tram-sf31?datetime=2027-01-20']) {
  const r = await get(u); const n = (r.b.match(/Request Tee time|Đặt ngay|Book now/g) || []).length; console.log(`\n${u} → ${r.s} ${r.u} ${r.b.length}B teetime marks ${n}`);
}
