// 해외 예약처 조사용(읽기만): 각 사이트의 robots.txt 와 대표 화면 하나를 받아 상태·크기·제목·가격/날짜 흔적을 찍습니다.
// 로그인·예약·우회는 하지 않습니다. 403/캡차면 그대로 기록만 해요.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'en,ko;q=0.8' };
const sites = {
  'www.monkeytravel.com': ['/ph/en/golf/golf/clark/product/product_list.php', '/ph/en/golf/golf/manila/product/product_list.php'],
  'www.kkday.com': ['/en/product/529397'],
  'www.klook.com': ['/en-US/search/result/?query=golf%20philippines'],
  'www.pelago.com': ['/en/activity/pa9782lsk-easy-overseas-golf-tee-time-reservation-fa-korea-cc-clark-philippines-angeles'],
  'www.waug.com': ['/ko/activities/124481'],
  'experiences.myrealtrip.com': ['/products/3570406'],
  'www.golfasian.com': ['/golf-courses/philippines-golf-courses/'],
  'www.teetimesforyou.com': ['/manila-philippines-green-fees.html'],
  'www.golftripz.com': ['/golf-courses/philippines'],
  'golflan.com': ['/my'],
  'getswing.app': ['/my'],
  'deemples.com': ['/my/courses/golf-booking-in-malaysia'],
  'www.tigerbooking.com': ['/'], 'tigerbooking.co.kr': ['/'], 'www.tigerbooking.kr': ['/'], 'tiger-booking.com': ['/'],
  'golaman.com': ['/'], 'www.golaman.ph': ['/'], 'golaman.ph': ['/'],
  'golfscape.com': ['/philippines'],
  'greenfee365.com': ['/en/'],
  'www.golfsavers.com': ['/philippines/clark-angeles-golf-courses'],
  'reserve.golfdigest.co.jp': ['/'],
  'golf-jalan.net': ['/'],
  'www.chronogolf.com': ['/'],
  'www.teeoff.com': ['/'],
  'www.leadingcourses.com': ['/'],
  'golf.vinpearl.com': ['/'], 'vinpearl.com': ['/en/golf'],
  'www.trip.com': ['/things-to-do/list?keyword=golf'],
  'www.agoda.com': ['/activities'],
  'www.golfbooking.com.vn': ['/'], 'vietnamgolfbooking.com': ['/'], 'golfhub.vn': ['/'],
  'www.teetime.com.tw': ['/'], 'www.golface.com.tw': ['/'],
  'www.yungaogolf.com': ['/'], 'www.ygolf.cn': ['/'],
  'www.thailandgolfbooking.com': ['/'],
};
const only = process.argv[2] ? new Set(process.argv[2].split(',')) : null;
const strip = (s) => s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
async function get(u) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 20000);
  try { const r = await fetch(u, { headers: H, redirect: 'follow', signal: ac.signal }); const b = await r.text(); return { s: r.status, u: r.url, b }; }
  catch (e) { return { s: 'ERR ' + (e.cause?.code || e.name), u, b: '' }; } finally { clearTimeout(t); }
}
for (const [host, paths] of Object.entries(sites)) {
  if (only && !only.has(host)) continue;
  console.log(`\n######## ${host}`);
  const rb = await get(`https://${host}/robots.txt`);
  console.log(`robots: ${rb.s} ${rb.u}`);
  if (rb.s === 200 && !/<html/i.test(rb.b.slice(0, 300))) {
    const lines = rb.b.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^(user-agent|disallow|allow|crawl-delay|content-signal)/i.test(l));
    console.log(lines.slice(0, 60).join('\n'));
    if (lines.length > 60) console.log(`... (${lines.length} lines)`);
  }
  for (const p of paths) {
    const r = await get(`https://${host}${p}`);
    const title = (r.b.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || [])[1]?.trim().slice(0, 120);
    const t = strip(r.b);
    const price = (t.match(/(PHP|₱|MYR|RM|IDR|Rp|VND|₫|THB|฿|USD|US\$|\$|NT\$|TWD|SGD|S\$|원|KRW)\s?[\d,.]{2,}/g) || []).slice(0, 8);
    const capt = /captcha|cf-challenge|Just a moment|Access Denied|px-captcha|datadome/i.test(r.b) ? ' [차단/캡차 흔적]' : '';
    const login = /log ?in|sign ?in|로그인/i.test(t) ? ' [로그인 문구 있음]' : '';
    console.log(`page ${r.s} ${r.u} ${r.b.length}B title=${JSON.stringify(title)}${capt}${login}`);
    console.log(`  prices: ${price.join(' | ')}`);
    console.log(`  text: ${t.slice(0, 600)}`);
  }
  await new Promise((r) => setTimeout(r, 800));
}
