const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)', 'Accept-Language': 'ja' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(u) { await sleep(1500); const r = await fetch(u, { headers: H }); return r.text(); }
console.log('robots:', (await get('https://golf-jalan.net/robots.txt')).replace(/\s+/g, ' ').slice(0, 600));
const s = await get('https://golf-jalan.net/search/?pn=1');
const pids = [...new Set([...s.matchAll(/jscCalendarCells" data-detail-id="(\d+)/g)].map((m) => m[1]))];
const gcs = [...s.matchAll(/data-golfcd="(gc\d+)"/g)].map((m) => m[1]);
const blk = s.split('jscCalendarCells" data-detail-id="')[1] || '';
console.log('calendar cell sample:', blk.replace(/\s+/g, ' ').slice(0, 1500));
for (const u of ['https://golf-jalan.net/gc21032/plan/19642310/', 'https://golf-jalan.net/gc02343/plan/22750329/']) {
  const h = await get(u); const i = h.indexOf('割増料金');
  console.log(`\n### ${u}\n surcharge html:`, h.slice(i - 50, i + 900).replace(/\s+/g, ' '));
  console.log(' links:', [...new Set([...h.matchAll(/href="([^"]*(?:reserve|calendar|ymd|date)[^"]*)"/gi)].map((m) => m[1]))].slice(0, 12).join(' | '));
  const j = h.indexOf('予約する'); console.log(' 予約する ctx:', h.slice(j - 600, j + 100).replace(/\s+/g, ' '));
}
