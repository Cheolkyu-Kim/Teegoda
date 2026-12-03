// 공식 홈페이지 예약 화면에서 날짜를 고를 때 오가는 요청과 바뀐 화면을 봅니다(읽기만, 로그인·예약 없음).
import { chromium } from 'playwright';
const date = process.argv[2] || '2026-12-10';
const day = Number(date.slice(8));
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const browser = await chromium.launch();
async function watch(name, url, act) {
  const page = await browser.newPage({ locale: 'ko-KR' });
  const seen = [];
  page.on('response', async (res) => {
    const q = res.request(); const rt = q.resourceType();
    if (rt !== 'xhr' && rt !== 'fetch' && !(rt === 'document' && q.method() === 'POST')) return;
    if (/cdn-cgi|google|kakao|naver|weather|banner|popup|notice|common-codes|configurations/i.test(res.url())) return;
    let body = ''; try { body = await res.text(); } catch {}
    seen.push({ st: res.status(), m: q.method(), u: res.url().slice(0, 200), post: (q.postData() || '').slice(0, 300), sample: body.replace(/\s+/g, ' ').slice(0, 900) });
  });
  try { await page.goto(url, { waitUntil: 'networkidle', timeout: 30000 }); await sleep(1500); await act(page); await sleep(5000); }
  catch (e) { console.log(name, '오류', e.message.slice(0, 160)); }
  console.log(`===== ${name} (${page.url().slice(0, 120)}) frames=${page.frames().length}`);
  for (const s of seen.slice(-8)) console.log(JSON.stringify(s));
  for (const f of page.frames()) {
    const txt = (await f.evaluate(() => document.body ? document.body.innerText : '').catch(() => '')).replace(/\s+/g, ' ');
    const i = txt.search(/\b(0[5-9]|1\d):[0-5]\d\b/);
    console.log('TEXT', f.url().slice(0, 80), '|', i < 0 ? txt.slice(0, 400) : txt.slice(Math.max(0, i - 400), i + 1200));
  }
  await page.close(); await sleep(1500);
}
async function clickText(page, re) {
  for (const f of page.frames()) {
    const els = await f.$$('a, td, button, li, div, span');
    for (const el of els) {
      const t = (await el.evaluate((e) => (e.children.length > 3 ? '' : e.innerText || '')).catch(() => '')).replace(/\s+/g, ' ').trim();
      if (re.test(t)) { console.log('click', (await el.evaluate((e) => e.outerHTML.slice(0, 220))).replace(/\s+/g, ' ')); await el.click({ timeout: 5000 }).catch((e) => console.log('click fail', e.message.slice(0, 80))); return true; }
    }
  }
  console.log('못 찾음', re); return false;
}
await watch('아리지', 'https://www.ariji.co.kr/reservation/reservation', (p) => clickText(p, new RegExp(`^${day} ?예약가능$`)));
await watch('모나크', 'https://monarchcc.co.kr/reservation/reservation', async (p) => {
  for (const f of p.frames()) { const a = await f.$(`a[href*="|${date}|"]`); if (a) { console.log('click', await a.evaluate((e) => e.outerHTML)); await a.click(); return; } }
  console.log('못 찾음');
});
await watch('다이아몬드', 'https://www.diamondcc.co.kr/Reservation/Reservation.aspx', (p) => clickText(p, new RegExp(`^${day}$`)));
await watch('블루원용인', 'https://www.blueone.com/yongin/reservation/reservation', (p) => clickText(p, new RegExp(`^${day} ?예약가능$`)));
await browser.close();
