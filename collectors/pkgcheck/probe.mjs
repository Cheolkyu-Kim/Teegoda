// 1회 점검(로그만) 6: 한진 상품 상세(출발일 번호 포함 주소)의 포함/불포함.
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1280, height: 1600 } });
const pg = await ctx.newPage(); await pg.goto('https://www.hanjintravel.com/', { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(3000);
const menu = await pg.evaluate(async () => (await fetch('/api/v1/main/gnb-menu/1000000010?0=1&1=0&2=0&3=0&4=0&5=0&6=0&7=0&8=1&9=0')).json());
const flat = []; const walk = (n) => { for (const c of n || []) { flat.push(c); walk(c.children); } }; walk(menu.gnbMenuListVoList);
const d0 = new Date(Date.now() + 864e5).toISOString().slice(0, 10).replace(/-/g, '');
const IK = /(유류|할증|가이드|인솔|기사|경비|팁|캐디|카트|불포함|현지\s*(에서\s*)?(지불|지급|결제)|별도|세금|TAX)/i;
for (const re of [/골프 > 태국/, /골프 > 베트남/, /골프 > 필리핀/, /골프 > 일본/]) {
  const c = flat.find((c) => /패키지여행/.test(c.dspCtgPath || '') && re.test(c.dspCtgPath || '')); if (!c) { console.log('메뉴 없음', re); continue; }
  const j = await pg.evaluate(async ([no, d]) => (await fetch('/api/v1/dp/display', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dspCtgNo: no, filters: [], startDate: d, endDate: '20281231', siteNo: '1000000010', siteCd: 'SITE_TP_001', realSiteCd: 'SITE_TP_001', minPrice: null, maxPrice: null, startCtyCd: null, orderMthd: 'default', memberGrd: null, size: 3, start: 0, ptnNo: '' }) })).json(), [c.dspCtgNo, d0]);
  const g = (j.goodsList || [])[0]; if (!g) continue;
  const u = `https://www.hanjintravel.com/dp/display/displayDetail?gdsNo=${g.gdsNo}&evtNo=${g.evtNo}`;
  const p = await ctx.newPage(); await p.goto(u, { waitUntil: 'networkidle', timeout: 45e3 }).catch(() => {}); await p.waitForTimeout(5000);
  for (const t of ['포함/불포함', '포함사항', '불포함']) await p.getByText(t, { exact: false }).first().click({ timeout: 2000 }).catch(() => {});
  await p.waitForTimeout(2000);
  const t = await p.evaluate(() => document.body.innerText);
  console.log(`\n=== ${c.dspCtgPath} | ${g.gdsNm.trim().slice(0, 70)} | 목록가 ${g.gdsMinPrice}\n ${u}\n 글자 ${t.length} 가격표시: ${(t.match(/[\d,]{7,}\s*원[^\n]{0,40}/g) || []).slice(0, 3).join(' / ')}`);
  for (const l of [...new Set(t.split('\n').map((l) => l.trim()).filter((l) => l.length > 3 && l.length < 220 && IK.test(l)))].slice(0, 25)) console.log('  ·', l);
  await p.close();
}
await b.close();
