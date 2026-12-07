// 재확인 2(읽기만): Golface 티켓 목록·골프장 화면, 밸류골프 예약, 자란골프 검색 화면 구조.
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ja,zh-TW;q=0.8,en;q=0.6' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const strip = (s) => s.replace(/<script[\s\S]*?<\/script>/gi, ' ').replace(/<style[\s\S]*?<\/style>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ');
async function get(u) { await sleep(1500); const ac = new AbortController(); const t = setTimeout(() => ac.abort(), 40000);
  try { const r = await fetch(u, { headers: H, signal: ac.signal }); return { s: r.status, u: r.url, b: await r.text() }; } catch (e) { return { s: 'ERR ' + (e.cause?.code || e.name), u, b: '' }; } finally { clearTimeout(t); } }
async function show(u, { links = null, around = null, n = 1200 } = {}) {
  const r = await get(u); const t = strip(r.b);
  console.log(`\n## ${u} → ${r.s} ${r.u} ${r.b.length}B`);
  if (links) { const L = [...new Set([...r.b.matchAll(links)].map((m) => m[1]))]; console.log(`  links ${L.length}: ` + L.slice(0, 25).join(' | ')); }
  const i = around ? Math.max(0, t.search(around)) : 0; console.log('  ' + t.slice(Math.max(0, i - 150), i + n));
  return r;
}
await show('https://tickets.golface.com.tw/home/ticketList', { links: /href="([^"]*ticket[^"]*)"/gi, around: /NT\$/, n: 1500 });
await show('https://tickets.golface.com.tw/home/courseInfo/fpAC3cywRa', { links: /href="([^"]*ticket[^"]*)"/gi, around: /NT\$|開球|日期/, n: 1500 });
await show('https://tickets.golface.com.tw/pages/info/service', { around: /爬|自動|程式|機器人|擷取|重製|複製|轉載/, n: 600 });
await show('https://www.valuegolf.co.jp/reserve.cfm', { links: /href="([^"]*(reserve|course|golf)[^"]*)"/gi, around: /円/, n: 800 });
const j = await get('https://golf-jalan.net/search/?date=20261219&area=01');
const gc = [...new Set([...j.b.matchAll(/href="([^"]*\/gc\d+\/[^"]*)"/g)].map((m) => m[1]))];
console.log('\n## jalan search links', gc.length, gc.slice(0, 15).join(' | '));
const i = j.b.indexOf('総額'); console.log('jalan html around 総額:\n' + j.b.slice(Math.max(0, i - 3000), i + 600));
const pages = [...new Set([...j.b.matchAll(/(page=\d+|p\d+\/)/g)].map((m) => m[1]))]; console.log('jalan paging hints', pages.slice(0, 10));
