// 재확인(읽기만): 자란골프·Golface·밸류골프·PGM 날짜별 가격 화면.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ja,zh-TW;q=0.8,en;q=0.6' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (s) => s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
async function get(u) { await sleep(1500); const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 30000);
  try { const r = await fetch(u, { headers: H, signal: ac.signal }); return { s: r.status, u: r.url, b: await r.text() }; } catch (e) { return { s: 'ERR ' + (e.cause?.code || e.name), u, b: '' }; } finally { clearTimeout(t); } }
async function show(u, { links = null, around = null, n = 1200 } = {}) {
  const r = await get(u); const t = strip(r.b);
  console.log(`\n## ${u} → ${r.s} ${r.u} ${r.b.length}B${/Just a moment|Access Denied|captcha/i.test(r.b.slice(0, 20000)) ? ' [차단]' : ''}`);
  if (links) { const L = [...new Set([...r.b.matchAll(links)].map((m) => m[1]))]; console.log(`  links ${L.length}: ` + L.slice(0, 25).join(' | ')); }
  const i = around ? t.search(around) : 0; console.log('  ' + t.slice(Math.max(0, i - 150), i + n));
  return r;
}
// 자란골프: 골프장 화면 → 날짜 달력·플랜 목록 링크
await show('https://golf-jalan.net/gc00080/', { links: /href="([^"]*(plan|calendar|date|ymd)[^"]*)"/gi, around: /円/, n: 1500 });
await show('https://golf-jalan.net/gc00080/calendar/', { around: /円/, n: 1200 });
await show('https://golf-jalan.net/gc00080/plan/?date=20261219', { links: /href="([^"]*plan[^"]*)"/gi, around: /円/, n: 1500 });
await show('https://golf-jalan.net/search/?date=20261219&area=01', { links: /href="(\/gc\d+[^"]*)"/gi, around: /円/, n: 800 });
// Golface: 골프장 목록, 티켓 상세
const g = await show('https://tickets.golface.com.tw/home/courseList', { links: /href="([^"]*(course|ticket|Ticket|product)[^"]*)"/g, around: /NT\$/, n: 800 });
const tk = [...new Set([...g.b.matchAll(/href="([^"]*\/(?:ticket|Ticket|product)[^"]*\d+[^"]*)"/g)].map((m) => m[1]))].slice(0, 2);
for (const u of tk) await show(u.startsWith('http') ? u : 'https://tickets.golface.com.tw' + u, { around: /NT\$|日期|開球/, n: 1500 });
await show('https://tickets.golface.com.tw/', { links: /href="([^"]*(ticketDetail|detail|info)[^"]*)"/gi, n: 200 });
// 밸류골프 골프장 예약
await show('https://www.valuegolf.co.jp/golf/', { links: /href="([^"]*(golf|course|reserve)[^"]*)"/gi, around: /円/, n: 800 });
// PGM
for (const u of ['https://www.pacificgolf.co.jp/', 'https://pacificgolf.co.jp/', 'https://www.pgm.co.jp/']) await show(u, { n: 400 });
