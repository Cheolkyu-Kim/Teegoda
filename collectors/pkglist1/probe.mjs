// 패키지 목록 수집 시험(로그만, 1회): 한진(목록 API), 하나투어(목록 화면이 받는 데이터), 노랑풍선·골프투어로(목록 링크).
import { execSync } from 'node:child_process';
execSync('npm i --no-save playwright@1 && npx playwright install --with-deps chromium', { stdio: 'ignore' });
const { chromium } = await import('playwright');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36';
for (const r of ['https://gw.hanatour.com/robots.txt', 'https://prdt.ybtour.co.kr/robots.txt', 'https://travel.ybtour.co.kr/robots.txt']) { try { const x = await fetch(r, { headers: { 'user-agent': UA } }); console.log(r, x.status, (await x.text()).replace(/\s+/g, ' ').slice(0, 200)); } catch (e) { console.log(r, 'ERR'); } }
const b = await chromium.launch();
const ctx = await b.newContext({ locale: 'ko-KR', userAgent: UA, viewport: { width: 1440, height: 1800 } });
// 한진: 골프 메뉴 → 나라별 목록 API
{
  const pg = await ctx.newPage(); await pg.goto('https://www.hanjintravel.com/', { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(4000);
  const menu = await pg.evaluate(async () => (await fetch('/api/v1/main/gnb-menu/1000000010?0=1&1=0&2=0&3=0&4=0&5=0&6=0&7=0&8=1&9=0')).json());
  const flat = []; const walk = (n) => { for (const c of n || []) { flat.push(c); walk(c.children); } }; walk(menu.gnbMenuListVoList);
  const golf = flat.filter((c) => /골프/.test(c.dspCtgPath || '') && !/참관|THE/.test(c.dspCtgPath) && !(c.children || []).length);
  console.log('\n한진 골프 말단 메뉴', golf.length, golf.map((c) => `${c.dspCtgPath}=${c.dspCtgNo}`).join(' | ').slice(0, 1500));
  let tot = 0; const sample = [];
  for (const c of golf) {
    const j = await pg.evaluate(async (no) => (await fetch('/api/v1/dp/display', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dspCtgNo: no, filters: [], startDate: '20261224', endDate: '20281223', siteNo: '1000000010', siteCd: 'SITE_TP_001', realSiteCd: 'SITE_TP_001', minPrice: null, maxPrice: null, startCtyCd: null, orderMthd: 'default', memberGrd: null, size: 100, start: 0, ptnNo: '' }) })).json(), c.dspCtgNo);
    const g = j.goodsList || []; tot += g.length; if (g[0] && sample.length < 3) sample.push(g[0]);
    console.log(` ${c.dspCtgPath}: ${g.length}개 (total ${j.totalCount ?? j.total ?? '?'})`);
    await pg.waitForTimeout(500);
  }
  console.log('한진 합계', tot, '\n예시 키:', Object.keys(sample[0] || {}).join(','), '\n예시:', JSON.stringify(sample[0] || {}).slice(0, 1500));
  await pg.close();
}
// 하나투어: 목록 화면 데이터
{
  const pg = await ctx.newPage(); const seen = [];
  pg.on('response', async (r) => { if (!/hanatour/.test(r.url()) || !/json/.test(r.headers()['content-type'] || '')) return; try { const t = await r.text(); const n = (t.match(/saleProdNm|prodNm|rprsProdCd/g) || []).length; if (n > 2) seen.push([n, r.request().method(), r.url(), r.request().postData()?.slice(0, 400) || '', t.slice(0, 600)]); } catch {} });
  await pg.goto('https://www.hanatour.com/package/international-golf', { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(9000);
  for (let i = 0; i < 6; i++) { await pg.mouse.wheel(0, 3000); await pg.waitForTimeout(1200); }
  const tab = pg.locator('text=베트남').first(); if (await tab.count()) { await tab.click({ force: true }).catch(() => {}); await pg.waitForTimeout(5000); }
  seen.sort((a, b) => b[0] - a[0]);
  console.log('\n하나투어 상품 데이터 응답', seen.length); for (const s of seen.slice(0, 5)) console.log(`- [${s[0]}] ${s[1]} ${s[2].slice(0, 160)}\n  body=${s[3]}\n  ${s[4].replace(/\s+/g, ' ')}`);
  const cards = await pg.evaluate(() => document.body.innerText.split('\n').filter((l) => /골프/.test(l) && /\d일/.test(l)).length);
  console.log('화면 골프 상품명 줄', cards);
  await pg.close();
}
// 노랑풍선: 골프 메뉴 코드(AH*)와 목록
{
  const pg = await ctx.newPage(); await pg.goto('https://www.ybtour.co.kr/submain/pkg/AH00000', { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(7000);
  const ls = await pg.$$eval('a', (as) => as.map((a) => [a.innerText.trim().replace(/\s+/g, ' ').slice(0, 24), a.href]));
  const menus = [...new Map(ls.filter(([t, h]) => /\/pkg\/list\/AH|submain\/pkg\/AH|dspSid=AH/.test(h) && !/goodsCd/.test(h)).map(([t, h]) => [h, t])).entries()];
  console.log('\n노랑풍선 골프 메뉴', menus.length, menus.slice(0, 40).map(([h, t]) => `${t}→${h.replace(/^https?:\/\/[^/]+/, '')}`).join(' | '));
  const goods = [...new Set(ls.filter(([, h]) => /goodsCd=/.test(h)).map(([, h]) => h))]; console.log('첫 화면 상품 링크', goods.length);
  if (menus[0]) { await pg.goto(menus.find(([h]) => /pkg\/list/.test(h))?.[0] || menus[0][0], { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(8000); for (let i = 0; i < 4; i++) { await pg.mouse.wheel(0, 4000); await pg.waitForTimeout(1000); }
    const l2 = await pg.$$eval('a', (as) => as.filter((a) => /goodsCd=/.test(a.href)).map((a) => [a.innerText.trim().replace(/\s+/g, ' ').slice(0, 80), a.href]));
    console.log('목록', pg.url(), '상품', l2.length, l2.slice(0, 3).map((x) => x.join(' → ')).join(' | ')); }
  await pg.close();
}
// 골프투어로: 나라별 목록, 페이지 넘김
for (const [c, n] of [['GF06', '태국'], ['GF08', '베트남'], ['GF07', '필리핀'], ['GF03', '일본'], ['GF02', '중국'], ['GF04', '동남아/기타']]) {
  const pg = await ctx.newPage(); await pg.goto(`https://www.golftouro.com/mall/?mode=list&topcode=A&category=${c}`, { waitUntil: 'domcontentloaded' }); await pg.waitForTimeout(4000);
  const l = await pg.$$eval('a', (as) => as.filter((a) => /mode=view/.test(a.href)).map((a) => [a.innerText.trim().replace(/\s+/g, ' ').slice(0, 70), a.href]));
  const uniq = [...new Map(l.map(([t, h]) => [h.replace(/&(cate1_cd|cate2_id|nat_cd|city_cd|adpath|bannerID|adaction)=[^&]*/g, ''), t])).entries()];
  const pages = await pg.$$eval('a', (as) => as.filter((a) => /page=\d/.test(a.href)).map((a) => a.href.match(/page=(\d+)/)[1]));
  console.log(`\n골프투어로 ${n}: 상품 링크 ${uniq.length}개, 페이지 ${[...new Set(pages)].join(',') || '1'} | ${uniq.slice(0, 2).map(([h, t]) => `${t} → ${h.slice(0, 120)}`).join(' | ')}`);
  const t = await pg.evaluate(() => document.body.innerText); console.log('  가격 예', (t.match(/\d{1,3}(,\d{3})+\s*원/g) || []).slice(0, 5).join(' '));
  await pg.close();
}
await b.close();
