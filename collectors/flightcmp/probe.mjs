// 항공 가격 비교 점검(로그만): 아비아세일즈 Data API(최근 검색가)와 구글 플라이트(화면을 그려 읽은 최저가)를 같은 노선·날짜로 나란히 봅니다.
// 토큰은 GitHub Secrets 의 TRAVELPAYOUTS_TOKEN(환경 변수)으로만 받고 출력하지 않아요.
import { execSync } from 'node:child_process';
const TOKEN = process.env.TRAVELPAYOUTS_TOKEN;
if (!TOKEN) { console.log('TRAVELPAYOUTS_TOKEN 없음'); process.exit(1); }
const routes = ['BKK', 'DAD', 'CEB', 'FUK', 'XMN', 'CXR', 'HKT', 'CNX', 'SGN', 'KIX'];
const trips = [['2027-01-14', '2027-01-18'], ['2027-01-21', '2027-01-25']];
const rows = [];
for (const dst of routes) for (const [dep, ret] of trips) {
  const u = new URL('https://api.travelpayouts.com/aviasales/v3/prices_for_dates');
  Object.entries({ origin: 'ICN', destination: dst, departure_at: dep, return_at: ret, currency: 'krw', sorting: 'price', one_way: 'false', limit: '5', token: TOKEN }).forEach(([k, v]) => u.searchParams.set(k, v));
  let av = null, note = '';
  try {
    const r = await fetch(u); const j = await r.json();
    if (!j.success) note = `실패 ${r.status} ${JSON.stringify(j).slice(0, 120)}`;
    const d = (j.data || [])[0];
    if (d) { av = d.price; note = `${d.airline}${d.flight_number || ''} 경유${d.transfers}/${d.return_transfers} 조회 ${String(d.found_at || '').slice(0, 10)}`; }
  } catch (e) { note = String(e.message).slice(0, 80); }
  rows.push({ dst, dep, ret, av, avNote: note });
  await new Promise((r) => setTimeout(r, 300));
}
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
for (const r of rows) {
  const pg = await ctx.newPage();
  try {
    const q = `Flights from ICN to ${r.dst} on ${r.dep} through ${r.ret}`;
    await pg.goto(`https://www.google.com/travel/flights?q=${encodeURIComponent(q)}&hl=ko&curr=KRW&gl=kr`, { waitUntil: 'domcontentloaded', timeout: 40e3 });
    await pg.waitForTimeout(9000);
    const t = await pg.evaluate(() => document.body.innerText);
    const nums = [...t.matchAll(/₩\s?([\d,]{6,})/g)].map((m) => +m[1].replace(/,/g, '')).filter((n) => n > 50000 && n < 5e6);
    r.gf = nums.length ? Math.min(...nums) : null;
    if (!nums.length) r.gfNote = t.slice(0, 160).replace(/\s+/g, ' ');
  } catch (e) { r.gfNote = String(e.message).slice(0, 80); }
  await pg.close();
}
await b.close();
console.log('\n노선\t출발\t귀국\t아비아세일즈\t구글\t차이%\t메모');
for (const r of rows) console.log([`ICN-${r.dst}`, r.dep, r.ret, r.av ?? '-', r.gf ?? '-', r.av && r.gf ? Math.round((r.av - r.gf) / r.gf * 100) : '-', `${r.avNote} ${r.gfNote || ''}`].join('\t'));
