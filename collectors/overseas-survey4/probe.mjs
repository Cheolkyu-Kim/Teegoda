// 해외 예약처 조사 4단계(읽기만): PDF에 나온 플랫폼 전수 점검 + 유력 후보 약관·규모 확인.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'en,ko;q=0.8,ja;q=0.6,zh-TW;q=0.5' };
const strip = (s) => s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) {
  const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 25000);
  try { const r = await fetch(u, { headers: H, signal: ac.signal }); return { s: r.status, u: r.url, b: await r.text() }; }
  catch (e) { return { s: 'ERR ' + (e.cause?.code || e.name), u, b: '' }; } finally { clearTimeout(t); }
}
async function robots(host, grep = null) {
  const r = await get(`https://${host}/robots.txt`);
  const isTxt = r.s === 200 && !/<html/i.test(r.b.slice(0, 400));
  let lines = isTxt ? r.b.split(/\r?\n/).map((l) => l.trim()).filter((l) => /^(user-agent|disallow|allow|crawl-delay)/i.test(l)) : [];
  // User-agent: * 블록만
  const out = []; let inStar = false;
  for (const l of lines) { if (/^user-agent/i.test(l)) { inStar = /:\s*\*\s*$/.test(l); continue; } if (inStar) out.push(l); }
  console.log(`\n######## ${host} robots ${r.s}${isTxt ? '' : ' (robots 없음/HTML)'} — UA:* 규칙 ${out.length}줄`);
  console.log('  ' + (grep ? out.filter((l) => grep.test(l)) : out).slice(0, 40).join('\n  '));
}
async function page(u, { around = null, n = 900, links = null } = {}) {
  await sleep(900);
  const r = await get(u); const t = strip(r.b);
  const blocked = /Just a moment|Access Denied|captcha|Enable JavaScript and cookies/i.test(r.b.slice(0, 20000)) ? ' [차단/캡차]' : '';
  console.log(`## ${u} → ${r.s} ${r.u} ${r.b.length}B${blocked}`);
  if (links) { const L = [...new Set([...r.b.matchAll(links)].map((m) => m[1]))]; console.log(`  links ${L.length}: ${L.slice(0, 12).join(' | ')}`); }
  if (around) { const i = t.search(around); console.log('  ' + (i >= 0 ? t.slice(Math.max(0, i - 200), i + n) : '(문구 없음) ' + t.slice(0, 300))); }
  else console.log('  ' + t.slice(0, n));
  return r;
}
async function count(u, re = /<loc>([^<]+)<\/loc>/g) { const r = await get(u); const L = [...r.b.matchAll(re)].map((m) => m[1]); console.log(`## count ${u} → ${r.s} ${L.length}`); return L; }

// 1) 딤플스: 약관 + 나라별 골프장 수
await page('https://deemples.com/my/terms-and-conditions', { around: /scrap|crawl|robot|automat|spider|harvest|copy|reproduc/i, n: 1500 });
for (const c of ['my', 'th-en', 'vn-en', 'id-en', 'sg-en', 'brn-en']) { const L = await count(`https://deemples.com/${c}/sitemap.xml`); console.log('   course pages:', L.filter((u) => /\/course\//.test(u)).length); }
await page('https://deemples.com/th-en/course/siam-country-club-old-course', { around: /Book a Tee Time/i, n: 900 });
// 2) golfbooking.com.vn 규모
const gb = await count('https://golfbooking.com.vn/sitemap_courses.xml'); console.log('  ' + gb.slice(0, 5).join(' | '));
// 3) 몽키트래블 상세 안 가격 흔적
{ const r = await get('https://www.monkeytravel.com/ph/en/golf/golf/clark/product/product_detail.php?product_id=2000001211');
  const hits = [...r.b.matchAll(/.{0,80}(price|Price|PHP|amount|calendar|getPrice|option)[^<]{0,80}/g)].map((m) => m[0].replace(/\s+/g, ' ')).filter((x) => /\d/.test(x)).slice(0, 15);
  console.log('## monkey detail price hints:\n  ' + hits.join('\n  ')); }
// 4) Golface(대만) 티켓 화면
await page('https://tickets.golface.com.tw/', { links: /href="([^"]*(ticket|course|product|Ticket)[^"]*)"/g, around: /NT\$\s?\d/, n: 600 });
// 5) 일본
await robots('golf-jalan.net'); await page('https://golf-jalan.net/gc00080/plan/22011207/', { around: /円/, n: 700 });
await robots('reserve.golfdigest.co.jp'); await page('https://reserve.golfdigest.co.jp/');
await robots('www.valuegolf.co.jp'); await page('https://www.valuegolf.co.jp/');
await robots('www.pacificgolf.co.jp'); await page('https://www.pacificgolf.co.jp/');
// 6) 홍콩
await page('https://hkgolfclub.org/online-bookings', { n: 600 });
await robots('www.kscgolf.org.hk'); await page('https://www.kscgolf.org.hk/', { n: 400 });
// 7) 호주·뉴질랜드·글로벌
await robots('www.golfnow.com', /tee|search|course/i); await robots('www.miclub.com.au'); await robots('18birdies.com', /tee|book/i); await robots('www.golfbox.golf');
await robots('www.teeoff.com', /tee-times|course/i);
// 8) 골프아시안 골프장 화면(가격 유무)
await page('https://www.golfasian.com/golf-courses/philippines-golf-courses/manila/sta-elena-golf-and-country-club/', { around: /THB|USD|PHP|price|Price/, n: 500 });
// 9) 베트남 구장 체인
for (const h of ['brggolf.vn', 'www.brggolf.com', 'flcgolf.vn', 'www.vinpearl.com']) { await robots(h); }
// 10) PDF 출처 에이전시
for (const h of ['lengolf.com', 'www.lengolf.com', 'cmgtgolf.com', 'www.cmgtgolf.com', 'itdang.com', 'vietnamgolftours.com', 'hiaustralia.co.kr', 'www.hiaustralia.co.kr', 'theozreport.com']) await page(`https://${h}/`, { n: 250 });
// 11) 스윙(MY/ID) 약관, 골프세이버스 필리핀 목록
await page('https://getswing.app/my/terms-and-conditions', { around: /scrap|crawl|robot|automat|spider|harvest|reproduc/i, n: 800 });
await page('https://www.golfsavers.com/philippines', { links: /href="([^"]*\/philippines\/[^"]+-golf-courses\/[^"]+)"/g, n: 200 });
