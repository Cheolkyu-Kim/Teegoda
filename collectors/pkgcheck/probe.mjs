// 1회 점검(로그만): (1) 골프투어로·한진관광 이용약관 본문 (2) 업체별 상품 몇 개의 포함/불포함(유류할증료, 가이드·기사 경비, 캐디·카트).
import { execSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1280, height: 1600 } });
const allText = async (pg) => { let t = ''; for (const f of pg.frames()) t += '\n' + (await f.evaluate(() => document.body ? document.body.innerText : '').catch(() => '')); return t; };
const KW = /(크롤|스크래|scrap|crawl|자동화|로봇|robot|매크로|스파이더|spider|기계적|프로그램을?\s*이용|무단|정보를?\s*수집|복제|전재|2차\s*가공|상업적|영리)/i;
const report = (t) => { const s = [...new Set(t.split(/\n|(?<=[.다])\s+/).map((x) => x.trim()).filter((x) => x.length > 8 && KW.test(x)))]; console.log(` 글자 ${t.length}, 관련 문장 ${s.length}개`); for (const x of s.slice(0, 15)) console.log('  -', x.slice(0, 300)); };

console.log('########## 약관');
for (const [n, u] of [['골프투어로', 'https://www.golftouro.com/'], ['한진관광', 'https://www.hanjintravel.com/']]) {
  const pg = await ctx.newPage();
  try {
    await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(6000);
    const links = await pg.$$eval('a,button,li,span', (as) => as.filter((a) => /^\s*(이용\s*약관|서비스\s*이용\s*약관|약관)\s*$/.test(a.innerText)).map((a) => [a.tagName, a.innerText.trim(), a.href || '', a.getAttribute('onclick') || '']).slice(0, 6));
    console.log(`\n### ${n} 후보: ${JSON.stringify(links)}`);
    const before = pg.url();
    const [np] = await Promise.all([ctx.waitForEvent('page', { timeout: 10e3 }).catch(() => null), pg.getByText(/^\s*이용\s*약관\s*$/).first().click({ force: true, timeout: 8000 }).catch((e) => console.log(' 클릭 실패', e.message.slice(0, 80)))]);
    const p2 = np || pg; await p2.waitForLoadState('domcontentloaded').catch(() => {}); await p2.waitForTimeout(7000);
    console.log(' 열린 주소', p2.url(), np ? '(새 창)' : before === pg.url() ? '(같은 화면, 모달일 수 있음)' : '');
    const t = await allText(p2); report(t);
    const i = t.search(/제\s*1\s*조/); if (i >= 0) console.log(' 본문 앞부분:', t.slice(i, i + 300).replace(/\s+/g, ' '));
    if (np) await np.close();
  } catch (e) { console.log(n, '오류', e.message.slice(0, 120)); }
  await pg.close();
}
for (const u of ['https://www.golftouro.com/mall/index.html?mode=agreement', 'https://www.golftouro.com/member/agreement.html', 'https://www.golftouro.com/mall/index.html?mode=stipulation']) {
  const pg = await ctx.newPage(); try { const r = await pg.goto(u, { waitUntil: 'domcontentloaded', timeout: 30e3 }); await pg.waitForTimeout(3000); console.log('\n### 골프투어로 시도', u, r && r.status()); report(await allText(pg)); } catch (e) { console.log(' 오류', e.message.slice(0, 80)); } await pg.close();
}

console.log('\n########## 포함/불포함');
process.env.PKG_ONLY = '한진관광,노랑풍선,골프투어로'; process.argv[2] = '/tmp/p.json';
await import('../packages/fetch.mjs');
const items = JSON.parse(readFileSync('/tmp/p.json', 'utf8')).items;
const pick = []; for (const s of ['한진관광', '노랑풍선', '골프투어로']) { const seen = new Set(); for (const x of items.filter((x) => x.seller === s)) { if (seen.has(x.country) || seen.size >= 4) continue; seen.add(x.country); pick.push(x); } }
for (const id of ['MAL1139', 'MAP1569', 'MAV1897', 'MJN1065']) pick.push({ seller: '하나투어', title: id, price: null, url: `https://www.hanatour.com/package/major-products?rprsProdCds=${id}&pageGbn=PKG1&sort=PROD_SORT3` });
const IK = /(유류|할증|가이드|인솔|기사|경비|팁|캐디|카트|불포함|현지\s*(에서\s*)?(지불|지급|결제)|별도|공항세|제세공과금|세금)/;
for (const x of pick) {
  const pg = await ctx.newPage();
  try {
    await pg.goto(x.url, { waitUntil: 'domcontentloaded', timeout: 45e3 }); await pg.waitForTimeout(x.seller === '하나투어' ? 12000 : 7000);
    if (x.seller === '하나투어') { const a = pg.locator('a,button').filter({ hasText: /예약|상세|일정/ }).first(); const [np] = await Promise.all([ctx.waitForEvent('page', { timeout: 8000 }).catch(() => null), pg.locator('li a, .prod_list a').first().click({ timeout: 6000 }).catch(() => {})]); if (np) { await np.waitForTimeout(10000); x.url2 = np.url(); var t = await allText(np); await np.close(); } }
    t = t || await allText(pg);
    const s = [...new Set(t.split(/\n/).map((l) => l.trim()).filter((l) => l.length > 3 && l.length < 220 && IK.test(l)))];
    console.log(`\n=== [${x.seller}] ${x.country || ''} ${x.title.slice(0, 60)} | 목록가 ${x.price}\n ${x.url}${x.url2 ? '\n → ' + x.url2 : ''}\n 글자 ${t.length}`);
    for (const l of s.slice(0, 22)) console.log('  ·', l);
  } catch (e) { console.log(x.seller, '오류', e.message.slice(0, 100)); }
  t = ''; await pg.close();
}
await b.close();
