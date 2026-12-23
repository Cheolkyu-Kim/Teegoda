// 1회 점검(로그만) 2: 한진관광 약관, 골프투어로 약관 본문 앞부분, 한진·하나투어 상품 포함/불포함(라이브 /pkg 리더로 읽음).
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1280, height: 1600 } });
const allText = async (pg) => { let t = ''; for (const f of pg.frames()) t += '\n' + (await f.evaluate(() => document.body ? document.body.innerText : '').catch(() => '')); return t; };
const KW = /(크롤|스크래|scrap|crawl|자동화|로봇|robot|매크로|스파이더|spider|기계적|프로그램을?\s*이용|무단|정보를?\s*수집|복제|전재|2차\s*가공|상업적|영리)/i;
const report = (t) => { const s = [...new Set(t.split(/\n|(?<=[.다])\s+/).map((x) => x.trim()).filter((x) => x.length > 8 && KW.test(x)))]; console.log(` 글자 ${t.length}, 관련 문장 ${s.length}개`); for (const x of s.slice(0, 15)) console.log('  -', x.slice(0, 300)); };
{ const pg = await ctx.newPage(); await pg.goto('https://www.golftouro.com/company/?pagemode=c3', { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(4000); const t = await allText(pg); console.log('### 골프투어로 c3 앞부분:', t.replace(/\s+/g, ' ').slice(0, 900)); const i = t.search(/약관|제\s*1\s*조/); console.log(' 약관 위치', i, t.slice(Math.max(0, i), i + 500).replace(/\s+/g, ' ')); await pg.close(); }
{ const pg = await ctx.newPage(); const urls = []; pg.on('response', (r) => { if (/terms|agree|policy|clause|stplt|약관/i.test(r.url())) urls.push(r.status() + ' ' + r.url()); });
  await pg.goto('https://www.hanjintravel.com/', { waitUntil: 'networkidle', timeout: 60e3 }).catch(() => {}); await pg.waitForTimeout(8000);
  const t = await allText(pg); console.log('\n### 한진 첫 화면 글자', t.length);
  const L = await pg.$$eval('a,button,span,li', (as) => as.filter((a) => /약관/.test(a.innerText) && a.innerText.length < 30).map((a) => [a.tagName, a.innerText.trim(), a.href || '', a.getAttribute('onclick') || '']).slice(0, 8)); console.log(' 약관 후보', JSON.stringify(L));
  const el = pg.locator('a,button,span').filter({ hasText: /^\s*(이용\s*약관|여행\s*약관|서비스\s*이용약관)\s*$/ }).first();
  const [np] = await Promise.all([ctx.waitForEvent('page', { timeout: 10e3 }).catch(() => null), el.click({ force: true, timeout: 8000 }).catch((e) => console.log(' 클릭 실패', e.message.slice(0, 60)))]);
  const p2 = np || pg; await p2.waitForTimeout(8000); console.log(' 열린 주소', p2.url()); const t2 = await allText(p2); report(t2); const i = t2.search(/제\s*1\s*조/); if (i >= 0) console.log(' 본문:', t2.slice(i, i + 300).replace(/\s+/g, ' '));
  console.log(' 약관 관련 요청', urls.slice(0, 10).join(' | '));
  await pg.close(); }
await b.close();
const IK = /(유류|할증|가이드|인솔|기사|경비|팁|캐디|카트|불포함|현지\s*(에서\s*)?(지불|지급|결제)|별도|공항세|제세공과금)/;
for (const u of ['https://www.hanjintravel.com/dp/display/displayDetail?gdsNo=KWJPN0234', 'https://www.hanjintravel.com/dp/display/displayDetail?gdsNo=KWSEA0055', 'https://www.hanjintravel.com/dp/display/displayDetail?gdsNo=KWSEA0157',
  'https://www.hanatour.com/package/major-products?rprsProdCds=MAL1139&pageGbn=PKG1&sort=PROD_SORT3', 'https://www.hanatour.com/package/major-products?rprsProdCds=MAP1569&pageGbn=PKG1&sort=PROD_SORT3', 'https://www.hanatour.com/package/major-products?rprsProdCds=MAV1897&pageGbn=PKG1&sort=PROD_SORT3']) {
  try { const r = await (await fetch('https://live.teegoda.com/pkg?url=' + encodeURIComponent(u))).json(); const t = (r.title || '') + '\n' + (r.text || '');
    const s = [...new Set(t.split(/\n/).map((l) => l.trim()).filter((l) => l.length > 3 && l.length < 220 && IK.test(l)))];
    console.log(`\n=== ${u}\n ok ${r.ok} ${r.reason || ''} 글자 ${t.length} | ${(r.title || '').slice(0, 80)}`); for (const l of s.slice(0, 22)) console.log('  ·', l);
  } catch (e) { console.log(u, '오류', e.message); }
}
