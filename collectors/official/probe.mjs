// 공식 홈페이지 예약 화면에서 날짜를 고를 때 오가는 요청을 봅니다(읽기만, 로그인·예약 없음).
import { chromium } from 'playwright';
const date = process.argv[2] || '2026-12-10';
const ymd = date.replace(/-/g, ''); const day = Number(date.slice(8));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
async function watch(name, url, act) {
  const page = await browser.newPage({ locale: 'ko-KR' });
  const seen = [];
  page.on('response', async (res) => {
    const q = res.request(); const rt = q.resourceType();
    if (rt !== 'xhr' && rt !== 'fetch' && !(rt === 'document' && q.method() === 'POST')) return;
    if (/cdn-cgi|google|kakao|naver|weather|banner|popup|notice/i.test(res.url())) return;
    let body = ''; try { body = await res.text(); } catch {}
    const h = q.headers(); const hk = Object.keys(h).filter((k) => !/^(sec-|user-agent|accept-language|accept-encoding)/.test(k));
    seen.push({ st: res.status(), m: q.method(), u: res.url().slice(0, 200), hdr: hk.join(','), auth: h.authorization ? h.authorization.split(' ')[0] : '', post: (q.postData() || '').slice(0, 200), sample: body.replace(/\s+/g, ' ').slice(0, 500) });
  });
  try { await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 }); await sleep(1500); await act(page); await sleep(4000); }
  catch (e) { console.log(name, '오류', e.message.slice(0, 120)); }
  console.log(`===== ${name} (${page.url().slice(0, 120)})`);
  for (const s of seen.slice(-12)) console.log(JSON.stringify(s));
  const txt = (await page.evaluate(() => document.body.innerText).catch(() => '')).replace(/\s+/g, ' ');
  const i = txt.search(/\b(0[5-9]|1\d):[0-5]\d\b/);
  console.log('TEXT', i < 0 ? txt.slice(0, 600) : txt.slice(Math.max(0, i - 300), i + 900));
  await page.close(); await sleep(1500);
}
const clickDay = async (page) => {
  for (const f of page.frames()) {
    const el = await f.$(`[data-date="${date}"], [data-day="${ymd}"], a[href*="${ymd}"], a[onclick*="${ymd}"], [onclick*="${date}"], [onclick*="'${day}'"]`).catch(() => null)
      || await f.$(`td >> text=/^\\s*${day}\\s*$/`).catch(() => null);
    if (el) { console.log('click', await el.evaluate((e) => e.outerHTML.slice(0, 200))); await el.click({ timeout: 5000 }).catch((e) => console.log('click fail', e.message.slice(0, 80))); return; }
  }
  console.log('날짜 칸 못 찾음');
};
await watch('군산', `https://www.gunsancc.net/reservation?startDate=${date}`, async () => {});
await watch('아리지', 'https://www.ariji.co.kr/reservation/reservation', clickDay);
await watch('모나크', 'https://www.monarchcc.co.kr/reservation/reservation', clickDay);
await watch('모카', 'https://mokacc.co.kr/Reservation/Reservation.aspx', clickDay);
await watch('다이아몬드', 'https://www.diamondcc.co.kr/Reservation/Reservation.aspx', clickDay);
await browser.close();
