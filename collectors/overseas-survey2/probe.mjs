// 해외 예약처 조사 2단계(읽기만): 화면 안의 골프장 링크·가격 조회 주소(api) 흔적·가격 주변 글을 찍습니다.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'en,ko;q=0.8' };
const targets = [
  ['https://golfbooking.com.vn/', /href="([^"]*(san-golf|golf-course|course)[^"]*)"/g],
  ['https://golfbooking.com.vn/bang-gia', /href="([^"]*(san-golf|bang-gia)[^"]*)"/g],
  ['https://www.golfbooking.com.vn/robots.txt', null],
  ['https://deemples.com/my/courses/golf-booking-in-malaysia', /href="([^"]*\/(course|golf-course|courses)\/[^"]*)"/g],
  ['https://deemples.com/sitemap.xml', /<loc>([^<]+)<\/loc>/g],
  ['https://getswing.app/my', /href="([^"]*(course|tee|golf)[^"]*)"/g],
  ['https://getswing.app/sitemap.xml', /<loc>([^<]+)<\/loc>/g],
  ['https://www.tigerbooking.com/', /href="([^"]*(golf|course|club|ph|philippines)[^"]*)"/gi],
  ['https://www.tigerbooking.com/sitemap.xml', /<loc>([^<]+)<\/loc>/g],
  ['https://www.monkeytravel.com/ph/en/golf/golf/clark/product/product_list.php', /href="([^"]*product_(view|detail)[^"]*)"/g],
  ['https://www.golface.com.tw/', /href="([^"]*)"/g],
  ['https://www.golftripz.com/golf-courses/philippines', /href="([^"]*golf-courses\/philippines\/[^"]*)"/g],
  ['https://www.waug.com/ko/activities/124481', null],
];
const strip = (s) => s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
async function get(u) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 25000);
  try { const r = await fetch(u, { headers: H, signal: ac.signal }); return { s: r.status, u: r.url, b: await r.text() }; }
  catch (e) { return { s: 'ERR ' + (e.cause?.code || e.name), u, b: '' }; } finally { clearTimeout(t); }
}
const extra = process.argv.slice(2);
for (const [u, re] of [...targets, ...extra.map((x) => [x, /href="([^"]+)"/g])]) {
  const r = await get(u);
  console.log(`\n######## ${u}\nstatus ${r.s} final ${r.u} ${r.b.length}B`);
  if (u.endsWith('robots.txt') || u.endsWith('.txt')) { console.log(r.b.slice(0, 3000)); continue; }
  if (re) { const links = [...new Set([...r.b.matchAll(re)].map((m) => m[1]))]; console.log(`links ${links.length}:`, links.slice(0, 40).join('\n  ')); }
  const apis = [...new Set([...r.b.matchAll(/["'`](https?:\/\/[a-z0-9.-]*api[a-z0-9.-]*[^"'`\s]{0,80}|\/api\/[^"'`\s]{3,80}|[^"'`\s]{0,40}graphql[^"'`\s]{0,40})["'`]/gi)].map((m) => m[1]))];
  console.log(`api hints ${apis.length}:`, apis.slice(0, 25).join('\n  '));
  const t = strip(r.b);
  const near = [...t.matchAll(/.{0,120}(VND|₫|đ\b|MYR|RM ?\d|PHP|₱|NT\$|TWD|IDR|Rp ?\d|USD|US\$|원)\s?[\d,.]*.{0,80}/g)].slice(0, 6).map((m) => m[0]);
  console.log('price text:', near.join('\n   '));
  if (!re) console.log('text:', t.slice(0, 1500));
  await new Promise((r) => setTimeout(r, 1000));
}
