// 7차 점검(로그만, 1회): 한진관광 robots·상세 주소, 모두투어 골프 메뉴 주소 찾기.
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1440, height: 1600 } });
const pg = await ctx.newPage();
for (const u of ['https://www.hanjintravel.com/robots.txt', 'https://www.modetour.com/robots.txt']) {
  const r = await pg.goto(u).catch((e) => null); console.log(u, r?.status(), (await pg.evaluate(() => document.body.innerText).catch(() => '')).replace(/\s+/g, ' ').slice(0, 600));
}
// 한진 태국 골프 목록 → 첫 상품 클릭해서 상세 주소 얻기
await pg.goto('https://www.hanjintravel.com/dp/display/displayList?siteNo=1000000010&dspCtgNo=1000003206', { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(9000);
const cand = await pg.$$eval('a, [onclick]', (es) => es.map((e) => (e.getAttribute('href') || '') + ' ' + (e.getAttribute('onclick') || '')).filter((s) => /prd|goods|Prd|Goods|detail/i.test(s)).slice(0, 5));
console.log('한진 상품 연결 예:', cand.join(' || '));
const before = pg.url();
const item = pg.locator('text=치앙마이 골프 5일').first();
if (await item.count()) { const [np] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }).catch(() => null), item.click({ force: true }).catch(() => {})]); await pg.waitForTimeout(6000); const p = np || pg; await p.waitForTimeout(4000);
  const t = await p.evaluate(() => document.body.innerText); console.log('한진 상세 주소:', p.url(), '글자', t.length, '| 원 가격', (t.match(/\d{1,3}(,\d{3})+\s*원/g) || []).slice(0, 4).join(' '), '| 홀', (t.match(/18홀|라운드|C\.C|CC/g) || []).length); }
// 모두투어: HTML 안 골프 주변 문맥과 링크 후보
await pg.goto('https://www.modetour.com/', { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(9000);
const html = await pg.content();
console.log('모두투어 골프 문맥:', [...html.matchAll(/.{0,200}(해외골프|골프여행|국내골프).{0,200}/g)].map((m) => m[0].replace(/\s+/g, ' ').replace(/class="[^"]*"/g, '')).slice(0, 4).join('\n ## '));
console.log('모두투어 href 중 golf/pkg:', [...new Set([...html.matchAll(/href="([^"]+)"/g)].map((m) => m[1]).filter((h) => /golf|pkg|package|theme/i.test(h)))].slice(0, 15).join(' '));
const g = pg.locator('text=국내골프').first(); console.log('국내골프 요소', await g.count());
const scripts = [...html.matchAll(/(\/[a-zA-Z/_-]*golf[a-zA-Z/_?=&-]*)/gi)].map((m) => m[1]).slice(0, 10); console.log('스크립트 안 golf 경로:', [...new Set(scripts)].join(' '));
await b.close();
