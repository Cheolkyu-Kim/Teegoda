// 골프딕 골프장 페이지에서 날짜별 티타임·가격을 부르는 요청을 확인합니다(읽기만).
import { chromium } from 'playwright';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const date = process.argv[2] || '2026-12-10';
const browser = await chromium.launch();
for (const url of ['https://golfdigg.com/en/courses/thana-city-country-club', 'https://golfdigg.com/en/allCourse']) {
  const page = await browser.newPage({ locale: 'en-US' });
  const seen = [];
  page.on('response', async (res) => {
    const q = res.request(); const rt = q.resourceType();
    if (rt !== 'xhr' && rt !== 'fetch') return;
    if (/google|facebook|analytics|hotjar|sentry|clarity|tiktok|_rsc=/i.test(res.url())) return;
    let body = ''; try { body = await res.text(); } catch {}
    seen.push({ st: res.status(), m: q.method(), u: res.url().slice(0, 220), post: (q.postData() || '').slice(0, 300), hdr: Object.keys(q.headers()).filter((k) => !/^sec-|user-agent|accept-/.test(k)).join(','), sample: body.replace(/\s+/g, ' ').slice(0, 700) });
  });
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 40000 }); await sleep(3000);
    const d = Number(date.slice(8));
    const el = await page.$(`[data-date="${date}"], button:has-text("${d}")`);
    if (el && url.includes('courses')) { console.log('click', (await el.evaluate((e) => e.outerHTML)).slice(0, 200)); await el.click().catch(() => {}); await sleep(4000); }
    const txt = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
    const i = txt.search(/\d{1,2}:\d{2}\s?(AM|PM)/);
    console.log(`===== ${page.url()}\nTEXT`, i < 0 ? txt.slice(0, 800) : txt.slice(Math.max(0, i - 500), i + 1200));
  } catch (e) { console.log('오류', e.message.slice(0, 150)); }
  for (const s of seen.slice(0, 15)) console.log(JSON.stringify(s));
  await page.close(); await sleep(1500);
}
await browser.close();
