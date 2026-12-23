// 6차 점검(로그만, 1회): 숨은 메뉴를 스크립트로 눌러 골프 목록까지 가 봅니다(한진관광 태국·일본, 모두투어 골프).
import { execSync } from 'node:child_process';
import { parsePackage } from '../../prototype/calc/engine.mjs';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { readPackage } = await import('../../server/pkg.mjs');
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1440, height: 1600 } });
async function go(u, clickJs, label) {
  const pg = await ctx.newPage();
  try {
    await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(8000);
    const r = await pg.evaluate(clickJs).catch((e) => 'ERR ' + e.message);
    await pg.waitForTimeout(10000); for (let i = 0; i < 4; i++) { await pg.mouse.wheel(0, 4000); await pg.waitForTimeout(1000); }
    const t = await pg.evaluate(() => document.body.innerText);
    const prices = [...t.matchAll(/(\d{1,3}(?:,\d{3}){1,2})\s*원/g)].map((m) => +m[1].replace(/,/g, '')).filter((p) => p >= 300000);
    const titles = t.split('\n').map((s) => s.trim()).filter((s) => /골프|CC|C\.C/.test(s) && /(\d\s*일|\d박|홀|라운드)/.test(s) && s.length < 90).slice(0, 5);
    const links = await pg.$$eval('a', (as) => [...new Set(as.map((a) => a.href).filter((h) => /detail|goods|product|pkgDetail|view/i.test(h) && !/exhibition|event/i.test(h)))].slice(0, 4));
    console.log(`- ${label} (클릭 ${r}): ${pg.url().slice(0, 150)} 글자 ${t.length}\n  30만원+ 가격 ${prices.length}개 (${prices.slice(0, 4).join(', ')})\n  상품명: ${titles.join(' / ') || '없음'}\n  상세 링크: ${links.join(' ') || '없음'}`);
    for (const h of links.slice(0, 2)) {
      const rr = await readPackage(h); const pp = rr.text ? parsePackage((rr.title || '') + '\n' + rr.text, null) : null;
      console.log(`  상세 읽기 ok=${rr.ok} ${rr.reason || ''} len=${(rr.text || '').length}` + (pp ? ` 박=${pp.nights} 라운드=${pp.rounds} 가격=${pp.prices.slice(0, 3)} 날짜=${pp.dates.slice(0, 2)} 항공=${pp.flights.slice(0, 2)} 호텔=${pp.hotels.slice(0, 2)} 골프장=${(pp.unmatched || []).slice(0, 4)}` : ''));
    }
  } catch (e) { console.log(label, '오류', e.message.slice(0, 100)); }
  await pg.close();
}
const hj = (lab) => `(() => { const e = [...document.querySelectorAll('[data-button-link-label]')].find((x) => x.getAttribute('data-button-link-label').trim() === ${JSON.stringify(lab)}); if (!e) return 'none'; e.click(); return 'ok'; })()`;
console.log('##### 한진관광');
await go('https://www.hanjintravel.com/', hj('골프>동남아>태국'), '골프>동남아>태국');
await go('https://www.hanjintravel.com/', hj('골프>일본>가고시마'), '골프>일본>가고시마');
console.log('##### 모두투어');
const md = (txt) => `(() => { const es = [...document.querySelectorAll('[role=button],a,button,p,div,span')].filter((x) => x.children.length === 0 && x.textContent.trim() === ${JSON.stringify(txt)}); if (!es.length) return 'none'; es[0].click(); return 'ok ' + es.length; })()`;
for (const tx of ['골프여행', '해외골프', '골프']) await go('https://www.modetour.com/', md(tx), `모두투어 '${tx}'`);
await b.close();
process.exit(0);
