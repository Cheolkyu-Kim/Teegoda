// 1회 점검(로그만) 3: 한진 상품 상세 주소 형식, 한진 이용약관, 골프투어로 약관(textarea 포함).
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1280, height: 1600 } });
const allText = async (pg) => { let t = ''; for (const f of pg.frames()) t += '\n' + (await f.evaluate(() => document.body ? document.body.innerText + '\n' + [...document.querySelectorAll('textarea')].map((x) => x.value).join('\n') : '').catch(() => '')); return t; };
const KW = /(크롤|스크래|scrap|crawl|자동화|로봇|robot|매크로|스파이더|spider|기계적|프로그램을?\s*이용|무단|정보를?\s*수집|복제|전재|2차\s*가공|상업적|영리)/i;
const report = (t) => { const s = [...new Set(t.split(/\n|(?<=[.다])\s+/).map((x) => x.trim()).filter((x) => x.length > 8 && KW.test(x)))]; console.log(` 글자 ${t.length}, 관련 문장 ${s.length}개`); for (const x of s.slice(0, 15)) console.log('  -', x.slice(0, 300)); const i = t.search(/제\s*1\s*조/); if (i >= 0) console.log(' 본문 시작:', t.slice(i, i + 200).replace(/\s+/g, ' ')); };
{ const pg = await ctx.newPage(); await pg.goto('https://www.golftouro.com/company/?pagemode=c3', { waitUntil: 'networkidle', timeout: 60e3 }).catch(() => {}); await pg.waitForTimeout(4000);
  console.log('### 골프투어로 약관 (textarea·iframe 포함)', pg.frames().map((f) => f.url()).join(' , ')); report(await allText(pg)); await pg.close(); }
{ const pg = await ctx.newPage(); await pg.goto('https://www.hanjintravel.com/', { waitUntil: 'networkidle', timeout: 60e3 }).catch(() => {}); await pg.waitForTimeout(5000);
  const [np] = await Promise.all([ctx.waitForEvent('page', { timeout: 10e3 }).catch(() => null), pg.evaluate(() => { const a = [...document.querySelectorAll('a')].find((a) => a.innerText.trim() === '이용약관'); a && a.click(); return !!a; })]);
  const p2 = np || pg; await p2.waitForTimeout(8000); console.log('\n### 한진 이용약관 열린 주소', p2.url()); report(await allText(p2)); if (np) await np.close(); await pg.close(); }
{ const pg = await ctx.newPage(); await pg.goto('https://www.hanjintravel.com/', { waitUntil: 'networkidle', timeout: 60e3 }).catch(() => {}); await pg.waitForTimeout(4000);
  const g = await pg.$$eval('a', (as) => as.filter((a) => /골프/.test(a.innerText) && a.href.startsWith('http')).map((a) => a.innerText.trim().slice(0, 30) + ' ' + a.href).slice(0, 8)); console.log('\n### 한진 골프 메뉴 링크', g.join(' | '));
  const gl = g.map((x) => x.split(' ').pop()).find((h) => /dp|display|ctg/i.test(h)) || g[0]?.split(' ').pop();
  if (gl) { await pg.goto(gl, { waitUntil: 'networkidle', timeout: 60e3 }).catch(() => {}); await pg.waitForTimeout(6000); console.log(' 목록 주소', pg.url());
    const hrefs = await pg.$$eval('a', (as) => as.map((a) => a.href).filter((h) => /gdsNo|detail|Detail/i.test(h)).slice(0, 5)); console.log(' 상세 링크 후보', hrefs.join(' | '));
    const card = pg.locator('[class*=prd], [class*=goods], [class*=item]').filter({ hasText: /골프/ }).filter({ hasText: /원/ }).first();
    const [np] = await Promise.all([ctx.waitForEvent('page', { timeout: 10e3 }).catch(() => null), card.click({ timeout: 8000 }).catch((e) => console.log(' 카드 클릭 실패', e.message.slice(0, 60)))]);
    const p2 = np || pg; await p2.waitForTimeout(8000); console.log(' 카드 누른 뒤 주소', p2.url()); const t = await allText(p2); console.log(' 글자', t.length, '|', t.replace(/\s+/g, ' ').slice(0, 200));
    const IK = /(유류|할증|가이드|인솔|기사|경비|팁|캐디|카트|불포함|현지\s*(에서\s*)?(지불|지급|결제)|별도)/; for (const l of [...new Set(t.split('\n').map((l) => l.trim()).filter((l) => l.length > 3 && l.length < 220 && IK.test(l)))].slice(0, 20)) console.log('  ·', l);
  }
  await pg.close(); }
await b.close();
