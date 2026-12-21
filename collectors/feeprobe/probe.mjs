// 예약처별 결제 단계 추가 요금(서비스 요금·예약 수수료·VAT 별도·카드 수수료) 단서를 한 번 확인하는 탐침(로그 출력만, 저장 없음).
// 공개 화면이 부르는 공개 주소만, 골프장 1~2곳만 읽습니다. 403/429 면 그 출처는 건너뜁니다.
const date = process.argv[2] || new Date(Date.now() + 10 * 864e5).toISOString().slice(0, 10);
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const FEE = /fee|vat|tax|service|charge|commission|surcharge|booking|handling|deposit|total|net|gross|수수료|phí|thuế|手續|服務|稅/i;
function keys(o, p = '', out = []) {
  if (Array.isArray(o)) { o.slice(0, 2).forEach((x, i) => keys(x, `${p}[${i}]`, out)); return out; }
  if (o && typeof o === 'object') for (const [k, v] of Object.entries(o)) { if (FEE.test(k) && (v == null || typeof v !== 'object')) out.push(`${p}.${k}=${JSON.stringify(v)}`); keys(v, `${p}.${k}`, out); }
  return out;
}
const textHits = (h, re = /.{0,80}(수수료|service fee|booking fee|service charge|convenience|surcharge|phí dịch vụ|phí đặt|VAT|thuế|手續費|服務費|稅).{0,80}/gi) =>
  [...new Set([...h.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').matchAll(re)].map((m) => m[0]))].slice(0, 15);
async function get(url, init = {}) { await sleep(1500); const r = await fetch(url, { ...init, headers: { ...H, ...(init.headers || {}) } }); if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`); return r; }
const step = async (name, fn) => { console.log(`\n===== ${name}`); try { await fn(); } catch (e) { console.log('실패', e.message); } };

await step('골프딕', async () => {
  const sm = await (await get('https://golfdigg.com/sitemap-courses.xml')).text();
  const slugs = [...new Set([...sm.matchAll(/golfdigg\.com\/en\/courses\/([^<\s/"']+)/g)].map((m) => m[1]))].slice(0, 6);
  let n = 0;
  for (const slug of slugs) {
    const h = (await (await get(`https://golfdigg.com/en/courses/${slug}`)).text()).replace(/\\"/g, '"');
    const id = (h.match(/\{"course":\{"id":"([0-9a-f]{24})"/) || [])[1]; if (!id) continue;
    console.log(slug, 'page text:', textHits(h));
    const j = await (await get(`https://api.golfdigg.com/golfdigg/slot/v4/list/?courseId=${id}&date=${date}`)).json();
    const s = (j.model?.slots || []).find((x) => x.status === 'OPEN');
    if (!s) continue;
    console.log('slot keys:', Object.keys(s).join(','));
    console.log('price obj:', JSON.stringify(s.price));
    console.log(keys(s).join('\n'));
    if (++n >= 2) break;
  }
});
await step('골프T', async () => {
  for (const id of [1, 2, 3, 5, 8, 10]) {
    const r = await get('https://golft.co.kr/api/golf-course/price', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ courseId: id, date }) });
    const j = await r.json(); const p = j?.price; if (!p) continue;
    const { price_time, ...rest } = p;
    console.log(id, JSON.stringify(rest).slice(0, 1500));
    console.log('price_time[0]:', JSON.stringify(price_time?.[0]));
    const h = await (await get(`https://golft.co.kr/th/course/${id}`)).text();
    console.log('page text:', textHits(h));
    break;
  }
});
await step('골프세이버스', async () => {
  const sm = await (await get('https://www.golfsavers.com/sitemap.xml')).text();
  const pages = [...sm.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1].replace(/&amp;/g, '&')).filter((u) => new URL(u).pathname.split('/').filter(Boolean).length === 3 && /-golf-courses\//.test(u)).slice(0, 3);
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const [y, m, d] = date.split('-');
  for (const url of pages) {
    const html = await (await get(url)).text();
    console.log(url, 'page text:', textHits(html));
    const id = (html.match(/id="golfCourseId" value='([0-9a-f-]{36})'/) || [])[1]; if (!id) continue;
    const j = await (await get('https://www.golfsavers.com/public/pricing/golfcourse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ courseId: id, date: `${d} ${MON[m - 1]} ${y}`, players: 2, earliestTime: null, latestTime: null }) })).json();
    console.log('top keys:', Object.keys(j).join(','));
    console.log('product[0]:', JSON.stringify((j.products || [])[0]).slice(0, 1500));
    console.log(keys(j).slice(0, 40).join('\n'));
    if ((j.products || []).length) break;
  }
  for (const u of ['https://www.golfsavers.com/faq', 'https://www.golfsavers.com/terms-and-conditions', 'https://www.golfsavers.com/booking-terms']) {
    try { console.log(u, textHits(await (await get(u)).text())); } catch (e) { console.log(u, e.message); }
  }
});
await step('골프부킹', async () => {
  for (const u of ['https://golfbooking.com.vn/chinh-sach-ve-gia-dc13', 'https://golfbooking.com.vn/chinh-sach-thanh-toan-dc9', 'https://golfbooking.com.vn/cau-hoi-thuong-gap-dc4']) {
    try { console.log(u, textHits(await (await get(u)).text())); } catch (e) { console.log(u, e.message); }
  }
});
await step('골페이스', async () => {
  const h = await (await get('https://tickets.golface.com.tw/home/ticketList?p=1')).text();
  console.log('list text:', textHits(h));
  const t = (h.match(/href="(\/[^"]*ticket[^"]*\d+[^"]*)"/i) || [])[1];
  if (t) { const d = await (await get(`https://tickets.golface.com.tw${t}`)).text(); console.log(t, 'ticket text:', textHits(d)); }
});
