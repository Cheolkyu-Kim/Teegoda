// 해외 예약처 조사 3단계(읽기만): 골프장 상세·날짜별 가격 화면과 사이트맵 규모를 확인합니다.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'en,ko;q=0.8' };
const strip = (s) => s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
async function get(u) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 25000);
  try { const r = await fetch(u, { headers: H, signal: ac.signal }); return { s: r.status, u: r.url, b: await r.text() }; }
  catch (e) { return { s: 'ERR ' + (e.cause?.code || e.name), u, b: '' }; } finally { clearTimeout(t); }
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function sitemap(u, re = /<loc>([^<]+)<\/loc>/g) {
  const r = await get(u); const locs = [...r.b.matchAll(re)].map((m) => m[1]);
  console.log(`\n## sitemap ${u} → ${r.s}, ${locs.length} urls`); console.log('  ' + locs.slice(0, 8).join('\n  '));
  if (locs.length > 8) console.log('  ...' + locs.slice(-4).join('\n  '));
  return locs;
}
async function page(u, { text = 2500, around = null, apis = true } = {}) {
  await sleep(1000);
  const r = await get(u); const t = strip(r.b);
  console.log(`\n## page ${u} → ${r.s} ${r.u} ${r.b.length}B`);
  if (apis) { const a = [...new Set([...r.b.matchAll(/["'`]((?:https?:\/\/[^"'`\s]*)?\/(?:api|v\d|ajax)[^"'`\s]{2,100})["'`]/gi)].map((m) => m[1]))]; console.log('  api hints:', a.slice(0, 30).join(' | ')); }
  if (around) { const i = t.search(around); console.log('  around:', i >= 0 ? t.slice(Math.max(0, i - 300), i + text) : '(없음)'); }
  else console.log('  text:', t.slice(0, text));
  return r;
}
// 베트남 golfbooking.com.vn
await sitemap('https://golfbooking.com.vn/sitemap.xml');
await page('https://golfbooking.com.vn/danh-sach-san-golf', { text: 3000 });
await page('https://golfbooking.com.vn/bang-gia-san-golf-phoenix-hoa-binh-sf50?datetime=2026-12-14', { around: /Bảng giá|Tee ?time|Giờ/i, text: 3500 });
await page('https://golfbooking.com.vn/bang-gia-golf-the-bluffs-ho-tram-sf31?datetime=2026-12-19', { around: /Bảng giá|Tee ?time|Giờ/i, text: 2500 });
// 타이거부킹
const tdet = await sitemap('https://www.tigerbooking.com/sitemap-golf-course-detail.xml');
await sitemap('https://www.tigerbooking.com/sitemap-golf-course-list.xml');
const ph = tdet.filter((u) => /philipp|clark|manila|cebu|ph/i.test(u)).slice(0, 3);
console.log('tiger PH-like', ph);
for (const u of [...ph, tdet[0]].filter(Boolean).slice(0, 2)) await page(u, { around: /원|₩|KRW|USD|PHP/, text: 1500 });
// 딤플스
for (const c of ['my', 'th-en', 'vn-en', 'id-en', 'sg-en']) await sitemap(`https://deemples.com/${c}/sitemap.xml`);
const d = await page('https://deemples.com/my/course/kulim-golf-country-club', { around: /tee time|Green Fee|MYR/i, text: 2000 });
console.log('  deemples date hints:', [...new Set([...d.b.matchAll(/(date=|\?date|data-date|wire:|livewire|x-data="[^"]{0,120})/g)].map((m) => m[0]))].slice(0, 15));
// 스윙
await sitemap('https://getswing.app/golf-course/sitemap.xml');
await page('https://getswing.app/my/golf-course/G1g62VgDQKM', { around: /RM|Rp|tee/i, text: 1500 });
// 몽키트래블 필리핀 상품
await page('https://www.monkeytravel.com/ph/en/golf/golf/clark/product/product_detail.php?product_id=2000001211', { around: /PHP|KRW|₱|Green fee|Price/i, text: 2000 });
// 골페이스(대만)
await page('https://tickets.golface.com.tw/', { text: 1500 });
await get('https://tickets.golface.com.tw/robots.txt').then((r) => console.log('\n## golface tickets robots', r.s, r.b.slice(0, 600)));
// 펠라고
await page('https://www.pelago.com/en/activity/pa9782lsk-easy-overseas-golf-tee-time-reservation-fa-korea-cc-clark-philippines-angeles/', { around: /USD 66|Select date|availability/i, text: 1200 });
