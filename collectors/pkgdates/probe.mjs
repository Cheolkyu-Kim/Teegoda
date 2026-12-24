// 출발월별 가격을 얻을 수 있는지 한 번 확인(로그만).
import { chromium } from 'playwright';
const b = await chromium.launch(); const ctx = await b.newContext({ locale: 'ko-KR' });
const pg = await ctx.newPage();
try {
  await pg.goto('https://www.hanjintravel.com/', { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(3000);
  const menu = await pg.evaluate(async () => (await fetch('/api/v1/main/gnb-menu/1000000010?0=1&1=0&2=0&3=0&4=0&5=0&6=0&7=0&8=1&9=0')).json());
  const flat = []; const walk = (n) => { for (const c of n || []) { flat.push(c); walk(c.children); } }; walk(menu.gnbMenuListVoList);
  const golf = flat.filter((c) => /패키지여행 >\s*골프/.test(c.dspCtgPath || '') && /태국/.test(c.dspCtgPath)).slice(0, 1)[0];
  console.log('HJ cat', golf?.dspCtgPath);
  const q = (s, e) => pg.evaluate(async ([no, s, e]) => (await fetch('/api/v1/dp/display', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ dspCtgNo: no, filters: [], startDate: s, endDate: e, siteNo: '1000000010', siteCd: 'SITE_TP_001', realSiteCd: 'SITE_TP_001', minPrice: null, maxPrice: null, startCtyCd: null, orderMthd: 'default', memberGrd: null, size: 100, start: 0, ptnNo: '' }) })).json(), [golf.dspCtgNo, s, e]);
  const A = await q('20261226', '20281231'); const J = await q('20270101', '20270131'); const F = await q('20270201', '20270228'); const M = await q('20270401', '20270430');
  console.log('HJ keys', Object.keys(A.goodsList?.[0] || {}).join(','));
  console.log('HJ sample', JSON.stringify(A.goodsList?.[0]).slice(0, 1500));
  const mp = (L) => new Map((L.goodsList || []).map((x) => [x.gdsNo, x.gdsMinPrice]));
  const a = mp(A), jn = mp(J), fb = mp(F), ap = mp(M);
  console.log('HJ counts all/jan/feb/apr', a.size, jn.size, fb.size, ap.size);
  for (const [k, v] of [...a].slice(0, 12)) console.log('HJ', k, 'all', v, 'jan', jn.get(k), 'feb', fb.get(k), 'apr', ap.get(k));
} catch (e) { console.log('HJ err', e.message); }
try {
  await pg.goto('https://www.verygoodtour.com/Home/SubMain?MenuCode=1200201', { waitUntil: 'domcontentloaded', timeout: 40e3 }); await pg.waitForTimeout(2500);
  for (const d of ['', '2027-01', '202701', '2027-01-15', '20270115', '2027-02']) {
    const j = await pg.evaluate(async (d) => (await fetch(`/Product/GetPackageList?pageIndex=1&pageSize=50`, { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded; charset=UTF-8', 'x-requested-with': 'XMLHttpRequest' }, body: `keyword=&menuCode=120020102&regionCode=&orderby=1&CfmYN=&depdate=${d}&weekday=&day=&price=` })).json(), d);
    const L = j.packageList || [];
    console.log('VG depdate', JSON.stringify(d), L.length, L.slice(0, 6).map((x) => x.masterCode + ':' + x.lowPrice).join(' '));
    if (d === '') console.log('VG keys', Object.keys(L[0] || {}).join(','), JSON.stringify(L[0]).slice(0, 1200));
  }
} catch (e) { console.log('VG err', e.message); }
for (const nm of ['YB', 'GT']) {
  try {
    const p2 = await ctx.newPage(); const xs = [];
    p2.on('response', async (r) => { const u = r.url(); if (!/\.(js|css|png|jpe?g|gif|svg|woff2?|ico|webp)(\?|$)/.test(u) && r.request().resourceType() !== 'document') xs.push(r.status() + ' ' + r.request().method() + ' ' + u.slice(0, 220)); });
    if (nm === 'YB') {
      await p2.goto('https://www.ybtour.co.kr/submain/pkg/AH00000', { waitUntil: 'domcontentloaded', timeout: 40e3 }); await p2.waitForTimeout(4000);
      const id = await p2.evaluate(() => document.querySelector('a[data-tag-goods-cd]')?.getAttribute('data-tag-goods-cd'));
      xs.length = 0; await p2.goto(`https://prdt.ybtour.co.kr/product/detailPackage?menu=GLF&goodsCd=${id}`, { waitUntil: 'networkidle', timeout: 40e3 }); await p2.waitForTimeout(3000);
      console.log('YB id', id);
    } else {
      await p2.goto('https://www.golftouro.com/mall/?mode=list&topcode=A&category=GF06', { waitUntil: 'domcontentloaded', timeout: 40e3 }); await p2.waitForTimeout(2500);
      const href = await p2.evaluate(() => [...document.querySelectorAll('a[href*="mode=view"]')][0]?.href);
      xs.length = 0; await p2.goto(href, { waitUntil: 'networkidle', timeout: 40e3 }); await p2.waitForTimeout(2000);
      console.log('GT url', href);
    }
    for (const x of xs.filter((x) => !/google|facebook|kakao|naver|criteo|doubleclick|analytics|gtm|clarity|tiktok|beusable|braze|appier|mobon|adn|ad\./i.test(x)).slice(0, 40)) console.log(nm, 'XHR', x);
    const t = await p2.evaluate(() => document.body.innerText);
    const ds = t.match(/20\d\d[.\-/년]\s?\d{1,2}[.\-/월]\s?\d{1,2}/g) || [];
    console.log(nm, 'dates in text', ds.length, [...new Set(ds)].slice(0, 30).join(' | '));
    const i = t.search(/출발일|출발 일자|출발날짜/); console.log(nm, 'around', i >= 0 ? t.slice(i, i + 600).replace(/\s+/g, ' ') : 'none');
    await p2.close();
  } catch (e) { console.log(nm, 'err', e.message); }
}
await b.close();
