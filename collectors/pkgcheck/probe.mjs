// 1회 점검(로그만) 4: 한진 골프 메뉴·상품 필드, 목록 화면에서 상품 눌렀을 때 주소.
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1280, height: 1600 } });
const pg = await ctx.newPage(); await pg.goto('https://www.hanjintravel.com/', { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(3000);
const menu = await pg.evaluate(async () => (await fetch('/api/v1/main/gnb-menu/1000000010?0=1&1=0&2=0&3=0&4=0&5=0&6=0&7=0&8=1&9=0')).json());
const flat = []; const walk = (n) => { for (const c of n || []) { flat.push(c); walk(c.children); } }; walk(menu.gnbMenuListVoList);
const c = flat.find((c) => /패키지여행 >\s*골프 > 태국/.test(c.dspCtgPath || '')) || flat.find((c) => /골프/.test(c.dspCtgPath || ''));
console.log('메뉴', JSON.stringify({ ...c, children: undefined }).slice(0, 800));
const d0 = new Date(Date.now() + 864e5).toISOString().slice(0, 10).replace(/-/g, '');
const j = await pg.evaluate(async ([no, d]) => (await fetch('/api/v1/dp/display', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dspCtgNo: no, filters: [], startDate: d, endDate: '20281231', siteNo: '1000000010', siteCd: 'SITE_TP_001', realSiteCd: 'SITE_TP_001', minPrice: null, maxPrice: null, startCtyCd: null, orderMthd: 'default', memberGrd: null, size: 5, start: 0, ptnNo: '' }) })).json(), [c.dspCtgNo, d0]);
const g = (j.goodsList || [])[0]; console.log('상품 필드', JSON.stringify(g).slice(0, 1500));
const links = await pg.$$eval('a', (as) => as.map((a) => a.innerText.trim().slice(0, 20) + ' ' + a.href).filter((x) => /골프/.test(x)).slice(0, 10)); console.log('첫 화면 골프 링크', links.join(' | '));
for (const u of [c.linkUrl, c.url, c.dspCtgUrl, c.menuUrl, `https://www.hanjintravel.com/dp/display/displayList?dspCtgNo=${c.dspCtgNo}`, `https://www.hanjintravel.com/dp/display?dspCtgNo=${c.dspCtgNo}`].filter(Boolean)) {
  const full = u.startsWith('http') ? u : 'https://www.hanjintravel.com' + u;
  await pg.goto(full, { waitUntil: 'networkidle', timeout: 45e3 }).catch(() => {}); await pg.waitForTimeout(5000);
  const t = await pg.evaluate(() => document.body.innerText);
  console.log('\n목록 시도', full, '→', pg.url(), '글자', t.length, '상품명 있음', g && t.includes(g.gdsNm.slice(0, 12)));
  if (g && t.includes(g.gdsNm.slice(0, 12))) {
    const el = pg.getByText(g.gdsNm.slice(0, 12)).first();
    const [np] = await Promise.all([ctx.waitForEvent('page', { timeout: 10e3 }).catch(() => null), el.click({ timeout: 8000 }).catch((e) => console.log(' 클릭 실패', e.message.slice(0, 60)))]);
    const p2 = np || pg; await p2.waitForTimeout(8000); const t2 = await p2.evaluate(() => document.body.innerText);
    console.log(' 상품 누른 뒤 주소', p2.url(), '글자', t2.length, '| 상품명 있음', t2.includes(g.gdsNm.slice(0, 12)));
    const IK = /(유류|할증|가이드|인솔|기사|경비|팁|캐디|카트|불포함|현지\s*(에서\s*)?(지불|지급|결제)|별도)/; for (const l of [...new Set(t2.split('\n').map((l) => l.trim()).filter((l) => l.length > 3 && l.length < 220 && IK.test(l)))].slice(0, 25)) console.log('  ·', l);
    break;
  }
}
await b.close();
