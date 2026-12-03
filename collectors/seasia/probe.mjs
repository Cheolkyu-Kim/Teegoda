// 동남아 티타임 후보 사이트가 공개 화면에서 날짜별 티타임·그린피를 보여주는지 확인합니다(읽기만, 로그인·예약 없음).
import { chromium } from 'playwright';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const SITES = [
  ['golfdigg', 'https://www.golfdigg.com'],
  ['golfsavers', 'https://golfsavers.com'],
  ['golfasian', 'https://www.golfasian.com'],
  ['kkday-golf', 'https://www.kkday.com/en/product/155760'],
  ['klook', 'https://www.klook.com/ko/search/result/?query=golf%20green%20fee'],
  ['waug', 'https://www.waug.com/ko/search?keyword=%EA%B3%A8%ED%94%84'],
];
for (const [id, url] of SITES) {
  try { const r = await fetch(new URL('/robots.txt', url)); console.log(`## ${id} robots ${r.status}\n${(await r.text()).slice(0, 600)}`); } catch (e) { console.log(id, 'robots 오류', e.message); }
}
const browser = await chromium.launch();
for (const [id, url] of SITES) {
  const page = await browser.newPage({ locale: 'en-US' });
  const seen = [];
  page.on('response', async (res) => {
    const q = res.request(); const rt = q.resourceType();
    if (rt !== 'xhr' && rt !== 'fetch') return;
    if (/google|facebook|analytics|hotjar|sentry|clarity|tiktok/i.test(res.url())) return;
    let body = ''; try { body = await res.text(); } catch {}
    if (!/price|fee|tee|course|slot/i.test(body)) return;
    seen.push({ st: res.status(), m: q.method(), u: res.url().slice(0, 180), sample: body.replace(/\s+/g, ' ').slice(0, 400) });
  });
  try {
    await page.goto(url, { waitUntil: 'networkidle', timeout: 40000 }); await sleep(2000);
    const links = await page.$$eval('a[href]', (as) => [...new Set(as.map((a) => a.href).filter((h) => /tee|course|golf-course|booking|book/i.test(h)))].slice(0, 25));
    console.log(`===== ${id} ${page.url()} 상태 ${await page.title()}`);
    console.log('LINKS', links.join(' '));
    const txt = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
    console.log('TEXT', txt.slice(0, 700));
    if (links[0]) { await page.goto(links.find((l) => /tee|course/i.test(l)) || links[0], { waitUntil: 'networkidle', timeout: 40000 }).catch(() => {}); await sleep(3000);
      const t2 = (await page.evaluate(() => document.body.innerText)).replace(/\s+/g, ' ');
      const i = t2.search(/(THB|VND|USD|\$|฿|₫)\s?\d|\d[\d,.]+\s?(THB|VND|baht)/i);
      console.log('PAGE2', page.url(), '|', i < 0 ? t2.slice(0, 500) : t2.slice(Math.max(0, i - 300), i + 600)); }
  } catch (e) { console.log(id, '오류', e.message.slice(0, 150)); }
  for (const s of seen.slice(-6)) console.log(JSON.stringify(s));
  await page.close(); await sleep(1500);
}
await browser.close();
