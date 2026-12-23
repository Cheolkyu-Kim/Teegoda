// 이용약관 점검(로그만, 1회): 각 사이트 첫 화면 아래 '이용약관'을 열어 수집·복제 관련 문장을 찾습니다.
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const SITES = [['하나투어', 'https://www.hanatour.com/'], ['노랑풍선', 'https://www.ybtour.co.kr/'], ['골프투어로', 'https://www.golftouro.com/'], ['한진관광', 'https://www.hanjintravel.com/'],
  ['온라인투어', 'https://www.onlinetour.co.kr/'], ['참좋은여행', 'https://www.verygoodtour.com/'], ['교원투어', 'https://www.kyowontour.com/']];
const KW = /(크롤|스크래|scrap|crawl|자동화|로봇|robot|매크로|스파이더|spider|기계적|프로그램을\s*이용|무단\s*(으로\s*)?(수집|복제|전재|사용)|정보를?\s*수집|복제|전재|2차\s*가공|상업적\s*(으로\s*)?이용|영리\s*목적)/i;
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1280, height: 1600 } });
for (const [n, u] of SITES) {
  const pg = await ctx.newPage();
  try {
    await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(6000);
    const links = await pg.$$eval('a', (as) => as.filter((a) => /이용\s*약관|서비스\s*약관/.test(a.innerText)).map((a) => [a.innerText.trim(), a.href, a.getAttribute('onclick') || '']));
    console.log(`\n##### ${n} 약관 링크: ${links.map((l) => l.join(' ')).join(' | ').slice(0, 300) || '없음'}`);
    let target = links.find((l) => /^https?:/.test(l[1]) && !/#$/.test(l[1]));
    if (target) await pg.goto(target[1], { waitUntil: 'domcontentloaded', timeout: 40e3 });
    else if (links.length) { const [np] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }).catch(() => null), pg.locator('a:has-text("이용약관")').first().click({ force: true }).catch(() => {})]); if (np) { await np.waitForLoadState('domcontentloaded'); await np.waitForTimeout(5000); console.log(' 새 창', np.url()); const t = await np.evaluate(() => document.body.innerText); report(t); await np.close(); await pg.close(); continue; } }
    await pg.waitForTimeout(6000);
    const t = await pg.evaluate(() => document.body.innerText + '\n' + [...document.querySelectorAll('iframe')].map((f) => { try { return f.contentDocument.body.innerText; } catch { return ''; } }).join('\n'));
    console.log(' 약관 주소', pg.url(), '글자', t.length);
    report(t);
  } catch (e) { console.log(n, '오류', e.message.slice(0, 100)); }
  await pg.close();
}
function report(t) {
  const sents = t.split(/\n|(?<=[.다])\s+/).map((s) => s.trim()).filter((s) => s.length > 8 && KW.test(s));
  console.log(` 관련 문장 ${sents.length}개:`); for (const s of [...new Set(sents)].slice(0, 12)) console.log('  -', s.slice(0, 260));
}
await b.close();
