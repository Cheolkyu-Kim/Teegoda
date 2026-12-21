// 예약처별 결제 단계 추가 요금 단서 확인 탐침 2차(로그 출력만, 저장 없음). 공개 화면·공개 주소만, 몇 곳만 읽습니다.
const date = process.argv[2] || '2026-12-30';
const H = { 'User-Agent': 'Mozilla/5.0 (compatible; TigodaBot/0.1; golf price comparison)' };
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function get(url, init = {}) { await sleep(1500); const r = await fetch(url, { ...init, headers: { ...H, ...(init.headers || {}) } }); if (!r.ok) throw new Error(`HTTP ${r.status} ${url}`); return r; }
const step = async (name, fn) => { console.log(`\n===== ${name}`); try { await fn(); } catch (e) { console.log('실패', e.message); } };
const around = (h, re, n = 8, w = 160) => [...h.matchAll(re)].slice(0, n).map((m) => h.slice(Math.max(0, m.index - w), m.index + w).replace(/\s+/g, ' '));

await step('골프딕 VAT', async () => {
  const sm = await (await get('https://golfdigg.com/sitemap-courses.xml')).text();
  const slugs = [...new Set([...sm.matchAll(/golfdigg\.com\/en\/courses\/([^<\s/"']+)/g)].map((m) => m[1]))];
  let n = 0;
  for (const slug of slugs.slice(0, 40)) {
    const h = (await (await get(`https://golfdigg.com/en/courses/${slug}`)).text()).replace(/\\"/g, '"');
    const m = h.match(/\{"course":\{"id":"([0-9a-f]{24})"/); if (!m) continue;
    const tail = h.slice(m.index, m.index + 40000);
    const ks = [...new Set([...tail.matchAll(/"([A-Za-z_]*(?:[Vv]at|[Tt]ax|[Ff]ee|[Ss]ervice[Cc]harge|[Cc]harge)[A-Za-z_]*)":("[^"]{0,40}"|[\d.]+|true|false|null)/g)].map((x) => `${x[1]}=${x[2]}`))];
    console.log(slug, ks.slice(0, 20).join(' | '));
    if (++n >= 12) break;
  }
  const s = (await (await get(`https://golfdigg.com/en/courses/${slugs[0]}`)).text());
  const js = [...new Set([...s.matchAll(/src="([^"]+\.js)"/g)].map((x) => x[1]))].slice(0, 30);
  for (const u of js) { try { const t = await (await get(u.startsWith('http') ? u : `https://golfdigg.com${u}`)).text(); const a = around(t, /VAT_NOT_INCLUDED|isVat|vatIncluded|includeVat|serviceCharge|bookingFee/g, 6, 200); if (a.length) console.log(u, '\n ', a.join('\n  ')); } catch {} }
});
await step('골프세이버스 pricingInfo', async () => {
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const [y, mo, d] = date.split('-');
  const html = await (await get('https://www.golfsavers.com/thailand/bangkok-golf-courses/dynasty-golf-country-club')).text();
  const id = (html.match(/id="golfCourseId" value='([0-9a-f-]{36})'/) || [])[1];
  const j = await (await get('https://www.golfsavers.com/public/pricing/golfcourse', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ courseId: id, date: `${d} ${MON[mo - 1]} ${y}`, players: 2, earliestTime: null, latestTime: null }) })).json();
  console.log('pricingInfo', JSON.stringify(j.pricingInfo).slice(0, 1500));
  console.log('currency', JSON.stringify(j.currency));
  const p = j.products[0]; const { buggy, caddie, transfer, ...rest } = p; console.log('product rest', JSON.stringify(rest).slice(0, 2000));
  const js = [...new Set([...html.matchAll(/src="([^"]+\.js[^"]*)"/g)].map((x) => x[1]))];
  for (const u of js) { try { const t = await (await get(u.startsWith('http') ? u : `https://www.golfsavers.com${u}`)).text(); const a = around(t, /booking ?fee|service ?fee|surcharge|card fee|processing fee|bookingFee|serviceFee/gi, 6, 200); if (a.length) console.log(u, '\n ', a.join('\n  ')); } catch {} }
});
await step('골프T 결제 화면 코드', async () => {
  const h = await (await get('https://golft.co.kr/th/course/8')).text();
  console.log('page', around(h, /fee-breakdown|수수료|총 결제|결제 금액/g, 6, 200).join('\n'));
  const js = [...new Set([...h.matchAll(/src="([^"]+\.js[^"]*)"/g)].map((x) => x[1]))];
  for (const u of js) { try { const t = await (await get(u.startsWith('http') ? u : `https://golft.co.kr${u}`)).text(); const a = around(t, /수수료|fee-breakdown|service_fee|serviceFee|booking_fee|commission|vat/gi, 10, 220); if (a.length) console.log(u, '\n ', a.join('\n  ')); } catch {} }
});
await step('골페이스', async () => {
  const h = await (await get('https://tickets.golface.com.tw/home/ticketList?p=1')).text();
  const links = [...new Set([...h.matchAll(/href="([^"]+)"/g)].map((x) => x[1]))].filter((x) => /ticket|detail|product/i.test(x)).slice(0, 10);
  console.log('links', links.join(' '));
  console.log(around(h, /手續費|服務費|稅|運費|fee/gi, 6, 150).join('\n'));
  for (const l of links.slice(0, 2)) { try { const t = await (await get(l.startsWith('http') ? l : `https://tickets.golface.com.tw${l}`)).text(); console.log(l, around(t, /手續費|服務費|稅|fee|含/gi, 8, 150).join('\n')); } catch (e) { console.log(l, e.message); } }
});
