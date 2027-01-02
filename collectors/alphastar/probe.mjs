// 한진관광 상세에서 호텔 버튼 주변과 호텔 정보 창의 글을 찍어 별(성급)이 어디 있는지 봐요. 로그만.
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const urls = process.argv.slice(2).map((a) => { const [g, e] = a.split(':'); return `https://www.hanjintravel.com/dp/display/displayDetail?gdsNo=${g}const urls = process.argv.slice(2);evtNo=${e}`; });
const b = await chromium.launch(); const pg = await b.newPage();
for (const u of urls) {
  await pg.goto(u, { waitUntil: 'networkidle', timeout: 60e3 }).catch(() => {});
  await pg.waitForTimeout(3000);
  const near = await pg.evaluate(() => [...document.querySelectorAll('button.text--size-16')].filter((e) => !e.classList.contains('text--bold')).slice(0, 2).map((e) => { let p = e; for (let i = 0; i < 4 && p.parentElement; i++) p = p.parentElement; return p.outerHTML.slice(0, 1500); }));
  console.log('NEAR ' + JSON.stringify(near));
  const bt = pg.locator('button.text--size-16:not(.text--bold)').first();
  if (await bt.count()) { await bt.click().catch(() => {}); await pg.waitForTimeout(2500);
    const pop = await pg.evaluate(() => { const d = [...document.querySelectorAll('[role=dialog], .modal, .popup, .layer, [class*=modal], [class*=popup], [class*=layer]')].filter((e) => e.offsetParent !== null && (e.innerText || '').length > 20); return d.slice(-2).map((e) => [e.className, e.innerText.slice(0, 800), (e.outerHTML.match(/.{0,200}(star|★|ico-star|grade).{0,200}/i) || [''])[0]]); });
    console.log('POP ' + JSON.stringify(pop)); }
}
await b.close();
