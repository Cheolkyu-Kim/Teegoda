// 공식 홈페이지 예약 시스템별 대표 1곳에서 날짜를 고를 때 오가는 데이터 요청(주소·보내는 값·응답 앞부분)을 봅니다. 읽기만 합니다.
import { chromium } from 'playwright';
const date = process.argv[2] || '2026-12-10';
const ymd = date.replace(/-/g, ''); const day = Number(date.slice(8));
const SITES = [
  ['A 솔라고', 'http://sollago.co.kr/GolfRes/onepage/real_reservation.asp'],
  ['B 아리지', 'https://www.ariji.co.kr/reservation/reservation'],
  ['C 모카', 'https://mokacc.co.kr/Reservation/Reservation.aspx'],
  ['D 오창에딘버러', 'https://www.ochangedincc.com/Booking/ReservationCalendar'],
  ['E 군산', 'https://www.gunsancc.net/reservation'],
];
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
for (const [name, url] of SITES) {
  const page = await browser.newPage({ locale: 'ko-KR' });
  const seen = [];
  page.on('response', async (res) => {
    const q = res.request(); const rt = q.resourceType();
    if (rt !== 'xhr' && rt !== 'fetch' && !(rt === 'document' && q.method() === 'POST')) return;
    if (/cdn-cgi|google|kakao|naver|weather|board|banner|popup|notice/i.test(res.url())) return;
    let body = ''; try { body = await res.text(); } catch {}
    const n = (body.match(/\b(0[5-9]|1\d):?[0-5]\d\b/g) || []).length;
    seen.push({ m: q.method(), u: res.url().slice(0, 160), post: (q.postData() || '').slice(0, 300), n, ct: res.headers()['content-type'], sample: body.replace(/\s+/g, ' ').slice(0, 700) });
  });
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 });
    await sleep(2000);
    for (const f of page.frames()) {
      const el = await f.$(`[data-date="${date}"], [data-day="${ymd}"], a[href*="${ymd}"], a[onclick*="${ymd}"], [onclick*="${date}"], td:has-text("${day}") >> nth=0`).catch(() => null);
      if (el) { await el.click({ timeout: 5000 }).catch(() => {}); break; }
    }
    await sleep(4000);
  } catch (e) { console.log(name, '오류', e.message.slice(0, 80)); }
  console.log(`===== ${name} (${page.url().slice(0, 100)})`);
  for (const s of seen.filter((s) => s.n || s.m === 'POST').slice(0, 6)) console.log(JSON.stringify(s));
  await page.close(); await sleep(1500);
}
await browser.close();
