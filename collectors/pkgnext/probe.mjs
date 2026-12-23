// 1회 점검(로그만): 온라인투어·참좋은여행·교원투어 robots, 골프 목록 화면 구조(상품 카드·데이터 요청), 상품 누르면 열리는 주소.
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const S = [['온라인투어', 'https://www.onlinetour.co.kr', '/tour/w/main/golf'], ['참좋은여행', 'https://www.verygoodtour.com', '/Home/SubMain?MenuCode=1200201'], ['교원투어', 'https://www.kyowontour.com', '/display/masterMain?menuCode=M570203']];
const b = await chromium.launch();
for (const [n, base, path] of S) {
  console.log(`\n########## ${n}`);
  try { const r = await fetch(base + '/robots.txt', { headers: { 'user-agent': UA } }); const t = await r.text(); console.log('robots', r.status, '\n' + t.split('\n').filter((l) => /user-agent|disallow|allow/i.test(l)).slice(0, 30).join('\n')); } catch (e) { console.log('robots 오류', e.message); }
  const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1280, height: 1800 } });
  const pg = await ctx.newPage(); const api = [];
  pg.on('response', async (r) => { const ct = r.headers()['content-type'] || ''; if (/json/.test(ct) && r.request().resourceType() !== 'image') { const t = await r.text().catch(() => ''); if (/원|price|Price|amt|Amt/.test(t) && /골프|GOLF|golf/.test(t)) api.push(`${r.request().method()} ${r.url().slice(0, 200)} | body ${(r.request().postData() || '').slice(0, 200)} | 응답 ${t.length}자 ${t.slice(0, 300).replace(/\s+/g, ' ')}`); } });
  await pg.goto(base + path, { waitUntil: 'networkidle', timeout: 60e3 }).catch(() => {}); await pg.waitForTimeout(6000);
  for (let i = 0; i < 4; i++) { await pg.mouse.wheel(0, 2500); await pg.waitForTimeout(1200); }
  const t = await pg.evaluate(() => document.body.innerText);
  console.log('주소', pg.url(), '글자', t.length, '가격 수', (t.match(/[\d,]{6,}\s*원/g) || []).length);
  const cards = await pg.evaluate(() => { const out = []; for (const el of document.querySelectorAll('a,li,div')) { const x = el.innerText || ''; if (x.length < 300 && x.length > 15 && /골프/.test(x) && /[\d,]{6,}\s*원/.test(x) && ![...el.children].some((c) => /골프/.test(c.innerText || '') && /[\d,]{6,}\s*원/.test(c.innerText || ''))) out.push([el.tagName, el.className.toString().slice(0, 40), (el.closest('a') || {}).href || '', el.getAttribute('onclick') || (el.closest('[onclick]') || { getAttribute: () => '' }).getAttribute('onclick') || '', Object.entries(el.dataset).map(([k, v]) => k + '=' + v).join(',').slice(0, 120), x.replace(/\s+/g, ' ').slice(0, 160)]); } return out; });
  console.log('카드', cards.length); for (const c of cards.slice(0, 6)) console.log('  ', JSON.stringify(c));
  const menus = await pg.$$eval('a', (as) => as.filter((a) => /골프/.test(a.innerText) && a.innerText.length < 30).map((a) => a.innerText.trim() + ' ' + (a.href || '') + ' ' + (a.getAttribute('onclick') || '')).slice(0, 25)); console.log('골프 메뉴', menus.join(' | ').slice(0, 1500));
  console.log('데이터 요청', api.length); for (const a of api.slice(0, 6)) console.log('  ', a);
  if (cards.length) { const first = cards[0][5].slice(0, 14);
    const [np] = await Promise.all([ctx.waitForEvent('page', { timeout: 10e3 }).catch(() => null), pg.getByText(first, { exact: false }).first().click({ timeout: 8000 }).catch((e) => console.log(' 클릭 실패', e.message.slice(0, 60)))]);
    const p2 = np || pg; await p2.waitForTimeout(8000); const t2 = await p2.evaluate(() => document.body.innerText).catch(() => '');
    console.log('상품 누른 뒤', p2.url(), '글자', t2.length);
    const IK = /(유류|할증|가이드|기사|경비|팁|캐디|카트|불포함|현지\s*(에서\s*)?(지불|지급|결제)|별도)/; for (const l of [...new Set(t2.split('\n').map((l) => l.trim()).filter((l) => l.length > 3 && l.length < 200 && IK.test(l)))].slice(0, 15)) console.log('  ·', l);
  }
  await ctx.close();
}
await b.close();
