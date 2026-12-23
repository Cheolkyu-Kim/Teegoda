// 아비아세일즈 Data API 범위 점검 + 구글 플라이트 주소 형식 점검(로그만).
import { execSync } from 'node:child_process';
const TOKEN = process.env.TRAVELPAYOUTS_TOKEN;
const api = async (path, q) => { const u = new URL('https://api.travelpayouts.com' + path); Object.entries({ ...q, token: TOKEN }).forEach(([k, v]) => u.searchParams.set(k, v)); const r = await fetch(u); const j = await r.json().catch(() => ({})); return j; };
const show = (j) => (j.data || []).slice(0, 3).map((d) => `${d.price}원 ${d.airline}${d.flight_number || ''} ${String(d.departure_at).slice(0, 10)}~${String(d.return_at || '').slice(0, 10)} 경유${d.transfers} 조회${String(d.found_at || '').slice(0, 10)}`).join(' | ') || JSON.stringify(j).slice(0, 150);
for (const dst of ['BKK', 'DAD', 'FUK']) {
  for (const market of ['ru', 'kr']) {
    console.log(`\n[${dst} market=${market}]`);
    console.log(' 왕복 정확한 날짜:', show(await api('/aviasales/v3/prices_for_dates', { origin: 'ICN', destination: dst, departure_at: '2027-01-14', return_at: '2027-01-18', currency: 'krw', market, sorting: 'price', limit: 3, one_way: 'false' })));
    console.log(' 가는 편만 정확한 날짜:', show(await api('/aviasales/v3/prices_for_dates', { origin: 'ICN', destination: dst, departure_at: '2027-01-14', currency: 'krw', market, sorting: 'price', limit: 3, one_way: 'true' })));
    console.log(' 1월 왕복 아무 날:', show(await api('/aviasales/v3/prices_for_dates', { origin: 'ICN', destination: dst, departure_at: '2027-01', currency: 'krw', market, sorting: 'price', limit: 3, one_way: 'false' })));
    const cal = await api('/aviasales/v3/grouped_prices', { origin: 'ICN', destination: dst, departure_at: '2027-01', currency: 'krw', market, group_by: 'departure_at' });
    console.log(' 1월 날짜별 개수:', Object.keys(cal.data || {}).length, Object.entries(cal.data || {}).slice(0, 5).map(([d, v]) => `${d}:${v.price}`).join(' '));
  }
}
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36' });
const vs = [
  ['en q', 'https://www.google.com/travel/flights?q=' + encodeURIComponent('Flights to BKK from ICN on 2027-01-14 through 2027-01-18') + '&curr=KRW&hl=en'],
  ['search path', 'https://www.google.com/travel/flights/search?q=' + encodeURIComponent('Flights from ICN to BKK on 2027-01-14 through 2027-01-18') + '&curr=KRW&hl=ko'],
  ['google search', 'https://www.google.com/search?q=' + encodeURIComponent('항공편 인천 방콕 2027-01-14 2027-01-18') + '&hl=ko'],
];
for (const [n, u] of vs) {
  const pg = await ctx.newPage();
  try { await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(12000);
    const t = await pg.evaluate(() => document.body.innerText); const url = pg.url();
    const nums = [...t.matchAll(/(?:₩|KRW\s?)\s?([\d,]{6,})/g)].map((m) => +m[1].replace(/,/g, ''));
    console.log(`\n[구글 ${n}] ${url.slice(0, 120)}\n 가격 ${nums.length}개 최저 ${nums.length ? Math.min(...nums) : '-'} | ${t.replace(/\s+/g, ' ').slice(0, 400)}`);
  } catch (e) { console.log(`[구글 ${n}] 실패 ${e.message.slice(0, 100)}`); }
  await pg.close();
}
await b.close();
